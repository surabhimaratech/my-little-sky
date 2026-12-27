# My Little Sky — coding instructions

## Purpose

Build a lightweight, curiosity-driven personal astronomy app inspired by a
planetarium visit: an astronomically accurate view of the sky through a
specific window in Union City, California. The app should feel like a
personal observatory, not an enterprise dashboard.

Read [README.md](README.md) for setup, architecture and astronomy explanations,
and [ROADMAP.md](ROADMAP.md) for current progress and the next milestone.

## Working agreement

- Work incrementally. Propose the next milestone before implementing a
  substantial feature; wait for approval. Once approved, make small, logical
  commits as work progresses rather than combining unrelated changes.
- Edit the project files in place. Do not distribute ZIP archives as a
  substitute for edits.
- Prefer the existing local Git checkout on the user's Mac. At the start of
  a new session, check the working directory, Git status, branch and remote.
  If execution is remote or in a separate worktree, say so rather than
  implying the running Mac app has been updated.
- Preserve existing user changes. Inspect upstream changes before publishing;
  do not overwrite user work, force-push, or reset a dirty checkout. Commit
  only the intended changes and push completed, tested commits to GitHub on
  the agreed branch (currently main).
- Run relevant tests and the frontend build before committing changes.
  Report test results, commit links/IDs and any limitations. Never claim
  a browser interaction has been verified unless it was actually exercised.
- When working locally, rebuild the frontend or use its dev server so the
  owner can refresh the app without manually pulling after each milestone.
- Explain the astronomy and meaningful engineering decisions briefly. The
  owner wants to understand the implementation, not just receive code.

## Technical boundaries

- Keep Python, Skyfield, FastAPI, React and Vite. Prefer small, readable
  functions and existing patterns. Do not add a database, Docker,
  authentication, AI integration or unnecessary abstraction.
- Use Hipparcos and JPL DE421, cached locally and loaded once per process.
  The observer defaults to 37.59° N, 122.02° W, with UTC timestamps and a
  limiting magnitude of 4.5. Use the existing API and projection contracts.
- Preserve mathematical correctness: apparent altitude/azimuth, horizon
  filtering, magnitude filtering, perspective projection, constellation
  clipping and the angular field of view. Never stretch the plotted sky
  to fill a differently shaped screen.
- Do not invent celestial objects or present illustrative rendering as an
  actual photograph or a guarantee of naked-eye visibility. The current
  model excludes atmospheric refraction, local obstructions, glare,
  weather and light pollution.

## Design direction

Use the existing midnight navy, antique gold and moonlight palette, quiet
serif headings and readable sans-serif controls. Give the calculated sky
the most attention; keep secondary information and controls unobtrusive.
Prioritize accessible controls, mobile layouts and an uncluttered default
view. Keep fullscreen geometry accurate.

## Development checks

From the repository root:

```sh
python -m pytest -q
npm --prefix frontend test
npm --prefix frontend run build
```

Run the API on port 5205 and the optional Vite dev server on port 5206.
See the README for virtual environment and dataset setup. Keep downloaded
datasets, virtual environments, node_modules and generated builds out of Git.
