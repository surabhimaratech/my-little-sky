import React from "react";
import { compass } from "./projection.js";
import { anchorFigures, anchorStatus, objectName, objectNote, typeLabel } from "./profiles.js";

function ProfileHeader({ title, label, description, kind, onClose, titleRef }) {
  return (
    <header className="profile-header">
      <div className="profile-intro">
        <p className="eyebrow">{label}</p>
        <h3 id="celestial-profile-title" ref={titleRef} tabIndex={-1}>{title}</h3>
        <p className="profile-description">{description}</p>
      </div>
      <button type="button" className="profile-close" aria-label={`Clear ${kind} selection`} onClick={onClose}>×</button>
    </header>
  );
}

export function ObjectProfile({ object, patterns, onSelectPattern, onClose, titleRef }) {
  const isStar = object.type === "star";
  const figures = anchorFigures(object, patterns);
  const label = isStar && object.name ? `Star · HIP ${object.catalog_id}` : typeLabel(object.type);
  return (
    <section className="celestial-profile" aria-labelledby="celestial-profile-title">
      <ProfileHeader title={objectName(object)} label={label} description={objectNote(object)}
        kind="object" onClose={onClose} titleRef={titleRef} />
      <dl className="profile-metrics">
        <div><dt>Altitude</dt><dd>{object.altitude.toFixed(2)}°</dd><small>Above the ideal horizon</small></div>
        <div><dt>Azimuth</dt><dd>{object.azimuth.toFixed(2)}° <span>{compass(object.azimuth)}</span></dd><small>Clockwise from true north</small></div>
        {isStar && <div><dt>Visual magnitude</dt><dd>{object.magnitude.toFixed(2)}</dd><small>Lower means brighter</small></div>}
      </dl>
      {figures.length > 0 && <div className="profile-related">
        <h4>Anchor star in</h4>
        <div className="pattern-chips">{figures.map(pattern =>
          <button type="button" key={pattern.id} onClick={() => onSelectPattern(pattern.id)}>{pattern.name} <span aria-hidden="true">↗</span></button>
        )}</div>
      </div>}
      {!isStar && <p className="hint">Brightness, phase and physical size are not calculated for solar-system objects.</p>}
    </section>
  );
}

export function ConstellationProfile({ pattern, objects, limit, onSelectObject, onClose, titleRef }) {
  const plottedIds = new Set(objects.filter(object => object.type === "star").map(object => object.catalog_id));
  const count = pattern.members.length;
  return (
    <section className="celestial-profile constellation-profile" aria-labelledby="celestial-profile-title">
      <ProfileHeader title={pattern.name} label="Constellation figure" description={pattern.description}
        kind="constellation" onClose={onClose} titleRef={titleRef} />
      <div className="profile-coverage">
        <div><strong>{pattern.visibleCount} <span>/ {count}</span></strong><span> anchor stars in the window</span></div>
        <meter min={0} max={Math.max(1, count)} value={pattern.visibleCount} aria-label="Anchor stars in the window" />
      </div>
      <h4 className="profile-anchor-heading">Anchor stars</h4>
      <ul className="profile-anchors">{pattern.members.map(member => {
        const plotted = plottedIds.has(member.catalog_id);
        const status = anchorStatus(member, plotted, limit);
        const detail = <><span className="anchor-name">{objectName(member)}<small>HIP {member.catalog_id} · mag {member.magnitude.toFixed(2)}</small></span>
          <span className={plotted ? "anchor-status plotted" : "anchor-status"}>{status}{plotted && <span aria-hidden="true"> ↗</span>}</span></>;
        return <li key={member.catalog_id}>{plotted
          ? <button type="button" className="profile-anchor" onClick={() => onSelectObject("star:" + member.catalog_id)}>{detail}</button>
          : <div className="profile-anchor">{detail}</div>}</li>;
      })}</ul>
      <p className="hint">This is a simplified figure, not its full official constellation. Anchor counts are geometric, independent of the magnitude limit.</p>
    </section>
  );
}
