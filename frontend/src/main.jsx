import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { projectObjects, prominentLabels, projectConstellations, horizonY, compass } from "./projection.js";
import { isDoubleTap } from "./fullscreen.js";
import { shiftView, displayedAzimuth } from "./exploration.js";
import ConstellationLayer from "./ConstellationLayer.jsx";
import { ConstellationProfile, ObjectProfile } from "./CelestialProfile.jsx";
import { objectName, typeLabel } from "./profiles.js";
import "./style.css";

const observerZone = "America/Los_Angeles";
const phaseLabels = {
  daylight: "Daylight", civil_twilight: "Civil twilight",
  nautical_twilight: "Nautical twilight", astronomical_twilight: "Astronomical twilight",
  night: "Night",
};
const initialView = { azimuth: 270, altitude: 25, horizontalFov: 90, verticalFov: 55 };
const localInputTime = () => {
  const now = new Date();
  return new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

function Slider({ label, value, min, max, step = 1, onChange, suffix = "°", display }) {
  return (
    <label className="control">
      <span className="control-label">{label}<output>{display ?? value + suffix}</output></span>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(Number(e.target.value))} />
      <span className="limits"><span>{min}{suffix}</span><span>{max}{suffix}</span></span>
    </label>
  );
}

function App() {
  const [windowView, setWindowView] = useState(initialView);
  const [exploreView, setExploreView] = useState(null);
  const exploring = exploreView !== null;
  const view = exploreView ?? windowView;
  const [limit, setLimit] = useState(4.5);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [live, setLive] = useState(true);
  const [localTime, setLocalTime] = useState(localInputTime);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedKey, setSelectedKey] = useState(null);
  const [showConstellations, setShowConstellations] = useState(true);
  const [selectedPatternId, setSelectedPatternId] = useState(null);
  const skyStage = useRef(null);
  const skyWindow = useRef(null);
  const profileTitle = useRef(null);
  const selectionTrigger = useRef(null);
  const lastTap = useRef(null);
  const touchStart = useRef(null);
  const lastTouchTime = useRef(-Infinity);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const fullscreen = nativeFullscreen || expanded;

  useEffect(() => {
    const sync = () => setNativeFullscreen(document.fullscreenElement === skyStage.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const escape = event => { if (event.key === "Escape") setExpanded(false); };
    document.addEventListener("keydown", escape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", escape);
    };
  }, [expanded]);

  async function toggleFullscreen() {
    if (expanded) {
      setExpanded(false);
    } else if (document.fullscreenElement === skyStage.current) {
      await document.exitFullscreen();
    } else {
      try {
        if (!skyStage.current?.requestFullscreen) throw new Error("Fullscreen unavailable");
        await skyStage.current.requestFullscreen();
      } catch {
        // Some mobile browsers cannot fullscreen an arbitrary element.
        setExpanded(true);
      }
    }
  }

  function handleTouchStart(event) {
    if (event.pointerType !== "touch" || !event.isPrimary) return;
    touchStart.current = event.target.closest("button") ? null :
      { x: event.clientX, y: event.clientY };
  }

  function handleTouchEnd(event) {
    if (event.pointerType !== "touch" || !event.isPrimary) return;
    lastTouchTime.current = event.timeStamp;
    const start = touchStart.current;
    touchStart.current = null;
    const tap = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    if (!start || event.target.closest("button") || Math.hypot(tap.x - start.x, tap.y - start.y) > 20) {
      lastTap.current = null;
      return;
    }
    if (isDoubleTap(lastTap.current, tap)) {
      lastTap.current = null;
      toggleFullscreen();
    } else {
      lastTap.current = tap;
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      setLoading(true);
      setError("");
      const params = new URLSearchParams({ limiting_magnitude: String(limit) });
      try {
        if (!live) params.set("timestamp", new Date(localTime).toISOString());
        const response = await fetch("/api/sky?" + params, { signal: controller.signal });
        if (!response.ok) throw new Error(`Sky service returned HTTP ${response.status}`);
        const sky = await response.json();
        if (!controller.signal.aborted) setData(sky);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    refresh();
    const timer = live ? setInterval(refresh, 30000) : null;
    return () => { controller.abort(); if (timer !== null) clearInterval(timer); };
  }, [live, localTime, limit]);

  const objects = useMemo(() => projectObjects(data, view), [data, view]);
  const labels = useMemo(() => prominentLabels(objects), [objects]);
  const patterns = useMemo(() => projectConstellations(data, view), [data, view]);
  const visiblePatterns = patterns.filter(pattern => pattern.segments.length > 0);
  const selectedPattern = showConstellations ? patterns.find(pattern => pattern.id === selectedPatternId) : null;
  function rememberSelectionTrigger() {
    if (!document.activeElement?.closest(".celestial-profile")) {
      selectionTrigger.current = document.activeElement;
    }
  }
  function selectPattern(id) {
    rememberSelectionTrigger();
    setShowConstellations(true);
    setSelectedPatternId(id);
    setSelectedKey(null);
  }
  function selectObject(key) {
    rememberSelectionTrigger();
    setSelectedKey(key);
    setSelectedPatternId(null);
  }
  function clearSelection() {
    setSelectedKey(null);
    setSelectedPatternId(null);
    selectionTrigger.current?.focus({ preventScroll: true });
  }
  useEffect(() => {
    if (!fullscreen && (selectedKey || selectedPatternId) && profileTitle.current) {
      profileTitle.current.focus({ preventScroll: true });
      profileTitle.current.scrollIntoView({ block: "nearest" });
    }
  }, [selectedKey, selectedPatternId, fullscreen]);
  const starsInView = objects.filter(object => object.type === "star").length;
  const bodiesInView = objects.length - starsInView;
  const selected = objects.find(object => object.key === selectedKey);
  const illumination = data?.illumination;
  const phase = illumination?.phase;
  const horizon = horizonY(view);
  const aspect = Math.tan(view.horizontalFov * Math.PI / 360) / Math.tan(view.verticalFov * Math.PI / 360);
  function updateWindow(key, value) {
    setWindowView(v => ({ ...v, [key]: value }));
    setExploreView(null);
  }
  function resetWindow() {
    setWindowView(initialView);
    setExploreView(null);
  }
  function toggleExploration() {
    if (exploring) {
      setExploreView(null);
    } else {
      setExploreView(windowView);
      skyWindow.current?.focus({ preventScroll: true });
    }
    setSelectedKey(null);
    setSelectedPatternId(null);
  }
  function pan(azimuthDelta, altitudeDelta) {
    setExploreView(current => shiftView(current ?? windowView, azimuthDelta, altitudeDelta));
    setSelectedKey(null);
    setSelectedPatternId(null);
  }
  function handleSkyKey(event) {
    if (event.target !== event.currentTarget) return;
    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    const step = event.shiftKey ? 15 : 5;
    pan(direction[0] * step, direction[1] * step);
  }
  const observation = data && new Date(data.timestamp).toLocaleString("en-US", {
    timeZone: observerZone, month: "long", day: "numeric", year: "numeric",
    hour: "numeric", minute: "2-digit", second: "2-digit", timeZoneName: "short",
  });

  return (
    <main className="shell">
      <header className="header">
        <div className="brand"><span className="brand-star" aria-hidden="true">✦</span><div><h1>My Little Sky</h1><p>Union City, California</p></div></div>
        <div className="header-actions">
          <button type="button" className="settings-toggle" aria-expanded={settingsOpen}
            aria-controls="window-settings" onClick={() => setSettingsOpen(open => !open)}>
            Window settings <span aria-hidden="true">{settingsOpen ? "▴" : "▾"}</span>
          </button>
          <a className="api-link" href="/docs">API docs ↗</a>
        </div>
      </header>
      <section className={`dashboard ${settingsOpen ? "settings-open" : "settings-closed"}`}>
        <aside id="window-settings" className="settings" aria-label="Window settings" hidden={!settingsOpen}>
          <div className="section-head"><h2>Window settings</h2><button className="text-button" onClick={resetWindow}>Reset</button></div>
          <div className="directions" aria-label="Quick window direction">
            {[["N",0],["E",90],["S",180],["W",270]].map(([name, value]) =>
              <button key={name} className={windowView.azimuth === value ? "active" : ""} aria-pressed={windowView.azimuth === value} onClick={() => updateWindow("azimuth", value)}>{name}</button>)}
          </div>
          <Slider label="Facing direction" min={0} max={359} value={windowView.azimuth} display={`${windowView.azimuth}° ${compass(windowView.azimuth)}`} onChange={v => updateWindow("azimuth", v)} />
          <Slider label="Look up angle" min={0} max={90} value={windowView.altitude} onChange={v => updateWindow("altitude", v)} />
          <div className="rule" />
          <Slider label="Horizontal field of view" min={10} max={140} value={windowView.horizontalFov} onChange={v => updateWindow("horizontalFov", v)} />
          <Slider label="Vertical field of view" min={10} max={120} value={windowView.verticalFov} onChange={v => updateWindow("verticalFov", v)} />
          <div className="rule" />
          <Slider label="Star magnitude limit" min={1} max={6.5} step={0.5} suffix="" value={limit} onChange={setLimit} />
          <p className="hint">Higher values include fainter stars. Does not filter the Moon or planets.</p>
          <div className="rule" />
          <h2>Observation time</h2>
          <div className="time-toggle">
            <button className={live ? "active" : ""} aria-pressed={live} onClick={() => setLive(true)}>Now</button>
            <button className={!live ? "active" : ""} aria-pressed={!live} onClick={() => { if (live) setLocalTime(localInputTime()); setLive(false); }}>Choose time</button>
          </div>
          {!live && <label className="date-label">Date and time (browser local time)<input type="datetime-local" value={localTime} onChange={e => { if (e.target.value) setLocalTime(e.target.value); }} /></label>}
          {live && <p className="hint">Refreshes every 30 seconds.</p>}
          <p className="hint">37.59° N · 122.02° W</p>
        </aside>
        <div className="sky-panel">
          <div className="sky-header">
            <div><p className="eyebrow">{exploring ? "Exploring sky" : "Your window"}</p>
              <h2>{compass(view.azimuth)} · {displayedAzimuth(view.azimuth)}°</h2>
              {exploring && <p className="explore-position">{Math.round(view.altitude)}° up · Window: {compass(windowView.azimuth)} {windowView.azimuth}°, {windowView.altitude}° up</p>}
            </div>
            <span className="status"><i className={live && !error ? "live" : ""} />{error ? "Connection issue" : live ? "Live sky" : "Fixed time"}</span>
          </div>
          {error && <div className="error" role="alert">{error}. {data ? "Showing last successful observation." : "Check that the backend is running."}</div>}
          {illumination && <div className={"illumination " + phase}>
            <span className="phase-dot" aria-hidden="true" />
            <strong>{phaseLabels[phase]}</strong>
            <span>Sun {illumination.sun_altitude.toFixed(1)}°</span>
            {phase !== "night" && <span className="visibility-note">Objects plotted for reference; visibility is reduced.</span>}
          </div>}
          <div ref={skyStage} className={`sky-stage ${fullscreen ? "is-fullscreen" : ""}`}>
            <button type="button" className="exploration-toggle" aria-pressed={exploring}
              onClick={toggleExploration}>{exploring ? "Return to my window" : "Explore sky"}</button>
            <button type="button" className="fullscreen-toggle" onClick={toggleFullscreen}
              aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              title={fullscreen ? "Exit fullscreen (Esc)" : "Fullscreen (double-click or double-tap the sky)"}>
              <span aria-hidden="true">{fullscreen ? "↙" : "⛶"}</span> {fullscreen ? "Exit fullscreen" : "Fullscreen"}
            </button>
            <div ref={skyWindow} className={`sky-window ${phase || ""} ${exploring ? "exploring" : ""}`} style={{ aspectRatio: aspect, "--sky-aspect": aspect }}
              role="region" tabIndex={0} aria-label={exploring ? "Exploring the sky. Use arrow keys to look around." : "Sky in your window. Use arrow keys to explore."}
              onKeyDown={handleSkyKey}
              onDoubleClick={event => {
                if (!event.target.closest("button") && event.timeStamp - lastTouchTime.current > 700) toggleFullscreen();
              }}
              onPointerDown={handleTouchStart} onPointerUp={handleTouchEnd}
              onPointerCancel={() => { touchStart.current = null; lastTap.current = null; }}>
              <div className="crosshair" aria-hidden="true" />
              {horizon >= 0 && horizon <= 1 && <div className="horizon" style={{ top: (horizon * 100) + "%" }}><span>Ideal horizon</span></div>}
              {showConstellations && <ConstellationLayer patterns={patterns} selectedId={selectedPatternId} onSelect={selectPattern} />}
              {objects.map(object => {
                const isStar = object.type === "star";
                const radius = isStar ? Math.max(1, Math.min(4, 3.2 - 0.48 * object.magnitude)) : object.type === "moon" ? 6 : 4;
                const label = labels.has(object.key);
                return <button key={object.key} className={`star object-${object.type} ${selectedKey === object.key ? "selected" : ""}`}
                  aria-label={`${objectName(object)}, ${typeLabel(object.type)}${isStar ? `, magnitude ${object.magnitude}` : ""}`}
                  title={objectName(object)}
                  style={{ left: (object.x * 100) + "%", top: (object.y * 100) + "%", "--dot": radius * 2 + "px" }}
                  aria-pressed={selectedKey === object.key}
                  onClick={() => selectObject(object.key)}>
                  {label && <span className={`object-label ${object.x > 0.72 ? "label-left" : ""}`}>{object.name}</span>}
                </button>;
              })}
              {!objects.length && !(showConstellations && visiblePatterns.length) && <div className="empty">{loading && !data ? "Calculating your sky…" : error && !data ? "No observation available" : "No objects in this window"}</div>}
              <div className="view-size">{fullscreen && exploring && `${compass(view.azimuth)} ${displayedAzimuth(view.azimuth)}° · ${Math.round(view.altitude)}° up · `}{view.horizontalFov}° × {view.verticalFov}°</div>
            </div>
          </div>
          <div className="sky-footer">
            <div><strong>{data ? starsInView : "—"}</strong> stars in view <span>· {data ? bodiesInView : "—"} planets or Moon · {data ? data.stars.length : "—"} stars above horizon</span></div>
            <span>{observation || "Waiting for observation"}</span>
          </div>
          {selected && <ObjectProfile object={selected} patterns={patterns} onSelectPattern={selectPattern}
            onClose={clearSelection} titleRef={profileTitle} />}
          {selectedPattern && <ConstellationProfile pattern={selectedPattern} objects={objects} limit={limit}
            onSelectObject={selectObject} onClose={clearSelection} titleRef={profileTitle} />}
          <div className="overlay-controls">
            <div className="legend" aria-label="Object marker legend"><span><i className="legend-star" /> Star</span><span><i className="legend-planet" /> Planet</span><span><i className="legend-moon" /> Moon</span>{showConstellations && <span><i className="legend-line" /> Constellation</span>}</div>
            <label className="constellation-toggle"><input type="checkbox" checked={showConstellations} onChange={e => setShowConstellations(e.target.checked)} /> Show constellations</label>
          </div>
          {showConstellations && data?.constellations && <section className="pattern-list" aria-label="Constellations in this window">
            <h3>Constellations in view</h3>
            {visiblePatterns.length ? <div className="pattern-chips">{visiblePatterns.map(pattern =>
              <button key={pattern.id} type="button" aria-pressed={selectedPatternId === pattern.id}
                className={selectedPatternId === pattern.id ? "active" : ""}
                onClick={() => selectPattern(pattern.id)}>{pattern.name}</button>)}</div> : <p className="hint">No lines from the eight curated figures in this window.</p>}
          </section>}
          <p className="note">Calculated positions, not a photograph. Marker sizes, Moon appearance and sky color are illustrative. Weather, glare, obstructions and atmospheric refraction are not modeled.</p>
        </div>
      </section>
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
