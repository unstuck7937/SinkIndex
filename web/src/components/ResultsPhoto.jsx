import React, { useEffect, useMemo, useRef, useState } from "react";

// Lightweight, non-interactive photo panel used in Results.
// Draws measurement guides for the hovered/selected ratio.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const dx = (a, b) => Math.abs(a.x - b.x);
const dy = (a, b) => Math.abs(a.y - b.y);

function buildMap(placed) {
  const m = {};
  (placed || []).forEach((p) => {
    m[p.id] = p;
  });
  return m;
}

// “How it’s measured” guide definitions.
// Each ratio gets one or more guide segments.
// - kind: "h" / "v" uses ImageMeter-style projection from point A
// - kind: "d" is a direct (diagonal) segment
// - label: false means “draw line, but don’t treat it as the primary labeled measurement line”
export const VIZ_BY_RATIO_ID = {
  // Width/height + spacing
  eye_seperation_ratio: {
    segments: [
      { kind: "h", a: "left_pupil", b: "right_pupil" },
      { kind: "h", a: "left_zygion", b: "right_zygion", label: false },
    ],
  },
  inner_canthal_distance: {
    segments: [
      { kind: "h", a: "left_canthus_medial", b: "right_canthus_medial" },
      { kind: "h", a: "left_zygion", b: "right_zygion", label: false },
    ],
  },
  eye_spacing_one_eye_test: {
    segments: [
      { kind: "h", a: "left_canthus_medial", b: "right_canthus_medial" },
      // reference eye widths (no label)
      { kind: "h", a: "left_canthus_medial", b: "left_sulcus_lateralis", label: false },
      { kind: "h", a: "right_canthus_medial", b: "right_sulcus_lateralis", label: false },
    ],
  },
  interpupillary_mouth_width_ratio: {
    segments: [
      { kind: "h", a: "left_pupil", b: "right_pupil", label: false },
      { kind: "h", a: "left_cheilion", b: "right_cheilion" },
    ],
  },
  facial_width_to_height_ratio_fwhr: {
    segments: [
      { kind: "h", a: "left_zygion", b: "right_zygion" },
      { kind: "v", a: "brow_midpoint", b: "labiale_superius", label: false },
    ],
  },
  total_facial_height_to_width: {
    segments: [
      { kind: "v", a: "trichion", b: "menton" },
      { kind: "h", a: "left_zygion", b: "right_zygion", label: false },
    ],
  },
  midface_ratio: {
    segments: [
      { kind: "v", a: "labiale_superius", b: "pupil_line" },
      { kind: "h", a: "left_pupil", b: "right_pupil", label: false },
    ],
  },

  // Thirds
  facial_third_upper: {
    segments: [
      { kind: "v", a: "trichion", b: "brow_midpoint" },
      { kind: "v", a: "trichion", b: "menton", label: false },
    ],
  },
  facial_third_middle: {
    segments: [
      { kind: "v", a: "brow_midpoint", b: "subnasale" },
      { kind: "v", a: "trichion", b: "menton", label: false },
    ],
  },
  facial_third_lower: {
    segments: [
      { kind: "v", a: "subnasale", b: "menton" },
      { kind: "v", a: "trichion", b: "menton", label: false },
    ],
  },
  lower_third_proportion: {
    segments: [
      { kind: "v", a: "nasal_base", b: "menton" },
      { kind: "v", a: "nasal_base", b: "mouth_middle", label: false },
    ],
  },

  // Jaw/neck widths
  bigonial_width: {
    // Show both: bigonial (labeled) and bizygo (unlabeled reference)
    segments: [
      { kind: "h", a: "left_gonion_superior", b: "right_gonion_superior" },
      { kind: "h", a: "left_zygion", b: "right_zygion", label: false },
    ],
  },
  jaw_width: {
    segments: [
      { kind: "h", a: "left_jaw_width", b: "right_jaw_width" },
      { kind: "h", a: "left_zygion", b: "right_zygion", label: false },
    ],
  },
  neck_width: {
    // Show both: neck (labeled) + bigonial (unlabeled reference)
    segments: [
      { kind: "h", a: "left_cervicale_lateralis", b: "right_cervicale_lateralis" },
      { kind: "h", a: "left_gonion_superior", b: "right_gonion_superior", label: false },
    ],
  },
  bitemperal_width: {
    segments: [
      { kind: "h", a: "left_temporal", b: "right_temporal" },
      { kind: "h", a: "left_zygion", b: "right_zygion", label: false },
    ],
  },

  // Nose + mouth
  mouth_to_nose_width: {
    segments: [
      { kind: "h", a: "left_cheilion", b: "right_cheilion" },
      { kind: "h", a: "left_ala_nasi", b: "right_ala_nasi", label: false },
    ],
  },
  nose_width_to_height: {
    segments: [
      { kind: "h", a: "left_ala_nasi", b: "right_ala_nasi" },
      { kind: "v", a: "nasion", b: "subnasale", label: false },
    ],
  },
  nose_width_to_icd: {
    segments: [
      { kind: "h", a: "left_canthus_medial", b: "right_canthus_medial" },
      { kind: "h", a: "left_ala_nasi", b: "right_ala_nasi", label: false },
    ],
  },
  nose_to_bizygo_ratio: {
    segments: [
      { kind: "h", a: "left_ala_nasi", b: "right_ala_nasi" },
      { kind: "h", a: "left_zygion", b: "right_zygion", label: false },
    ],
  },
  chin_to_philtrum: {
    segments: [
      { kind: "v", a: "labiale_inferius", b: "menton" },
      { kind: "v", a: "labiale_superius", b: "nasal_base", label: false },
    ],
  },
  lower_lip_to_upper_lip_ratio: {
    segments: [
      { kind: "v", a: "mouth_middle", b: "labiale_inferius" },
      { kind: "v", a: "labiale_superius", b: "mouth_middle", label: false },
    ],
  },

  // Eye/eyebrow geometry
  canthal_tilt: {
    segments: [
      { kind: "d", a: "left_canthus_medial", b: "left_canthus_lateral" },
      { kind: "d", a: "right_canthus_medial", b: "right_canthus_lateral", label: false },
    ],
  },
  eye_aspect_ratio: {
    segments: [
      { kind: "h", a: "left_canthus_medial", b: "left_canthus_lateral" },
      { kind: "v", a: "left_upper_eyelid", b: "left_lower_eyelid", label: false },
      { kind: "h", a: "right_canthus_medial", b: "right_canthus_lateral", label: false },
      { kind: "v", a: "right_upper_eyelid", b: "right_lower_eyelid", label: false },
    ],
  },
  eyebrow_tilt: {
    segments: [
      { kind: "d", a: "left_brow_inner_corner", b: "left_brow_arch" },
      { kind: "d", a: "right_brow_inner_corner", b: "right_brow_arch", label: false },
    ],
  },
  eyebrow_setedness: {
    // Denominator: eye height, Numerator: pupil -> lowest brow point (inner corner)
    segments: [
      { kind: "v", a: "left_pupil", b: "left_brow_inner_corner" },
      { kind: "v", a: "left_upper_eyelid", b: "left_lower_eyelid", label: false },
      { kind: "v", a: "right_pupil", b: "right_brow_inner_corner", label: false },
      { kind: "v", a: "right_upper_eyelid", b: "right_lower_eyelid", label: false },
      // Visualize the lowest brow point level (FaceIQLabs-style)
      { kind: "h", a: "left_brow_inner_corner", b: "right_brow_inner_corner", label: false, style: "dotted" },
    ],
  },
  brow_lenght_to_face_width_ratio: {
    // Shows both brow lengths + bizygo reference. Only the first brow gets the label.
    segments: [
      { kind: "h", a: "left_brow_head", b: "left_brow_tail" },
      { kind: "h", a: "right_brow_head", b: "right_brow_tail", label: false },
      { kind: "h", a: "left_zygion", b: "right_zygion", label: false },
    ],
  },

  // Angles
  jaw_frontal_angle: {
    segments: [
      // Correct JFA visual: Gonion Inferior -> Mentum Lateralis (both sides), extended to intersection.
      { kind: "d", a: "left_gonion_inferior", b: "jfa_vertex" },
      { kind: "d", a: "right_gonion_inferior", b: "jfa_vertex", label: false },
    ],
  },
  ipsilateral_alar_angle: {
    segments: [
      // Correct IAA visual: Subnasale -> Eyelid Hood Ends
      // In our mapping set, eyelid hood ends are placed as Sulcus Palpebralis Lateralis.
      { kind: "d", a: "subnasale", b: "left_sulcus_lateralis" },
      { kind: "d", a: "subnasale", b: "right_sulcus_lateralis", label: false },
    ],
  },
  eye_mouth_eye_eme: {
    segments: [
      { kind: "d", a: "mouth_middle", b: "left_pupil" },
      { kind: "d", a: "mouth_middle", b: "right_pupil", label: false },
    ],
  },
  eye_mouth_eye: {
    segments: [
      { kind: "d", a: "mouth_middle", b: "left_pupil" },
      { kind: "d", a: "mouth_middle", b: "right_pupil", label: false },
    ],
  },
  deviation_of_iaa_to_jfa: {
    segments: [
      // JFA rays
      { kind: "d", a: "left_gonion_inferior", b: "jfa_vertex" },
      { kind: "d", a: "right_gonion_inferior", b: "jfa_vertex", label: false },
      // IAA rays (unlabeled context)
      { kind: "d", a: "subnasale", b: "left_sulcus_lateralis", label: false },
      { kind: "d", a: "subnasale", b: "right_sulcus_lateralis", label: false },
    ],
  },

  // Cheekbone setedness
  cheekbones_high_setedness: {
    // Numerator: cupid -> bizygo level, Denominator: cupid -> pupil level
    segments: [
      { kind: "v", a: "labiale_superius", b: "bizygo_line" },
      { kind: "v", a: "labiale_superius", b: "pupil_line", label: false },
      // Add FaceIQLabs-style level guides
      { kind: "h", a: "left_pupil", b: "right_pupil", label: false, style: "dotted" },
      { kind: "h", a: "left_zygion", b: "right_zygion", label: false, style: "dotted" },
    ],
  },
};

// Virtual line helpers: these allow us to draw “level” lines even when a ratio is defined by a level.
// We resolve them to y-values computed from existing landmarks.
function resolveVirtualPoint(id, map) {
  if (map[id]) return map[id];

  // pupil_line: average pupil y
  if (id === "pupil_line") {
    const lp = map.left_pupil;
    const rp = map.right_pupil;
    if (!lp || !rp) return null;
    return { x: (lp.x + rp.x) / 2, y: (lp.y + rp.y) / 2 };
  }

  // bizygo_line: average y of zygions
  if (id === "bizygo_line") {
    const lz = map.left_zygion;
    const rz = map.right_zygion;
    if (!lz || !rz) return null;
    return { x: (lz.x + rz.x) / 2, y: (lz.y + rz.y) / 2 };
  }

  // JFA vertex: intersection of the two rays (Gonion Inferior -> Mentum Lateralis) extended.
  if (id === "jfa_vertex") {
    const lgi = map.left_gonion_inferior;
    const rgi = map.right_gonion_inferior;
    const lml = map.left_mentum_lateralis;
    const rml = map.right_mentum_lateralis;
    if (!lgi || !rgi || !lml || !rml) return null;

    // Line intersection helper
    const x1 = lgi.x, y1 = lgi.y;
    const x2 = lml.x, y2 = lml.y;
    const x3 = rgi.x, y3 = rgi.y;
    const x4 = rml.x, y4 = rml.y;

    const den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    if (Math.abs(den) < 1e-6) {
      // If nearly parallel, fall back to mid-point between chin laterals.
      return { x: (lml.x + rml.x) / 2, y: (lml.y + rml.y) / 2 };
    }

    const px = ((x1 * y2 - y1 * x2) * (x3 - x4) - (x1 - x2) * (x3 * y4 - y3 * x4)) / den;
    const py = ((x1 * y2 - y1 * x2) * (y3 - y4) - (y1 - y2) * (x3 * y4 - y3 * x4)) / den;
    return { x: px, y: py };
  }

  // bizygo_line: y-level of zygions
  if (id === "bizygo_line") {
    const lz = map.left_zygion;
    const rz = map.right_zygion;
    if (!lz || !rz) return null;
    return { x: (lz.x + rz.x) / 2, y: (lz.y + rz.y) / 2 };
  }

  // brow_midpoint: midpoint between brow inner corners if present
  if (id === "brow_midpoint") {
    const lb = map.left_brow_inner_corner || map.left_brow_head;
    const rb = map.right_brow_inner_corner || map.right_brow_head;
    if (!lb || !rb) return null;
    return { x: (lb.x + rb.x) / 2, y: (lb.y + rb.y) / 2 };
  }

  return null;
}

function defaultSegmentsForRatio(ratio, map) {
  // Fallback: if we can’t determine anything, draw nothing.
  // If we have at least two landmarks referenced in tiersText, we still won’t parse it here.
  // We keep fallback minimal and safe.
  return [];
}

export default function ResultsPhoto({ photoUrl, placed, ratioId, ratioMeta = null, height = 560 }) {
  const wrapRef = useRef(null);
  const imgRef = useRef(null);
  const [nat, setNat] = useState({ w: 0, h: 0 });
  const [base, setBase] = useState(null); // { left, top, w, h, contain }

  const map = useMemo(() => buildMap(placed), [placed]);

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

  const onImgLoad = () => {
    const img = imgRef.current;
    if (!img) return;
    setNat({ w: img.naturalWidth, h: img.naturalHeight });
    setTimeout(recomputeBase, 0);
  };

  const natToScreen = (p) => {
    if (!base || !p) return null;
    return {
      x: base.left + p.x * base.contain,
      y: base.top + p.y * base.contain,
    };
  };

  const viz = VIZ_BY_RATIO_ID[ratioId] || null;
  const segments = useMemo(() => {
    if (!ratioId) return [];
    const def = VIZ_BY_RATIO_ID[ratioId];
    if (def?.segments?.length) return def.segments;
    return defaultSegmentsForRatio(ratioId, map);
  }, [ratioId, map]);

  const guides = useMemo(() => {
    if (!base || !segments.length) return { lines: [], points: [] };

    const ptsOut = [];
    const linesOut = segments
      .map((s) => {
        const aNat = resolveVirtualPoint(s.a, map);
        const bNat = resolveVirtualPoint(s.b, map);
        if (!aNat || !bNat) return null;

        const a0 = natToScreen(aNat);
        const b0 = natToScreen(bNat);
        if (!a0 || !b0) return null;

        // Projection lines: h uses y of a, v uses x of a (ImageMeter style)
        // Direct lines (d) connect points straight.
        let a = a0;
        let b = b0;
        if (s.kind === "h") {
          a = { x: a0.x, y: a0.y };
          b = { x: b0.x, y: a0.y };
        } else if (s.kind === "v") {
          a = { x: a0.x, y: a0.y };
          b = { x: a0.x, y: b0.y };
        }

        // collect endpoints for dots
        ptsOut.push(a, b);

        return {
          x1: a.x,
          y1: a.y,
          x2: b.x,
          y2: b.y,
          label: s.label !== false,
          style: s.style || "solid",
        };
      })
      .filter(Boolean);

    // de-dupe very close points
    const uniq = [];
    const eps = 2.5;
    for (const p of ptsOut) {
      if (!p) continue;
      if (!uniq.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < eps)) uniq.push(p);
    }

    return { lines: linesOut, points: uniq };
  }, [base, segments, map]);

  const displayValue = useMemo(() => {
    if (!ratioMeta) return null;
    const v = ratioMeta.value;
    const u = ratioMeta.unit;
    if (v == null) return null;
    if (!u) return String(v);
    // If value already contains unit symbol, don't double append.
    const vs = String(v);
    if (vs.includes("%") || vs.includes("°")) return vs;
    // Keep tight formatting: 32.2% / 1.23x / 8.6°
    if (u === "%") return `${vs}%`;
    if (u === "deg" || u === "°") return `${vs}°`;
    if (u === "x") return `${vs}x`;
    return `${vs} ${u}`;
  }, [ratioMeta]);

  return (
    <div
      ref={wrapRef}
      className="card"
      style={{
        padding: 0,
        overflow: "hidden",
        position: "relative",
        height,
        background: "#070a0f",
      }}
    >
      <img
        ref={imgRef}
        src={photoUrl}
        alt="result"
        onLoad={onImgLoad}
        draggable={false}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "contain",
          pointerEvents: "none",
        }}
      />

      {base ? (
        <svg
          width="100%"
          height="100%"
          style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
        >
          {guides.lines.map((l, idx) => (
            <line
              key={idx}
              x1={l.x1}
              y1={l.y1}
              x2={l.x2}
              y2={l.y2}
              stroke="rgba(100,149,237,0.95)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray={l.style === "dotted" ? "4 6" : undefined}
            />
          ))}

          {/* Endpoint dots */}
          {guides.points.map((p, i) => (
            <circle
              key={`p-${i}`}
              cx={p.x}
              cy={p.y}
              r={4}
              fill="rgba(100,149,237,0.95)"
              stroke="rgba(0,0,0,0.75)"
              strokeWidth={2}
            />
          ))}

          {/* Measurement label */}
          {displayValue && guides.lines.length ? (() => {
            const primary = guides.lines.find((l) => l.label) || guides.lines[0];
            const l0 = primary;
            const mx = (l0.x1 + l0.x2) / 2;
            const my = (l0.y1 + l0.y2) / 2;
            return (
              <text
                x={mx}
                y={my - 10}
                textAnchor="middle"
                fontSize={18}
                fontWeight={900}
                fill="rgba(229,233,240,0.98)"
                stroke="rgba(0,0,0,0.9)"
                strokeWidth={4}
                paintOrder="stroke"
              >
                {displayValue}
              </text>
            );
          })() : null}
        </svg>
      ) : null}

      <div
        style={{
          position: "absolute",
          left: 12,
          bottom: 12,
          display: "inline-flex",
          gap: 8,
          alignItems: "center",
          padding: "8px 10px",
          borderRadius: 999,
          border: "1px solid var(--border)",
          background: "rgba(0,0,0,0.45)",
          fontSize: 12,
        }}
      >
        <span className="muted">Front view</span>
        {ratioId ? <span style={{ fontWeight: 900 }}>• Hover preview</span> : null}
      </div>
    </div>
  );
}
