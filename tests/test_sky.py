from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from main import app

FIXED_TIME = "2026-12-27T05:00:00Z"  # 9 pm PST on December 26


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="module")
def sky(client):
    response = client.get("/api/sky", params={"timestamp": FIXED_TIME})
    assert response.status_code == 200
    return response.json()


def by_id(stars):
    return {star["catalog_id"]: star for star in stars}


def test_home_redirects_to_available_view(client):
    response = client.get("/", follow_redirects=False)
    assert response.status_code == 307
    expected = "/view/" if any(route.name == "sky-view" for route in app.routes) else "/docs"
    assert response.headers["location"] == expected
    assert client.get("/").status_code == 200


def test_observer_and_coordinate_ranges(sky):
    assert sky["timestamp"] == FIXED_TIME
    assert sky["observer"] == {"latitude": 37.59, "longitude": -122.02}
    assert len(sky["stars"]) > 100
    assert all(0 <= star["altitude"] <= 90 for star in sky["stars"])
    assert all(0 <= star["azimuth"] < 360 for star in sky["stars"])
    assert len(by_id(sky["stars"])) == len(sky["stars"])


def test_named_stars(sky):
    from astronomy import STAR_NAMES

    stars = by_id(sky["stars"])
    assert stars[11767]["name"] == "Polaris"
    assert stars[32349]["name"] == "Sirius"
    assert stars[24608]["name"] == "Capella"
    assert STAR_NAMES[102098] == "Deneb"
    assert STAR_NAMES[15863] == "Mirfak"
    assert any(star["name"] is None for star in sky["stars"])


def test_magnitude_filter(client, sky):
    bright = client.get(
        "/api/sky", params={"timestamp": FIXED_TIME, "limiting_magnitude": 2}
    ).json()["stars"]
    assert all(star["magnitude"] <= 4.5 for star in sky["stars"])
    assert bright
    assert all(star["magnitude"] <= 2 for star in bright)
    assert set(by_id(bright)) < set(by_id(sky["stars"]))
    assert client.get("/api/sky", params={
        "timestamp": FIXED_TIME, "limiting_magnitude": -3,
    }).json()["stars"] == []


def test_horizon_filter(client, sky):
    # Polaris is always above the ideal horizon in Union City.
    # Acrux, at about -63 degrees declination, never rises here.
    northern_stars = by_id(sky["stars"])
    assert 11767 in northern_stars
    assert 60718 not in northern_stars

    # With a southern observer the visibility reverses.
    southern = client.get("/api/sky", params={
        "timestamp": FIXED_TIME, "latitude": -37.59,
    }).json()["stars"]
    assert 60718 in by_id(southern)
    assert 11767 not in by_id(southern)


def test_solar_system_positions(client, sky):
    objects = {body["id"]: body for body in sky["solar_system"]}
    assert set(objects) == {"jupiter", "saturn", "moon"}
    assert objects["moon"]["type"] == "moon"
    assert objects["saturn"]["altitude"] == pytest.approx(37.9813, abs=0.01)
    assert objects["saturn"]["azimuth"] == pytest.approx(234.9638, abs=0.01)
    assert objects["moon"]["altitude"] == pytest.approx(5.4778, abs=0.01)
    assert objects["moon"]["azimuth"] == pytest.approx(75.9370, abs=0.01)
    morning = client.get("/api/sky", params={
        "timestamp": "2026-12-27T16:00:00Z",
    }).json()["solar_system"]
    assert set(body["id"] for body in morning) == {
        "mercury", "venus", "mars", "jupiter", "moon",
    }
    for body in [*objects.values(), *morning]:
        assert 0 <= body["altitude"] <= 90
        assert 0 <= body["azimuth"] < 360

    # Visual magnitude is a star catalog filter, not a planet/Moon filter.
    faint_limit = client.get("/api/sky", params={
        "timestamp": FIXED_TIME, "limiting_magnitude": -3,
    }).json()
    assert not faint_limit["stars"]
    assert faint_limit["solar_system"] == sky["solar_system"]


@pytest.mark.parametrize(("altitude", "phase"), [
    (0, "daylight"), (-0.01, "civil_twilight"), (-6, "civil_twilight"),
    (-6.01, "nautical_twilight"), (-12, "nautical_twilight"),
    (-12.01, "astronomical_twilight"), (-18, "astronomical_twilight"),
    (-18.01, "night"),
])
def test_sky_phase_boundaries(altitude, phase):
    from astronomy import sky_phase

    assert sky_phase(altitude) == phase


def test_solar_illumination(client, sky):
    assert sky["illumination"]["phase"] == "night"
    assert sky["illumination"]["sun_altitude"] == pytest.approx(-47.3544, abs=0.01)
    for timestamp, phase in [
        ("2026-12-26T20:00:00Z", "daylight"),
        ("2026-12-27T01:15:00Z", "civil_twilight"),
        ("2026-12-27T01:45:00Z", "nautical_twilight"),
        ("2026-12-27T02:15:00Z", "astronomical_twilight"),
    ]:
        result = client.get("/api/sky", params={"timestamp": timestamp}).json()
        assert result["illumination"]["phase"] == phase
        assert -90 <= result["illumination"]["sun_altitude"] <= 90
        # Daylight does not change the calculated geometric star list.
        assert result["stars"]


def test_constellation_anchor_positions(client, sky):
    from constellations import ANCHOR_IDS

    anchors = by_id(sky["constellation_anchors"])
    assert set(anchors) == set(ANCHOR_IDS)
    assert len(sky["constellations"]) == 8
    assert all(-90 <= s["altitude"] <= 90 for s in anchors.values())
    assert all(0 <= s["azimuth"] < 360 for s in anchors.values())
    assert any(s["altitude"] < 0 for s in anchors.values())
    assert anchors[79822]["magnitude"] > 4.5  # faint Little Dipper anchor
    assert 79822 not in by_id(sky["stars"])
    assert anchors[27989]["altitude"] == pytest.approx(by_id(sky["stars"])[27989]["altitude"], abs=1e-9)
    assert anchors[27989]["azimuth"] == pytest.approx(by_id(sky["stars"])[27989]["azimuth"], abs=1e-9)
    for pattern in sky["constellations"]:
        assert all(a in anchors and b in anchors for a, b in pattern["edges"])

    dim = client.get("/api/sky", params={
        "timestamp": FIXED_TIME, "limiting_magnitude": -3,
    }).json()
    assert not dim["stars"]
    assert dim["constellation_anchors"] == sky["constellation_anchors"]
    assert dim["constellations"] == sky["constellations"]


def test_fixed_time_determinism(client, sky):
    repeated = client.get("/api/sky", params={"timestamp": FIXED_TIME}).json()
    assert repeated == sky
    polaris = by_id(sky["stars"])[11767]
    assert polaris["altitude"] == pytest.approx(37.59, abs=1)
    assert min(polaris["azimuth"], 360 - polaris["azimuth"]) < 1
    # A tighter regression check for the fixed timestamp; tolerate small
    # updates to Earth orientation models in later Skyfield releases.
    assert polaris["altitude"] == pytest.approx(38.2081, abs=0.01)
    sirius = by_id(sky["stars"])[32349]
    assert sirius["altitude"] == pytest.approx(16.3643, abs=0.01)
    assert sirius["azimuth"] == pytest.approx(127.2423, abs=0.01)

    # The exact same instant supplied with a local time zone offset.
    local = client.get("/api/sky", params={
        "timestamp": "2026-12-26T21:00:00-08:00",
    }).json()
    assert local == sky


def test_time_default(client):
    before = datetime.now(timezone.utc)
    response = client.get("/api/sky")
    after = datetime.now(timezone.utc)
    assert response.status_code == 200
    timestamp = datetime.fromisoformat(response.json()["timestamp"])
    assert before <= timestamp <= after


@pytest.mark.parametrize("params", [
    {"latitude": 91},
    {"longitude": -181},
    {"timestamp": "2026-12-27T05:00:00"},
    {"timestamp": "not-a-date"},
    {"timestamp": "2200-01-01T00:00:00Z"},
    {"timestamp": "2200-01-01T00:00:00Z", "limiting_magnitude": -3},
    {"limiting_magnitude": "nan"},
])
def test_invalid_parameters(client, params):
    assert client.get("/api/sky", params=params).status_code == 422
