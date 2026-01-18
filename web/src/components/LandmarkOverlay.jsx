import React, { useEffect, useMemo, useRef, useState } from "react";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export default function LandmarkOverlay({
  photoUrl,
  placed,
  onPlace,
  onSelectPoint,
  activeEditId,
}) {
  const wrapRef = useRef(null);
  const imgRef = useRef(null);

  const [nat, setNat] = useState({ w: 0, h: 0 });
  const [base, setBase] = useState(null); // {left, top, w, h, contain}
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  const drag = useRef({ active: false, moved: false, sx: 0, sy: 0, px: 0, py: 0, lastPanAt: 0 });

  const recomputeBase = () => {
    const wrap = wrapRef.current;
    if (!wrap || !nat.w || !nat.h) return;

    const cw = wrap.clientWidth;
    const ch = wrap.clientHeight;

    const contain = Math.min(cw / nat.w, ch / nat.h);
    const w = nat.w * contain;
    const h = nat.h * contain;
    const left = (cw - w) / 2;
    const top = (ch - h) / 2;

    setBase({ left, top, w, h, contain });
  };

  useEffect(() => {
    recomputeBase();
    window.addEventListener("resize", recomputeBase);
    return () => window.removeEventListener("resize", recomputeBase);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nat.w, nat.h]);

  const resetView = () => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  };

  const screenToNatural = (cx, cy) => {
    if (!base) return null;

    // Into base image box coordinates
    const xIn = cx - base.left;
    const yIn = cy - base.top;

    const centerX = base.w / 2;
    const centerY = base.h / 2;

    // Remove pan & zoom (inverse)
    const xBase = (xIn - centerX - pan.x) / scale + centerX;
    const yBase = (yIn - centerY - pan.y) / scale + centerY;

    if (xBase < 0 || yBase < 0 || xBase > base.w || yBase > base.h) return null;

    // Base -> natural
    return { x: xBase / base.contain, y: yBase / base.contain };
  };

  const naturalToScreen = (xNat, yNat) => {
    if (!base) return null;

    const xBase = xNat * base.contain;
    const yBase = yNat * base.contain;

    const centerX = base.w / 2;
    const centerY = base.h / 2;

    const xZ = (xBase - centerX) * scale + centerX + pan.x;
    const yZ = (yBase - centerY) * scale + centerY + pan.y;

    return { x: base.left + xZ, y: base.top + yZ };
  };

  const placedScreen = useMemo(() => {
    if (!base) return [];
    return (placed || [])
      .map((p) => {
        const s = naturalToScreen(p.x, p.y);
        if (!s) return null;
        return { ...p, sx: s.x, sy: s.y };
      })
      .filter(Boolean);
  }, [placed, base, scale, pan]);

  const onImgLoad = () => {
    const img = imgRef.current;
    if (!img) return;
    setNat({ w: img.naturalWidth, h: img.naturalHeight });
    resetView();
    setTimeout(recomputeBase, 0);
  };

  const onClick = (e) => {
    // If the user was panning, don't drop a point on mouse-up.
    if (drag.current.moved) {
      drag.current.moved = false;
      drag.current.lastPanAt = Date.now();
      return;
    }
    // Also ignore clicks immediately after a pan ends (small drags can still fire click).
    if (Date.now() - (drag.current.lastPanAt || 0) < 220) {
      return;
    }
    const wrap = wrapRef.current;
    if (!wrap) return;

    const r = wrap.getBoundingClientRect();
    const cx = e.clientX - r.left;
    const cy = e.clientY - r.top;

    const pt = screenToNatural(cx, cy);
    if (!pt) return;

    // If clicking near an existing point, treat it as an edit select.
    if (onSelectPoint && Array.isArray(placed) && placed.length) {
      const thresh = 10 / (scale || 1);
      let best = null;
      for (const p of placed) {
        const dx = p.x - pt.x;
        const dy = p.y - pt.y;
        const d = Math.hypot(dx, dy);
        if (d <= thresh && (!best || d < best.d)) best = { d, id: p.id };
      }
      if (best) {
        onSelectPoint(best.id);
        return;
      }
    }
    onPlace(pt);
  };

  const onWheel = (e) => {
    e.preventDefault();
    const wrap = wrapRef.current;
    if (!wrap || !base) return;

    const r = wrap.getBoundingClientRect();
    const cx = e.clientX - r.left;
    const cy = e.clientY - r.top;

    const anchor = screenToNatural(cx, cy);
    if (!anchor) return;

    const zoomFactor = e.deltaY > 0 ? 0.92 : 1.08;
    const nextScale = clamp(scale * zoomFactor, 1, 8);

    // Keep anchor under cursor
    const centerX = base.w / 2;
    const centerY = base.h / 2;

    const axBase = anchor.x * base.contain;
    const ayBase = anchor.y * base.contain;

    const xIn = cx - base.left;
    const yIn = cy - base.top;

    const newPanX = xIn - ((axBase - centerX) * nextScale + centerX);
    const newPanY = yIn - ((ayBase - centerY) * nextScale + centerY);

    setScale(nextScale);
    setPan({ x: newPanX, y: newPanY });
  };

  const onMouseDown = (e) => {
    if (e.button !== 0) return;
    drag.current = {
      active: true,
      moved: false,
      sx: e.clientX,
      sy: e.clientY,
      px: pan.x,
      py: pan.y,
      lastPanAt: drag.current.lastPanAt || 0,
    };
  };

  const onMouseMove = (e) => {
    if (!drag.current.active) return;
    const dx = e.clientX - drag.current.sx;
    const dy = e.clientY - drag.current.sy;
    // Slight drags should count as a pan so we don't accidentally place points.
    if (!drag.current.moved && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
      drag.current.moved = true;
    }
    if (drag.current.moved) {
      setPan({ x: drag.current.px + dx, y: drag.current.py + dy });
    }
  };

  const onMouseUp = () => {
    drag.current.active = false;
    if (drag.current.moved) {
      drag.current.lastPanAt = Date.now();
    }
  };

  return (
    <div
      ref={wrapRef}
      onClick={onClick}
      onWheel={onWheel}
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onMouseLeave={onMouseUp}
      onDoubleClick={(e) => {
        e.preventDefault();
        resetView();
      }}
      style={{
        position: "relative",
        width: "100%",
        height: 560,
        borderRadius: 14,
        border: "1px solid var(--border)",
        background: "#070a0f",
        overflow: "hidden",
        cursor: drag.current.active ? "grabbing" : "crosshair",
        userSelect: "none",
      }}
      title="Wheel = zoom • Drag = pan • Double click = reset"
    >
      <img
        ref={imgRef}
        src={photoUrl}
        alt="mapping"
        onLoad={onImgLoad}
        draggable={false}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "contain",
          pointerEvents: "none",
          // Keep the photo and dots in the same zoom/pan transform
          transform: base ? `translate(${pan.x}px, ${pan.y}px) scale(${scale})` : "none",
          transformOrigin: base ? `${base.left + base.w / 2}px ${base.top + base.h / 2}px` : "50% 50%",
        }}
      />

      {placedScreen.map((p, i) => (
        <div
          key={`${p.id}-${i}`}
          style={{
            position: "absolute",
            left: p.sx - 4,
            top: p.sy - 4,
            width: 8,
            height: 8,
            borderRadius: 999,
            background: p.id === activeEditId ? "#ffd166" : "var(--accent)",
            boxShadow: "0 0 0 2px rgba(0,0,0,0.55)",
            pointerEvents: "none",
          }}
        />
      ))}

      <div
        style={{
          position: "absolute",
          right: 10,
          bottom: 10,
          display: "flex",
          gap: 8,
          alignItems: "center",
          background: "rgba(0,0,0,0.45)",
          border: "1px solid var(--border)",
          borderRadius: 999,
          padding: "6px 10px",
          fontSize: 12,
        }}
      >
        <span className="muted">Zoom</span>
        <span style={{ fontWeight: 800 }}>{scale.toFixed(2)}x</span>
        <button
          className="ghost"
          style={{ padding: "6px 10px" }}
          onClick={(e) => {
            e.stopPropagation();
            resetView();
          }}
        >
          Reset
        </button>
      </div>
    </div>
  );
}
