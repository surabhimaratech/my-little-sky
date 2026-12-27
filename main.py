"""HTTP interface for My Little Sky."""

from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import RedirectResponse
from pydantic import AwareDatetime
from skyfield.errors import EphemerisRangeError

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


@app.get("/", include_in_schema=False)
def home():
    """Open the interactive API docs when visiting the root URL."""
    return RedirectResponse(url="/docs")


@app.get("/api/sky")
def get_sky(
    request: Request,
    timestamp: AwareDatetime | None = None,
    latitude: float = Query(DEFAULT_LATITUDE, ge=-90, le=90),
    longitude: float = Query(DEFAULT_LONGITUDE, ge=-180, le=180),
    limiting_magnitude: float = Query(DEFAULT_LIMITING_MAGNITUDE, allow_inf_nan=False),
):
    observed_at = (timestamp or datetime.now(timezone.utc)).astimezone(timezone.utc)
    try:
        stars = request.app.state.calculator.stars(
            observed_at, latitude, longitude, limiting_magnitude
        )
    except EphemerisRangeError as exc:
        raise HTTPException(
            status_code=422,
            detail="Timestamp is outside the date range of the DE421 ephemeris.",
        ) from exc

    return {
        "timestamp": observed_at.isoformat().replace("+00:00", "Z"),
        "observer": {"latitude": latitude, "longitude": longitude},
        "stars": stars,
    }
