# My Little Sky

Milestone 1 computes real star positions. Milestone 2 adds a small React sky view through an adjustable rectangular window. Milestone 3 identifies common stars, the Moon and five naked-eye planets, and adds solar-altitude illumination. Milestone 4 overlays eight recognizable constellation figures. No database or external API calls per sky request.

See [ROADMAP.md](ROADMAP.md) for milestone status and proposed next steps,
and [AGENTS.md](AGENTS.md) for the coding and testing workflow.

## Run locally

Use Python 3.10+ (tested on Python 3.12) and Node.js 20.19+ or 22.12+ (tested on Node 24). From the project directory on macOS or Linux:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-dev.txt
npm --prefix frontend ci
npm --prefix frontend run build
python -m uvicorn main:app --reload --port 5205
```

Open http://127.0.0.1:5205/ for the window sky map. FastAPI serves the compiled React build at /view/; /docs remains the interactive API documentation and /api/sky returns JSON. If you skip building the frontend, the root redirects to /docs as before. Rebuild after changing frontend source files; restart the backend after the first build.

For frontend development with automatic refresh, start the backend on port 5205, then run `npm --prefix frontend run dev` in a second terminal and open http://localhost:5206/view/.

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
latitude and longitude in degrees, plus five fields:

- `stars`: Hipparcos ID, optional common name (`null` when unavailable),
  altitude and azimuth in degrees, and catalog visual magnitude.
- `solar_system`: the Moon and Mercury, Venus, Mars, Jupiter and Saturn
  when their apparent centers are above the ideal horizon. Each entry has
  a stable string `id`, `name`, `type` (`planet` or `moon`), altitude and azimuth.
- `illumination`: apparent geometric `sun_altitude` in degrees and
  `phase` (`daylight`, `civil_twilight`, `nautical_twilight`,
  `astronomical_twilight`, or `night`).
- `constellation_anchors`: Hipparcos anchor IDs, names, magnitudes and apparent
  altitude/azimuth for every curated figure, including anchors above the
  magnitude limit or below the ideal horizon.
- `constellations`: each simplified figure's ID, name, description and
  pairs of Hipparcos IDs forming its edges.

All query parameters are optional:

| Parameter | Default | Description |
| --- | --- | --- |
| timestamp | Current UTC time | ISO 8601 timestamp with an explicit timezone, e.g. 2026-12-27T05:00:00Z |
| latitude | 37.59 | Observer latitude, -90 to 90 degrees |
| longitude | -122.02 | Observer longitude, -180 to 180 degrees (east positive) |
| limiting_magnitude | 4.5 | Maximum stellar visual magnitude (smaller numbers are brighter; planets and Moon are not filtered by it) |

```sh
curl 'http://127.0.0.1:5205/api/sky'
curl 'http://127.0.0.1:5205/api/sky?timestamp=2026-12-27T05:00:00Z&limiting_magnitude=2'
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
refraction. Cloud cover, glare, light pollution, and terrain are not modeled.
Solar altitude classifies illumination geometrically (0°, −6°, −12°, −18°
thresholds); the app does not predict naked-eye visibility or use the
refracted sunrise/sunset threshold. Stars and planets may be geometrically
above the horizon even in daylight.

## Window projection

The frontend uses the unmodified altitude and azimuth from the API. Each star is converted to a 3D unit vector in the local east/north/up frame. The dot products against the window's forward, right and up directions give camera coordinates. Dividing right and up by forward depth, then normalizing by the tangent of half the horizontal and vertical field of view, gives a rectilinear perspective projection. Stars behind the window or outside either field of view are not rendered. The preview's aspect ratio follows the two viewing angles.

The default direction (west, 270°), elevation (25°), and field of view (90° × 55°) are illustrative, not measurements of your real window. Set these controls to your actual window. Star dots represent brightness approximately, not physical angular sizes. The frontend uses the same projection for planets and the Moon, and distinguishes them with schematic markers (not actual size or lunar phase). Select any object for its coordinates. Common star names come from Skyfield's bundled `named_stars` dictionary, with preferred aliases for duplicate HIP entries. Labels prioritize planets and the Moon, followed by a limited set of prominent named stars, avoiding nearby label collisions. Other stars remain identifiable by catalog ID. No lunar phase calculations yet.

The **Window settings** button opens or hides the settings panel. The panel starts closed so the sky has more room; hiding it preserves all current settings and observation time. On smaller screens, the open panel appears above the sky.

Double-click or double-tap an empty area of the sky to enter or exit fullscreen. The Fullscreen button offers the same action, and Escape exits. The view keeps its original aspect ratio (with empty margins when necessary) so the star geometry and field of view remain unchanged. Browsers without element-level fullscreen use a viewport-filling view instead.

## Explore the sky

Your calibrated window and temporary exploration orientation are separate.
Drag the sky with a mouse to look around, or select **Explore sky** to
enable trackpad scrolling and one-finger swiping on mobile. Arrow keys
also pan a focused chart (5° per key, or 15° with Shift). Ordinary page
scrolling is available on the chart outside Explore mode, and browser
zoom gestures are not treated as camera panning.

The camera wraps around 360° of azimuth and stays between the ideal horizon
and zenith. The current window field of view is retained. Each movement
reprojects the existing astronomical data; no extra API request is needed.
Dragging does not select a star, but clicking/tapping one still opens its
profile. Double-click/tap empty sky or use Fullscreen as before.

Select **Return to my window** to restore exactly the currently configured
window. This also works in fullscreen. Changing the saved orientation or
field of view using Window settings returns to that window. Magnitude and
observation-time controls work in either mode. Window settings are kept
for the current app session, not persisted across a page reload.

## Constellation overlay

Eight hand-authored, simplified figures: Orion, Cassiopeia, Ursa Major
(Big Dipper), Ursa Minor (Little Dipper), Cygnus (Northern Cross), Lyra,
Taurus and Gemini. These are traditional visual patterns, not official
IAU boundaries or a complete star membership catalog. Their anchor IDs
were checked against the Hipparcos catalog and the star identification
references below.

Each edge is the short great-circle arc between two apparent unit vectors.
The unnormalized chord spans the same directions, so it can be clipped
against the geometric horizon and the camera's forward and field-of-view
planes **before** perspective division. This preserves partial figures
when one or both endpoints are outside the window; nothing is drawn
below the horizon. The overlay is separate from the star magnitude filter.

Enable or disable **Show constellations**, then click a figure's label or
its name below the view to inspect its constituent anchor stars. The
in-window count is geometric, not a guarantee of naked-eye visibility.
All eight definitions are in `constellations.py`.

## Celestial profiles

Select a plotted star, planet or Moon marker, or a constellation figure, to
open a profile directly beneath the sky. Object profiles show calculated
altitude and azimuth, and stars also show their catalog visual magnitude
and Hipparcos identifier. Educational notes are hand-authored for a small
set of familiar stars and the six solar-system objects; other stars have
a generic catalog explanation. No distance, temperature, lunar phase,
planet magnitude or physical size is inferred from these notes.

A star links to the curated figures it anchors (not all official
constellations it may belong to). A figure profile shows the geometric
anchor count, catalog magnitudes and whether each anchor is plotted,
outside the window, below the horizon or in the window but too faint for
the selected limit. Plotted anchors link back to their star profile.
Selecting an object never requests additional astronomical data. In
fullscreen, the selection is retained and its profile is shown on exit.

Educational note references (NASA Science):

- [Solar system planets](https://science.nasa.gov/solar-system/planets/)
- [Saturn](https://science.nasa.gov/saturn/facts/)
- [The North Star](https://science.nasa.gov/solar-system/skywatching/what-is-the-north-star-and-how-do-you-find-it/)
- [Betelgeuse](https://science.nasa.gov/universe/what-is-betelgeuse-inside-the-strange-volatile-star/)
- [Rigel](https://science.nasa.gov/image-article/apod-2023-april-7-rigel-wide/)
- [The Summer Triangle](https://science.nasa.gov/solar-system/skywatching/night-sky-network/summer-triangle-corner-altair/)


## Tests

```sh
python -m pytest -q
npm --prefix frontend test
npm --prefix frontend run build
```

Tests use the real astronomy datasets (downloaded once if needed) and
exercise the API, the default location and current time, coordinate bounds,
horizon and magnitude filters, invalid inputs and repeated calculations at
a fixed UTC timestamp. Polaris and Acrux provide hemisphere sanity checks. Additional tests cover common names, solar-system positions and horizon visibility, and twilight boundaries. Frontend tests exercise the perspective projection, angle wraparound, field-of-view clipping, horizon, object identity and label priority, plus clipped arcs with out-of-window or below-horizon endpoints. Backend tests validate every curated Hipparcos anchor and verify the magnitude filter leaves the figures unchanged.

## Project layout

```text
main.py                 FastAPI endpoint and startup lifecycle
astronomy.py            Dataset loading and Skyfield calculations
constellations.py       Eight simplified constellation definitions
requirements.txt        Runtime dependencies
requirements-dev.txt    Test dependencies
tests/test_sky.py        API and astronomy tests
frontend/               React window sky view and projection tests
data/                   Download cache (ignored by Git)
```

## Data and reference documentation

- Skyfield: https://rhodesmill.org/skyfield/stars.html
- Hipparcos I/239: https://vizier.cfa.harvard.edu/ftp/cats/I/239/
- DE421: https://ssd.jpl.nasa.gov/ftp/eph/planets/bsp/de421.bsp

- Anchor identifier reference tables (Association Sterenn): [Orion](https://www.asso-sterenn.fr/comprendre/les-chemins-du-ciel-etoile/orion-2/), [Cassiopeia](https://www.asso-sterenn.fr/comprendre/les-chemins-du-ciel-etoile/cassiopee/), [Ursa Major](https://www.asso-sterenn.fr/comprendre/les-chemins-du-ciel-etoile/grande-ourse/), [Ursa Minor](https://www.asso-sterenn.fr/comprendre/les-chemins-du-ciel-etoile/petite-ourse/), [Cygnus](https://www.asso-sterenn.fr/comprendre/les-chemins-du-ciel-etoile/cygne/), [Lyra](https://www.asso-sterenn.fr/comprendre/les-chemins-du-ciel-etoile/lyre/), [Taurus](https://www.asso-sterenn.fr/comprendre/les-chemins-du-ciel-etoile/taureau/), [Gemini](https://www.asso-sterenn.fr/comprendre/les-chemins-du-ciel-etoile/gemeaux/). The line graphs were defined independently.
