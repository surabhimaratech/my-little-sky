import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { projectObjects, prominentLabels, projectConstellations, horizonY, compass } from "./projection.js";
import { isDoubleTap } from "./fullscreen.js";
import ConstellationLayer from "./ConstellationLayer.jsx";
import "./style.css";

const observerZone = "America/Los_Angeles";
const phaseLabels = {
  daylight: "Daylight", civil_twilight: "Civil twilight",
  nautical_twilight: "Nautical twilight", astronomical_twilight: "Astronomical twilight",
  night: "Night",
};
const objectName = object => object.name || `HIP ${object.catalog_id}`;
const typeLabel = type => ({ star: "Star", planet: "Planet", moon: "Moon" })[type];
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
  const [view, setView] = useState(initialView);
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
  const selectPattern = id => {
    setSelectedPatternId(id);
    setSelectedKey(null);
  };
  const starsInView = objects.filter(object => object.type === "star").length;
  const bodiesInView = objects.length - starsInView;
  const selected = objects.find(object => object.key === selectedKey);
  const illumination = data?.illumination;
  const phase = illumination?.phase;
  const horizon = horizonY(view);
  const aspect = Math.tan(view.horizontalFov * Math.PI / 360) / Math.tan(view.verticalFov * Math.PI / 360);
  const update = (key, value) => setView(v => ({ ...v, [key]: value }));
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
          <div className="section-head"><h2>Window settings</h2><button className="text-button" onClick={() => setView(initialView)}>Reset</button></div>
          <div className="directions" aria-label="Quick window direction">
            {[["N",0],["E",90],["S",180],["W",270]].map(([name, value]) =>
              <button key={name} className={view.azimuth === value ? "active" : ""} aria-pressed={view.azimuth === value} onClick={() => update("azimuth", value)}>{name}</button>)}
          </div>
          <Slider label="Facing direction" min={0} max={359} value={view.azimuth} display={`${view.azimuth}° ${compass(view.azimuth)}`} onChange={v => update("azimuth", v)} />
          <Slider label="Look up angle" min={0} max={90} value={view.altitude} onChange={v => update("altitude", v)} />
          <div className="rule" />
          <Slider label="Horizontal field of view" min={10} max={140} value={view.horizontalFov} onChange={v => update("horizontalFov", v)} />
          <Slider label="Vertical field of view" min={10} max={120} value={view.verticalFov} onChange={v => update("verticalFov", v)} />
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
            <div><p className="eyebrow">Your window</p><h2>{compass(view.azimuth)} · {view.azimuth}°</h2></div>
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
            <button type="button" className="fullscreen-toggle" onClick={toggleFullscreen}
              aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              title={fullscreen ? "Exit fullscreen (Esc)" : "Fullscreen (double-click or double-tap the sky)"}>
              <span aria-hidden="true">{fullscreen ? "↙" : "⛶"}</span> {fullscreen ? "Exit fullscreen" : "Fullscreen"}
            </button>
            <div className={`sky-window ${phase || ""}`} style={{ aspectRatio: aspect, "--sky-aspect": aspect }}
              aria-label="Projected celestial object positions in your window"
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
                  onClick={() => { setSelectedKey(object.key); setSelectedPatternId(null); }}>
                  {label && <span className={`object-label ${object.x > 0.72 ? "label-left" : ""}`}>{object.name}</span>}
                </button>;
              })}
              {!objects.length && !(showConstellations && visiblePatterns.length) && <div className="empty">{loading && !data ? "Calculating your sky…" : error && !data ? "No observation available" : "No objects in this window"}</div>}
              <div className="view-size">{view.horizontalFov}° × {view.verticalFov}°</div>
            </div>
          </div>
          <div className="sky-footer">
            <div><strong>{data ? starsInView : "—"}</strong> stars in view <span>· {data ? bodiesInView : "—"} planets or Moon · {data ? data.stars.length : "—"} stars above horizon</span></div>
            <span>{observation || "Waiting for observation"}</span>
          </div>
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
          {selectedPattern && <section className="pattern-detail" aria-label={`${selectedPattern.name} details`}>
            <div className="pattern-detail-header">
              <div><p className="eyebrow">Constellation figure</p><h3>{selectedPattern.name}</h3><p>{selectedPattern.description}</p></div>
              <button className="close" aria-label="Clear constellation selection" onClick={() => setSelectedPatternId(null)}>×</button>
            </div>
            <p className="member-count"><strong>{selectedPattern.visibleCount} / {selectedPattern.members.length}</strong> anchor stars inside the window</p>
            <div className="member-grid">{selectedPattern.members.map(member =>
              <div key={member.catalog_id} className="member">
                <span>{member.name || `HIP ${member.catalog_id}`}<small>HIP {member.catalog_id}</small></span>
                <span className={member.inView ? "member-in-view" : ""}>{member.inView ? "In window" : member.altitude < 0 ? "Below horizon" : "Outside window"}</span>
              </div>)}</div>
            <p className="hint">Anchor counts are geometric, even when a star is fainter than the chosen magnitude limit.</p>
          </section>}
          {selected && <div className="star-detail">
            <div><p className="eyebrow">{typeLabel(selected.type)}</p><h3>{objectName(selected)}</h3>{selected.type === "star" && selected.name && <span>HIP {selected.catalog_id}</span>}</div>
            <div><span>Altitude</span><strong>{selected.altitude.toFixed(2)}°</strong></div>
            <div><span>Azimuth</span><strong>{selected.azimuth.toFixed(2)}°</strong></div>
            {selected.type === "star" && <div><span>Magnitude</span><strong>{selected.magnitude.toFixed(2)}</strong></div>}
            <button className="close" aria-label="Clear object selection" onClick={() => setSelectedKey(null)}>×</button>
          </div>}
          <p className="note">Calculated positions, not a photograph. Marker sizes, Moon appearance and sky color are illustrative. Weather, glare, obstructions and atmospheric refraction are not modeled.</p>
        </div>
      </section>
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
