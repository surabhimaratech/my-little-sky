"""Calculate topocentric star positions using Skyfield."""

from datetime import datetime
from pathlib import Path

from skyfield.api import Loader, Star, wgs84
from skyfield.data import hipparcos
from skyfield.named_stars import named_star_dict

from constellations import ANCHOR_IDS, ANCHOR_NAMES

DEFAULT_LATITUDE = 37.59
DEFAULT_LONGITUDE = -122.02
DEFAULT_LIMITING_MAGNITUDE = 4.5
DATA_DIR = Path(__file__).resolve().parent / "data"

# The Harvard VizieR mirror serves the same original Hipparcos catalog.
HIPPARCOS_MIRROR = "https://vizier.cfa.harvard.edu/ftp/cats/I/239/hip_main.dat"

# Skyfield provides a small dictionary of common names. Prefer recognizable
# display aliases where its dictionary contains multiple names for one HIP ID.
STAR_NAMES = {hip: name for name, hip in named_star_dict.items()}
STAR_NAMES.update({
    68702: "Hadar", 15863: "Mirfak", 67301: "Alkaid",
    76267: "Alphecca", 677: "Alpheratz", 102098: "Deneb",
    45556: "Aspidiske", 62434: "Mimosa", 3419: "Diphda",
    93308: "Eta Carinae", 86228: "Sargas", 30324: "Mirzam",
    58001: "Phecda", 86032: "Rasalhague", 71683: "Rigil Kentaurus",
})


# DE421 has the centers of Mercury, Venus and the Moon; for Mars, Jupiter
# and Saturn it provides the planetary-system barycenters, a negligible
# distinction for naked-eye sky viewing.
SOLAR_SYSTEM_OBJECTS = (
    ("mercury", "Mercury", "planet", "mercury"),
    ("venus", "Venus", "planet", "venus"),
    ("mars", "Mars", "planet", "mars barycenter"),
    ("jupiter", "Jupiter", "planet", "jupiter barycenter"),
    ("saturn", "Saturn", "planet", "saturn barycenter"),
    ("moon", "Moon", "moon", "moon"),
)


def sky_phase(sun_altitude: float) -> str:
    """Classify illumination using geometric solar-center altitude."""
    if sun_altitude >= 0:
        return "daylight"
    if sun_altitude >= -6:
        return "civil_twilight"
    if sun_altitude >= -12:
        return "nautical_twilight"
    if sun_altitude >= -18:
        return "astronomical_twilight"
    return "night"


class SkyCalculator:
    def __init__(self, data_dir: Path = DATA_DIR):
        load = Loader(str(data_dir))
        self.timescale = load.timescale()
        self.ephemeris = load("de421.bsp")

        # Both URLs use the same local cache file. Skyfield downloads it only
        # when missing, and closes the catalog file after parsing.
        try:
            catalog_file = load.open(hipparcos.URL, filename="hip_main.dat")
        except OSError:
            catalog_file = load.open(HIPPARCOS_MIRROR, filename="hip_main.dat")

        with catalog_file:
            catalog = hipparcos.load_dataframe(catalog_file)

        # Position and brightness must be known to include a star.
        self.catalog = catalog.dropna(
            subset=["ra_hours", "dec_degrees", "magnitude"]
        )
        # All constellation anchors are retained, irrespective of magnitude
        # or horizon. The frontend clips the edges against its window.
        self.constellation_catalog = self.catalog.loc[list(ANCHOR_IDS)]

    def observer_at(self, timestamp: datetime, latitude: float, longitude: float):
        time = self.timescale.from_datetime(timestamp)
        observer = self.ephemeris["earth"] + wgs84.latlon(latitude, longitude)
        return observer.at(time)

    def stars(
        self, timestamp: datetime, latitude: float, longitude: float,
        limiting_magnitude: float,
    ) -> list[dict]:
        observer_at_time = self.observer_at(timestamp, latitude, longitude)

        candidates = self.catalog[self.catalog.magnitude <= limiting_magnitude]
        if candidates.empty:
            return []

        # One vectorized calculation for all candidate stars.
        apparent = observer_at_time.observe(Star.from_dataframe(candidates)).apparent()
        altitude, azimuth, _ = apparent.altaz()

        # No atmospheric refraction: altitude is relative to the ideal horizon.
        return [
            {
                "catalog_id": int(hip),
                "name": STAR_NAMES.get(int(hip)),
                "altitude": float(alt),
                "azimuth": float(az),
                "magnitude": float(mag),
            }
            for hip, alt, az, mag in zip(
                candidates.index, altitude.degrees, azimuth.degrees,
                candidates.magnitude
            )
            if alt >= 0.0
        ]


    def solar_system(self, timestamp: datetime, latitude: float, longitude: float) -> list[dict]:
        """Return the apparent positions of five naked-eye planets and the Moon."""
        observer = self.observer_at(timestamp, latitude, longitude)
        result = []
        for object_id, name, kind, target in SOLAR_SYSTEM_OBJECTS:
            altitude, azimuth, _ = observer.observe(self.ephemeris[target]).apparent().altaz()
            if altitude.degrees >= 0:
                result.append({
                    "id": object_id,
                    "name": name,
                    "type": kind,
                    "altitude": float(altitude.degrees),
                    "azimuth": float(azimuth.degrees),
                })
        return result


    def illumination(self, timestamp: datetime, latitude: float, longitude: float) -> dict:
        observer = self.observer_at(timestamp, latitude, longitude)
        altitude, _, _ = observer.observe(self.ephemeris["sun"]).apparent().altaz()
        sun_altitude = float(altitude.degrees)
        return {"sun_altitude": sun_altitude, "phase": sky_phase(sun_altitude)}


    def constellation_anchors(self, timestamp: datetime, latitude: float, longitude: float) -> list[dict]:
        """Calculate all curated star anchors, even those below the horizon."""
        observer = self.observer_at(timestamp, latitude, longitude)
        candidates = self.constellation_catalog
        altitude, azimuth, _ = observer.observe(Star.from_dataframe(candidates)).apparent().altaz()
        return [
            {
                "catalog_id": int(hip),
                "name": STAR_NAMES.get(int(hip)) or ANCHOR_NAMES.get(int(hip)),
                "altitude": float(alt),
                "azimuth": float(az),
                "magnitude": float(mag),
            }
            for hip, alt, az, mag in zip(
                candidates.index, altitude.degrees, azimuth.degrees, candidates.magnitude
            )
        ]
