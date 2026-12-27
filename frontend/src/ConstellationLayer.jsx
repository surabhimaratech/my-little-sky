import React, { useEffect, useRef } from "react";

// Draw projected lines at the actual CSS window size and device pixel ratio.
// The observer also handles resizing caused by changing horizontal/vertical FOV.
export default function ConstellationLayer({ patterns, selectedId = null, onSelect }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    function draw() {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      const ctx = canvas.getContext("2d");
      ctx.scale(ratio, ratio);
      for (const pattern of patterns) {
        ctx.beginPath();
        ctx.strokeStyle = pattern.id === selectedId ? "#e6cc92" : "rgba(140, 179, 226, .65)";
        ctx.lineWidth = pattern.id === selectedId ? 1.8 : 1;
        for (const { start, end } of pattern.segments) {
          ctx.moveTo(start.x * width, start.y * height);
          ctx.lineTo(end.x * width, end.y * height);
        }
        ctx.stroke();
      }
    }
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [patterns, selectedId]);

  return <>
    <canvas ref={ref} className="constellation-lines" aria-hidden="true" />
    {patterns.filter(pattern => pattern.label).map(pattern => {
      const Tag = onSelect ? "button" : "span";
      return <Tag key={pattern.id}
        className={`constellation-label ${selectedId === pattern.id ? "active" : ""}`}
        style={{ left: Math.max(8, Math.min(92, pattern.label.x * 100)) + "%", top: Math.max(4, Math.min(90, pattern.label.y * 100)) + "%" }}
        {...(onSelect ? { type: "button", onClick: () => onSelect(pattern.id), "aria-label": `Explore ${pattern.name}`, "aria-pressed": selectedId === pattern.id } : {})}
      >{pattern.name}</Tag>;
    })}
  </>;
}
