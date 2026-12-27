# My Little Sky — roadmap

This document records the agreed project direction and serves as a handoff
for future coding sessions. Update it as milestones are completed or
reprioritized. Features listed as future work are not approved for
implementation merely by appearing here.

## Completed milestones

- **1 — Astronomy backend.** FastAPI endpoint `GET /api/sky`, cached
  Hipparcos and DE421, observer coordinates, configurable limiting
  magnitude, current or supplied UTC time, apparent star altitude and
  azimuth, horizon filtering and deterministic tests.
- **2 — Window view.** React/Vite frontend; adjustable facing direction,
  elevation, horizontal and vertical field of view, star magnitude,
  live/fixed observation time, perspective-projected star map and object
  selection.
- **3 — Recognizable sky.** Common star names, Moon and five naked-eye
  planets, schematic day/twilight/night illumination, prioritized labels
  and object details.
- **4 — Constellations.** Eight simplified traditional figures, independent
  anchor calculations, clipped great-circle segments, toggleable overlays,
  and selectable figure/anchor details.

## Completed: 4.5 — Personal Observatory visual refinement

The owner felt the interface looked utilitarian and wants a calmer,
sky-first experience before moving on to additional astronomy features.

Completed:

- Midnight navy, antique gold and moonlight palette; serif titles and
  sans-serif controls.
- Reduced heavy dashboard/card framing, expanded sky area and softened
  the crosshair.
- Double-click/double-tap on empty sky, explicit fullscreen toggle,
  Escape to exit and viewport-filling fallback for unsupported browsers.
  The original angular field of view and projection aspect ratio are
  preserved.

- Collapsible window settings, closed by default. A header toggle opens
  the panel beside the sky on desktop and above it on mobile. All current
  settings and observation state survive opening and closing; toggling
  does not trigger a new astronomy request.

- Celestial profiles for stars, planets, the Moon and curated constellation
  figures. Shared editorial styling, educational notes, explained position
  and magnitude values, geometric coverage and anchor status, and navigation
  between plotted stars and their curated figures. No new calculations or
  services have been introduced.

## Completed: 5 — Explore the Sky

- Separate the saved window configuration from the temporary exploration
  orientation. Return to my window restores the exact configured view.
- Mouse drag starts exploration; the Explore sky button enables trackpad
  pan and mobile swipe without trapping normal page scrolling beforehand.
  Focused chart arrow keys support 5° steps (Shift: 15°).
- Azimuth wraps through true north; altitude is clamped to horizon–zenith.
  The field of view and perspective projection are preserved.
- Exploration, object/constellation selection, return and fullscreen
  coexist without requesting new astronomical data for camera movement.
  Controls sit above the plot rather than obscuring stars.

**Next proposed step (awaiting approval):** Review the exploration experience
and decide whether to prioritize more realistic observation features or
discovery tools. No new major feature is approved yet.

### Last verification

At the end of the exploration milestone, 27 backend tests and 24 frontend
tests passed; the production build succeeded and the live API responded.
Headless Chromium desktop and simulated mobile checks exercised custom
window settings, drag from empty sky and a selectable star, wheel pan,
keyboard navigation and altitude limits, page scrolling outside Explore,
star profiles, return to the exact window, native desktop fullscreen,
touch swipes and double-tap fallback, and return from exploration while
fullscreen. The sky aspect ratio and saved field of view stayed correct,
no extra astronomy requests were made for camera movement, and the view
did not shift vertically when starting a drag. Desktop and mobile
screenshots were inspected. Mac/Safari and physical touch/trackpad testing
remain local follow-ups.

## Future ideas — intentionally deferred

- Observation journal (the owner explicitly postponed this).
- Nightly highlights and discoverable celestial objects.
- More interactive star identification and astronomy exploration.
- More realistic visibility and window calibration, while distinguishing
  geometric predictions from physical visibility.

Discuss and prioritize these with the owner before implementation. Keep
the app a lightweight personal project rather than a comprehensive
planetarium or astronomy platform.

## Local handoff

The repository is `surabhimaratech/my-little-sky` on GitHub. To avoid
repeated manual pulls between milestones, use a Codex local chat attached
to the actual Git checkout where the owner runs the app, not a separate
cloud clone or worktree. Synchronize that checkout safely with upstream
once at handoff; preserve any uncommitted user work.

Read AGENTS.md and README.md, inspect the Git state and run the app and
tests as appropriate. The UI is normally at http://127.0.0.1:5205/
and API documentation at http://127.0.0.1:5205/docs. For live frontend
development, use the Vite server described in the README.
