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

**Next proposed step (awaiting approval):** Make window settings collapsible
while keeping the current settings and observation state intact. Keep all
controls accessible, including on mobile. Then review the layout before
moving on to smaller improvements to object/constellation details and
responsive polish. Avoid changing astronomy calculations during UI-only work.

### Last verification

At the end of the fullscreen milestone, 27 backend tests and 16 frontend
tests passed; the production build succeeded and the live API responded.
The GitHub main branch was verified at commit
`6081961f1e52dfe34c668d57c4b0f6a0145f2ccf`.
Interactive fullscreen/browser verification was blocked by a missing
Chromium executable in the remote environment. Verify double-click,
double-tap, fullscreen exit, desktop/mobile layout and aspect ratio in
the local browser before considering the interaction fully validated.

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
