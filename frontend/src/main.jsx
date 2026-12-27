import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { projectStar, horizonY, compass } from "./projection.js";
import "./style.css";

const observerZone = "America/Los_Angeles";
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
  const [live, setLive] = useState(true);
  const [localTime, setLocalTime] = useState(localInputTime);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);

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

  const stars = useMemo(() => (data?.stars ?? []).map(star => projectStar(star, view)).filter(Boolean), [data, view]);
  const selected = stars.find(star => star.catalog_id === selectedId);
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
        <a className="api-link" href="/docs">API docs ↗</a>
      </header>
      <section className="dashboard">
        <div className="sky-panel">
          <div className="sky-header">
            <div><p className="eyebrow">Your window</p><h2>{compass(view.azimuth)} · {view.azimuth}°</h2></div>
            <span className="status"><i className={live && !error ? "live" : ""} />{error ? "Connection issue" : live ? "Live sky" : "Fixed time"}</span>
          </div>
          {error && <div className="error" role="alert">{error}. {data ? "Showing last successful observation." : "Check that the backend is running."}</div>}
          <div className="sky-window" style={{ aspectRatio: aspect, width: `min(100%, ${aspect * 560}px)` }} aria-label="Projected star positions in your window">
            <div className="crosshair" aria-hidden="true" />
            {horizon >= 0 && horizon <= 1 && <div className="horizon" style={{ top: (horizon * 100) + "%" }}><span>Ideal horizon</span></div>}
            {stars.map(star => {
              const radius = Math.max(1, Math.min(4, 3.2 - 0.48 * star.magnitude));
              return <button key={star.catalog_id} className={"star " + (selectedId === star.catalog_id ? "selected" : "")}
                aria-label={`HIP ${star.catalog_id}, magnitude ${star.magnitude}`}
                title={`HIP ${star.catalog_id} · magnitude ${star.magnitude}`}
                style={{ left: (star.x * 100) + "%", top: (star.y * 100) + "%", "--dot": radius * 2 + "px" }}
                onClick={() => setSelectedId(star.catalog_id)} />;
            })}
            {!stars.length && <div className="empty">{loading && !data ? "Calculating your sky…" : error && !data ? "No observation available" : "No stars in this window"}</div>}
            <div className="view-size">{view.horizontalFov}° × {view.verticalFov}°</div>
          </div>
          <div className="sky-footer">
            <div><strong>{data ? stars.length : "—"}</strong> stars in view <span>· {data ? data.stars.length : "—"} above horizon</span></div>
            <span>{observation || "Waiting for observation"}</span>
          </div>
          {selected && <div className="star-detail">
            <div><p className="eyebrow">Selected star</p><h3>HIP {selected.catalog_id}</h3></div>
            <div><span>Altitude</span><strong>{selected.altitude.toFixed(2)}°</strong></div>
            <div><span>Azimuth</span><strong>{selected.azimuth.toFixed(2)}°</strong></div>
            <div><span>Magnitude</span><strong>{selected.magnitude.toFixed(2)}</strong></div>
            <button className="close" aria-label="Clear star selection" onClick={() => setSelectedId(null)}>×</button>
          </div>}
          <p className="note">Calculated positions, not a photograph. Daylight, weather, obstructions and atmospheric refraction are not modeled.</p>
        </div>
        <aside className="settings">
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
          <Slider label="Limiting magnitude" min={1} max={6.5} step={0.5} suffix="" value={limit} onChange={setLimit} />
          <p className="hint">Higher values include fainter stars.</p>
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
      </section>
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
