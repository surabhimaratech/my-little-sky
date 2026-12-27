import { useEffect, useRef, useState } from "react";
import { isDoubleTap } from "./fullscreen.js";
import { panAngles, wheelPixels } from "./exploration.js";

const DRAG_THRESHOLD = 6;

// Keep gestures separate from the astronomy and the home-window settings.
export default function useSkyNavigation({ skyWindow, exploring, view, pan, toggleFullscreen }) {
  const pointer = useRef(null);
  const lastTap = useRef(null);
  const lastTouchTime = useRef(-Infinity);
  const lastDragTime = useRef(-Infinity);
  const suppressClick = useRef(false);
  const [dragging, setDragging] = useState(false);

  const horizontalFov = view.horizontalFov;
  const verticalFov = view.verticalFov;

  useEffect(() => {
    if (!exploring) return;
    const element = skyWindow.current;
    if (!element) return;
    function handleWheel(event) {
      // Let browser zoom gestures through; ordinary page scrolling is only
      // intercepted on the sky while Explore mode is active.
      if (event.ctrlKey || event.metaKey || (!event.deltaX && !event.deltaY)) return;
      event.preventDefault();
      const { width, height } = element.getBoundingClientRect();
      const [dx, dy] = wheelPixels(event.deltaX, event.deltaY, event.deltaMode, width, height);
      pan(...panAngles({ horizontalFov, verticalFov }, dx, dy, width, height));
      lastTap.current = null;
    }
    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => element.removeEventListener("wheel", handleWheel);
  }, [exploring, skyWindow, horizontalFov, verticalFov, pan]);

  function pointerDown(event) {
    if (!event.isPrimary || event.button !== 0) return;
    if (event.pointerType === "touch") lastTouchTime.current = event.timeStamp;
    suppressClick.current = false;
    const onButton = Boolean(event.target.closest("button"));
    if (onButton || event.pointerType !== "touch") lastTap.current = null;
    pointer.current = {
      id: event.pointerId,
      startX: event.clientX, startY: event.clientY,
      x: event.clientX, y: event.clientY,
      onButton, dragging: false,
      // A touch user explicitly enters Explore before swiping, so a normal
      // vertical page scroll never gets trapped by the chart.
      canPan: event.pointerType !== "touch" || exploring,
    };
  }

  function pointerMove(event) {
    const current = pointer.current;
    if (!current || current.id !== event.pointerId || !current.canPan) return;
    const distance = Math.hypot(event.clientX - current.startX, event.clientY - current.startY);
    if (!current.dragging && distance < DRAG_THRESHOLD) return;
    if (!current.dragging) {
      current.dragging = true;
      suppressClick.current = true;
      lastTap.current = null;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
    }
    const dx = event.clientX - current.x, dy = event.clientY - current.y;
    current.x = event.clientX;
    current.y = event.clientY;
    const { width, height } = event.currentTarget.getBoundingClientRect();
    // Like dragging a map: the scene follows the pointer, so the camera
    // turns in the opposite direction.
    if (dx || dy) pan(...panAngles(view, -dx, -dy, width, height));
    if (event.cancelable) event.preventDefault();
  }

  function pointerUp(event) {
    const current = pointer.current;
    if (!current || current.id !== event.pointerId) return;
    pointer.current = null;
    if (current.dragging) {
      lastDragTime.current = event.timeStamp;
      setDragging(false);
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      return;
    }
    if (event.pointerType !== "touch") return;
    lastTouchTime.current = event.timeStamp;
    const tap = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    if (current.onButton || event.target.closest("button") ||
        Math.hypot(tap.x - current.startX, tap.y - current.startY) >= DRAG_THRESHOLD) {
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

  function cancelPointer(event) {
    if (pointer.current?.id !== event.pointerId) return;
    if (pointer.current.dragging) lastDragTime.current = event.timeStamp;
    pointer.current = null;
    lastTap.current = null;
    setDragging(false);
  }

  return {
    dragging,
    handlers: {
      onPointerDown: pointerDown,
      onPointerMove: pointerMove,
      onPointerUp: pointerUp,
      onPointerCancel: cancelPointer,
      onPointerLeave: event => {
        if (!pointer.current?.dragging && event.pointerType !== "touch") cancelPointer(event);
      },
      onLostPointerCapture: event => {
        // Touch may transfer implicit capture from a star button to the
        // chart during a drag; only losing the chart's capture ends it.
        if (event.target === event.currentTarget) cancelPointer(event);
      },
      onClickCapture: event => {
        if (suppressClick.current && event.detail > 0) {
          suppressClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }
      },
      onDoubleClick: event => {
        if (!event.target.closest("button") &&
            event.timeStamp - lastTouchTime.current > 700 &&
            event.timeStamp - lastDragTime.current > 350) toggleFullscreen();
      },
    },
  };
}
