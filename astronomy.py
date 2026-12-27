"""Calculate topocentric star positions using Skyfield."""

from datetime import datetime
from pathlib import Path

from skyfield.api import Loader, Star, wgs84
from skyfield.data import hipparcos

DEFAULT_LATITUDE = 37.59
DEFAULT_LONGITUDE = -122.02
DEFAULT_LIMITING_MAGNITUDE = 4.5
DATA_DIR = Path(__file__).resolve().parent / "data"

# The Harvard VizieR mirror serves the same original Hipparcos catalog.
HIPPARCOS_MIRROR = "https://vizier.cfa.harvard.edu/ftp/cats/I/239/hip_main.dat"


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

    def stars(
        self, timestamp: datetime, latitude: float, longitude: float,
        limiting_magnitude: float,
    ) -> list[dict]:
        time = self.timescale.from_datetime(timestamp)
        observer = self.ephemeris["earth"] + wgs84.latlon(latitude, longitude)
        observer_at_time = observer.at(time)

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
