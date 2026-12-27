"""HTTP interface for My Little Sky."""

from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import AwareDatetime
from skyfield.errors import EphemerisRangeError

from constellations import PATTERNS, pattern_edges

from astronomy import (
    DEFAULT_LATITUDE,
    DEFAULT_LIMITING_MAGNITUDE,
    DEFAULT_LONGITUDE,
    SkyCalculator,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Download/load once at startup, then reuse for every request.
    calculator = SkyCalculator()
    app.state.calculator = calculator
    try:
        yield
    finally:
        calculator.ephemeris.close()


app = FastAPI(title="My Little Sky", lifespan=lifespan)


# The React build is optional: the backend remains runnable on its own.
FRONTEND_DIST = Path(__file__).resolve().parent / "frontend" / "dist"
if FRONTEND_DIST.is_dir():
    app.mount("/view", StaticFiles(directory=FRONTEND_DIST, html=True), name="sky-view")


@app.get("/", include_in_schema=False)
def home():
    """Open the sky view when built, or the API docs otherwise."""
    target = "/view/" if any(route.name == "sky-view" for route in app.routes) else "/docs"
    return RedirectResponse(url=target)


@app.get("/api/sky")
def get_sky(
    request: Request,
    timestamp: AwareDatetime | None = None,
    latitude: float = Query(DEFAULT_LATITUDE, ge=-90, le=90),
    longitude: float = Query(DEFAULT_LONGITUDE, ge=-180, le=180),
    limiting_magnitude: float = Query(DEFAULT_LIMITING_MAGNITUDE, allow_inf_nan=False),
):
    observed_at = (timestamp or datetime.now(timezone.utc)).astimezone(timezone.utc)
    calculator = request.app.state.calculator
    try:
        stars = calculator.stars(observed_at, latitude, longitude, limiting_magnitude)
        solar_system = calculator.solar_system(observed_at, latitude, longitude)
        illumination = calculator.illumination(observed_at, latitude, longitude)
        anchors = calculator.constellation_anchors(observed_at, latitude, longitude)
    except EphemerisRangeError as exc:
        raise HTTPException(
            status_code=422,
            detail="Timestamp is outside the date range of the DE421 ephemeris.",
        ) from exc

    return {
        "timestamp": observed_at.isoformat().replace("+00:00", "Z"),
        "observer": {"latitude": latitude, "longitude": longitude},
        "stars": stars,
        "solar_system": solar_system,
        "illumination": illumination,
        "constellation_anchors": anchors,
        "constellations": [
            {
                "id": pattern["id"],
                "name": pattern["name"],
                "description": pattern["description"],
                "edges": pattern_edges(pattern),
            }
            for pattern in PATTERNS
        ],
    }
