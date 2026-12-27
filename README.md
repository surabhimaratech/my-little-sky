# My Little Sky — astronomy backend

Milestone 1: compute the stars above the ideal horizon at a given time and location.
No frontend, database, or external API calls per sky request.

## Run locally

Use Python 3.10+ (tested on Python 3.12). From the project directory on macOS or Linux:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-dev.txt
python -m uvicorn main:app --reload
```

Open http://127.0.0.1:8000/ in your browser; the root URL redirects to the interactive API documentation at /docs. For live sky JSON, open http://127.0.0.1:8000/api/sky. This milestone is backend-only, so there is no visual sky map yet.

On the first startup Skyfield downloads and caches two files in `data/`:

- `de421.bsp`: NASA/JPL DE421 planetary ephemeris.
- `hip_main.dat`: ESA Hipparcos main star catalog (VizieR I/239).

Startup can take a minute or longer, depending on your internet connection.
The parsed catalog, ephemeris and time scale are reused for all requests in
that server process; later startups reuse the downloaded files on disk.
The Harvard VizieR mirror is tried if Skyfield's primary Hipparcos URL fails.
The cache directory is excluded from Git.

If downloads fail (for example, behind a proxy with a custom trusted CA),
you can fetch the same files with a correctly configured HTTPS client:

```sh
mkdir -p data
curl --fail --location https://ssd.jpl.nasa.gov/ftp/eph/planets/bsp/de421.bsp -o data/de421.bsp
curl --fail --location https://vizier.cfa.harvard.edu/ftp/cats/I/239/hip_main.dat -o data/hip_main.dat
```

Do not disable TLS verification. If a download is interrupted, remove the
incomplete file and try again.

## API

`GET /api/sky` returns JSON with the UTC observation timestamp, observer
latitude and longitude in degrees, and a list of stars. Each star includes
its integer Hipparcos catalog ID, altitude and azimuth in degrees, and
catalog visual magnitude.

All query parameters are optional:

| Parameter | Default | Description |
| --- | --- | --- |
| timestamp | Current UTC time | ISO 8601 timestamp with an explicit timezone, e.g. 2026-12-27T05:00:00Z |
| latitude | 37.59 | Observer latitude, -90 to 90 degrees |
| longitude | -122.02 | Observer longitude, -180 to 180 degrees (east positive) |
| limiting_magnitude | 4.5 | Maximum visual magnitude (smaller numbers are brighter) |

```sh
curl 'http://127.0.0.1:8000/api/sky'
curl 'http://127.0.0.1:8000/api/sky?timestamp=2026-12-27T05:00:00Z&limiting_magnitude=2'
```

The endpoint accepts explicit timezone offsets and normalizes the response
timestamp to UTC. Dates must be supported by DE421 (roughly 1900–2053).
Invalid inputs return HTTP 422.

## What the astronomy calculation does

1. Hipparcos supplies equatorial coordinates (right ascension and declination),
   brightness, parallax, and proper motion. Filter by visual magnitude before
   doing expensive calculations.
2. DE421 supplies Earth's position and velocity. Add a WGS84 geographic
   observer to get a position on Earth's surface at the requested time.
3. Skyfield's `observe(...).apparent()` computes apparent star directions
   from that observer, accounting for catalog proper motion, parallax,
   aberration and gravitational light deflection.
4. `altaz()` transforms those directions into local horizon coordinates:
   altitude is 0° at the horizon and 90° straight overhead; azimuth is
   measured clockwise from true north (0° north, 90° east, 180° south,
   270° west). Exclude negative altitude.

All candidate stars are calculated as one array rather than one at a time.
The output is a geometric visibility prediction, not a guarantee that
you can see the stars with your eyes. This milestone assumes sea-level
observer elevation, an unobstructed ideal horizon and no atmospheric
refraction; daylight, clouds, light pollution, terrain, and the actual
window's direction and field of view are deliberately not modeled.

## Tests

```sh
python -m pytest -q
```

Tests use the real astronomy datasets (downloaded once if needed) and
exercise the API, the default location and current time, coordinate bounds,
horizon and magnitude filters, invalid inputs and repeated calculations at
a fixed UTC timestamp. Polaris and Acrux provide hemisphere sanity checks.

## Project layout

```text
main.py                 FastAPI endpoint and startup lifecycle
astronomy.py            Dataset loading and Skyfield calculations
requirements.txt        Runtime dependencies
requirements-dev.txt    Test dependencies
tests/test_sky.py        API and astronomy tests
data/                   Download cache (ignored by Git)
```

## Data and reference documentation

- Skyfield: https://rhodesmill.org/skyfield/stars.html
- Hipparcos I/239: https://vizier.cfa.harvard.edu/ftp/cats/I/239/
- DE421: https://ssd.jpl.nasa.gov/ftp/eph/planets/bsp/de421.bsp
