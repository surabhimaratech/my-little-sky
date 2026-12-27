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

## In progress: 4.5 — Personal Observatory visual refinement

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

**Next proposed step (awaiting approval):** Review the visual experience and
finish responsive polish if necessary; then discuss the next astronomy
milestone. The observation journal remains deferred.

### Last verification

At the end of the celestial-profile milestone, 27 backend tests and
19 frontend tests passed; the production build succeeded and the live API
responded. Headless Chromium checks exercised Betelgeuse, Orion, Saturn
and Moon profiles on real fixed-time data, links between stars and figures,
correct magnitude treatment, focus restoration and mobile layout without
horizontal overflow. Opening profiles did not trigger an additional sky
request. Desktop and mobile screenshots were inspected. The previous
milestone verified native desktop double-click fullscreen and the mobile
double-tap fallback. Actual Mac/Safari or physical mobile device testing
remains a local follow-up.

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
