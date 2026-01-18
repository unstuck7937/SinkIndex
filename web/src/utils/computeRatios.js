import { FRONT_RATIOS } from "../data/ratios.front.js";
import { TIERS } from "../data/tiers.js";

// =========================
// Geometry helpers (pixels)
// =========================

const deg = (rad) => (rad * 180) / Math.PI;

function getPt(map, id) {
  const p = map[id];
  if (!p || typeof p.x !== "number" || typeof p.y !== "number") return null;
  return p;
}

function dx(a, b) {
  return Math.abs(b.x - a.x);
}

function dy(a, b) {
  return Math.abs(b.y - a.y);
}

function dist(a, b) {
  const _dx = b.x - a.x;
  const _dy = b.y - a.y;
  return Math.sqrt(_dx * _dx + _dy * _dy);
}

function angleFrom(a, b) {
  // angle of vector a->b, positive counterclockwise, in degrees.
  // Note: image coordinates have y increasing downward; invert y for geometry.
  const _dx = b.x - a.x;
  const _dy = -(b.y - a.y);
  return deg(Math.atan2(_dy, _dx));
}

// Tilt of a line vs horizontal, normalized to 0..90 degrees.
// Used for metrics like canthal tilt, eyebrow tilt, etc.
function tiltDeg(a, b) {
  let ang = angleFrom(a, b);
  ang = ((ang % 360) + 360) % 360;
  if (ang > 180) ang -= 360;
  ang = Math.abs(ang);
  if (ang > 90) ang = 180 - ang;
  return ang;
}

function angleAt(a, b, c) {
  // angle ABC (at B) in degrees
  const v1 = { x: a.x - b.x, y: -(a.y - b.y) };
  const v2 = { x: c.x - b.x, y: -(c.y - b.y) };
  const dot = v1.x * v2.x + v1.y * v2.y;
  const n1 = Math.hypot(v1.x, v1.y);
  const n2 = Math.hypot(v2.x, v2.y);
  if (n1 === 0 || n2 === 0) return null;
  const cos = Math.min(1, Math.max(-1, dot / (n1 * n2)));
  return deg(Math.acos(cos));
}

function lineIntersection(A, B, C, D) {
  // Intersection of lines AB and CD in 2D (in pixel coords).
  // Returns {x,y} or null if parallel/unstable.
  const a1 = B.y - A.y;
  const b1 = A.x - B.x;
  const c1 = a1 * A.x + b1 * A.y;

  const a2 = D.y - C.y;
  const b2 = C.x - D.x;
  const c2 = a2 * C.x + b2 * C.y;

  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1e-6) return null;
  return {
    x: (b2 * c1 - b1 * c2) / det,
    y: (a1 * c2 - a2 * c1) / det,
  };
}

// Per project rules: ratios use horizontal/vertical projections (not diagonal distances)
function hDist(a, b) {
  return dx(a, b);
}
function vDist(a, b) {
  return dy(a, b);
}

function mean(a, b) {
  return (a + b) / 2;
}

// =========================
// Tier parsing + scoring
// =========================

const TIER_ORDER = ["T1", "T2", "T3", "T4", "T5", "T6", "T7"];

function normalizeText(s) {
  if (s == null) return "";
  return String(s)
    // normalize various dashes to a simple hyphen
    .replace(/[‐‑‒–—―−─]/g, "-")
    // normalize inequality symbols
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    // normalize verbose inequality phrases from some Excel exports
    .replace(/>\s*or\s*=/gi, ">=")
    .replace(/<\s*or\s*=/gi, "<=")
    // normalize weird percent/degree spacing
    .replace(/\s+/g, " ")
    .trim();
}

function inferMaxTier(tiersText) {
  // If Excel stops at a given tier, cap there.
  // Example: if a ratio defines up to T4 only, clamp anything worse to T4.
  const keys = Object.keys(tiersText || {});
  const present = TIER_ORDER.filter((t) => keys.includes(t) && tiersText?.[t] != null && tiersText?.[t] !== "None");
  return present.length ? present[present.length - 1] : "T7";
}

function clampTier(tier, maxTier) {
  if (!tier) return maxTier || "T7";
  const ti = TIER_ORDER.indexOf(tier);
  const mi = TIER_ORDER.indexOf(maxTier);
  if (ti === -1 || mi === -1) return tier;
  return TIER_ORDER[Math.min(ti, mi)];
}

function fmt(n, unit) {
  if (n == null || Number.isNaN(n)) return "—";
  const fixed = unit === "deg" ? 1 : unit === "%" ? 1 : 2;
  return Number(n).toFixed(fixed);
}

function fmtIdeal(idealRange) {
  if (!idealRange || idealRange.length !== 2) return "—";
  const [a, b] = idealRange;
  const aInf = a === -Infinity;
  const bInf = b === Infinity;
  if (aInf && bInf) return "—";
  if (aInf) return `≤${b}`;
  if (bInf) return `≥${a}`;
  return `${a}–${b}`;
}

function parseIdealRange(t1Text, sex) {
  // Returns [min,max] numeric, or null.
  if (!t1Text) return null;
  const s = normalizeText(t1Text);
  // Try to pick sex-specific chunk if present
  const lower = s.toLowerCase();
  let chunk = s;
  const mMale = s.match(/\(male\)\s*([^/]+)(?:\/|$)/i);
  const mFemale = s.match(/\(female\)\s*([^/]+)(?:\/|$)/i);
  if (sex === "male" && mMale) chunk = mMale[1];
  if (sex === "female" && mFemale) chunk = mFemale[1];
  chunk = normalizeText(chunk);
  // Handle inequalities like ">= 81%" or "> or = 81%" or "<0.66"
  const normalized = chunk
    .replace(/>\s*(?:or\s*)?=\s*/gi, ">=")
    .replace(/<\s*(?:or\s*)?=\s*/gi, "<=")
    .replace(/or\s*=|=\s*or/gi, "=");
  const ineq = normalized.match(/(>=|<=|>|<)\s*([-+]?[0-9]*\.?[0-9]+)/);
  if (ineq) {
    const op = ineq[1];
    const val = Number(ineq[2]);
    if (!Number.isFinite(val)) return null;
    if (op === ">" || op === ">=") return [val, Infinity];
    return [-Infinity, val];
  }
  // Standard range like "45%-47.5%" or "1.9-2.06"
  const range = chunk.match(/([-+]?[0-9]*\.?[0-9]+)\s*(?:%|°)?\s*[-–]\s*([-+]?[0-9]*\.?[0-9]+)/);
  if (range) {
    const a = Number(range[1]);
    const b = Number(range[2]);
    if (Number.isFinite(a) && Number.isFinite(b)) return [Math.min(a, b), Math.max(a, b)];
  }
  return null;
}

function parseDeviationBands(tiersText) {
  // Deviation tiers use "X-Y Deviation" or ">Z Deviation".
  // Return {T2:[min,max], ...} in numeric deviation space.
  const out = {};
  for (const t of TIER_ORDER) {
    const txt = tiersText?.[t];
    if (!txt || txt === "None") continue;
    const s = normalizeText(txt);
    if (!/deviation/i.test(s)) continue;
    const gt = s.match(/>\s*\(?\s*([-+]?[0-9]*\.?[0-9]+)/);
    if (gt) {
      const v = Number(gt[1]);
      if (Number.isFinite(v)) out[t] = [v, Infinity];
      continue;
    }
    const r = s.match(/([-+]?[0-9]*\.?[0-9]+)\s*(?:%|°)?\s*[-–]\s*([-+]?[0-9]*\.?[0-9]+)/);
    if (r) {
      const a = Number(r[1]);
      const b = Number(r[2]);
      if (Number.isFinite(a) && Number.isFinite(b)) out[t] = [Math.min(a, b), Math.max(a, b)];
      continue;
    }
    const single = s.match(/\b([-+]?[0-9]*\.?[0-9]+)\b/);
    if (single) {
      const v = Number(single[1]);
      if (Number.isFinite(v)) out[t] = [v, v];
    }
  }
  return out;
}

function tierFromIdealAndDeviation(value, idealRange, deviationBands, maxTier) {
  if (value == null || Number.isNaN(value)) return clampTier("T7", maxTier);
  if (!idealRange) return clampTier("T7", maxTier);

  // Floating point guard: mapping coordinates -> ratios can produce tiny
  // rounding error (e.g. 1.88 becoming 1.8799999997). Use a small epsilon
  // so boundary values behave as intended by the Excel ranges.
  const EPS = 1e-6;

  const [min, max] = idealRange;
  const inRange = value >= (min - EPS) && value <= (max + EPS);
  if (inRange) return clampTier("T1", maxTier);

  // deviation is distance to nearest boundary
  // deviation is distance to nearest boundary (with epsilon to avoid
  // pushing near-boundary values into the next tier)
  const dev = value < min ? (min - value) : (value - max);

  // Excel "Deviation" tiers are effectively thresholds.
  // Many sheets leave small gaps between ranges (e.g. T2=0.01-0.2, T3=0.3-0.4).
  // We treat each tier's *upper bound* as the cutoff for that tier, and pick
  // the first tier whose upper bound is >= dev. This matches how you expect
  // values like dev=0.29 to land in T3 (not fall through to worst tier).
  const tiers = TIER_ORDER.filter((t) => t !== "T1");
  for (const t of tiers) {
    const band = deviationBands?.[t];
    if (!band) continue;
    const upper = band[1];
    if (upper === Infinity) return clampTier(t, maxTier);
    if (dev <= (upper + EPS)) return clampTier(t, maxTier);
  }

  // If bands are missing/incomplete, clamp to the lowest tier available.
  return clampTier(maxTier || "T7", maxTier);
}

// Facial Thirds use their own deviation scheme (NOT borrowed from other ratios).
// Deviation is measured in percentage-points outside the T1 range.
// Bands (project owner expectation):
//  T2: <= 1.0
//  T3: <= 2.0
//  T4: <= 3.0
//  T5: <= 4.0
//  T6: >  4.0  (and clamp at T6)
function tierForThirds(value, idealRange, maxTier) {
  if (value == null || Number.isNaN(value)) return clampTier("T7", maxTier);
  if (!idealRange) return clampTier("T7", maxTier);
  const [min, max] = idealRange;
  if (value >= min && value <= max) return clampTier("T1", maxTier);
  const dev = value < min ? (min - value) : (value - max);
  if (dev <= 1.0) return clampTier("T2", maxTier);
  if (dev <= 2.0) return clampTier("T3", maxTier);
  if (dev <= 3.0) return clampTier("T4", maxTier);
  if (dev <= 4.0) return clampTier("T5", maxTier);
  return clampTier("T6", maxTier);
}

function tierFromAbsoluteBands(value, absoluteBands, maxTier) {
  if (value == null || Number.isNaN(value)) return clampTier("T7", maxTier);
  if (!absoluteBands || Object.keys(absoluteBands).length === 0) return clampTier(maxTier || "T7", maxTier);

  // First try strict band matching.
  for (const t of TIER_ORDER) {
    const b = absoluteBands?.[t];
    if (!b) continue;
    if (value >= b[0] && value <= b[1]) return clampTier(t, maxTier);
  }

  // Many Excel sheets have small gaps between bands (e.g. 80-76 then 75-70).
  // For monotonic metrics, we treat each tier's lower bound as the cutoff.
  // This prevents values in gaps from falling through to the worst tier.
  const present = TIER_ORDER.filter((t) => absoluteBands[t]);
  if (!present.length) return clampTier(maxTier || "T7", maxTier);

  // Determine whether higher is better by comparing T1 bounds to the next available tier.
  const t1 = absoluteBands.T1;
  const t2 = absoluteBands.T2 || absoluteBands.T3 || absoluteBands.T4 || absoluteBands.T5 || absoluteBands.T6 || absoluteBands.T7;
  const higherIsBetter = !!(t1 && t2 && t1[0] >= t2[0]);

  if (higherIsBetter) {
    for (const t of present) {
      const b = absoluteBands[t];
      const cutoff = b[0];
      if (value >= cutoff) return clampTier(t, maxTier);
    }
    return clampTier(present[present.length - 1], maxTier);
  } else {
    // Lower is better
    for (const t of present) {
      const b = absoluteBands[t];
      const cutoff = b[1];
      if (value <= cutoff) return clampTier(t, maxTier);
    }
    return clampTier(present[present.length - 1], maxTier);
  }
}

function parseAbsoluteBands(tiersText, sex) {
  // Attempts to parse numeric bands per tier when the tier text is explicit ranges
  const out = {};
  for (const t of TIER_ORDER) {
    const txt = tiersText?.[t];
    if (!txt || txt === "None") continue;
    const s = normalizeText(txt);
    // NOTE: some sheets include the word "Deviation" even when the tier is an absolute cutoff
    // (e.g. "<56% Deviation"). We still want to parse the numeric cutoff.
    // If tier contains sex tags, select correct chunk
    let chunk = s;
    const mMale = s.match(/\(male\)\s*([^/]+)(?:\/|$)/i);
    const mFemale = s.match(/\(female\)\s*([^/]+)(?:\/|$)/i);
    if (sex === "male" && mMale) chunk = mMale[1];
    if (sex === "female" && mFemale) chunk = mFemale[1];
    chunk = normalizeText(chunk);
    const ineq = chunk.match(/(>=|<=|>|<)\s*([-+]?[0-9]*\.?[0-9]+)/);
    if (ineq) {
      const op = ineq[1];
      const val = Number(ineq[2]);
      if (!Number.isFinite(val)) continue;
      if (op === ">" || op === ">=") out[t] = [val, Infinity];
      else out[t] = [-Infinity, val];
      continue;
    }
    const range = chunk.match(/([-+]?[0-9]*\.?[0-9]+)\s*(?:%|°)?\s*[-–]\s*([-+]?[0-9]*\.?[0-9]+)/);
    if (range) {
      const a = Number(range[1]);
      const b = Number(range[2]);
      if (Number.isFinite(a) && Number.isFinite(b)) out[t] = [Math.min(a, b), Math.max(a, b)];
    }
  }
  return out;
}

const TIER_SCORE = {
  T1: 1.0,
  T2: 0.9,
  T3: 0.8,
  T4: 0.65,
  T5: 0.5,
  T6: 0.35,
  T7: 0.2,
};

function tierMultiplier(ratio, tier) {
  // Optional per-ratio override (used for Facial Thirds points ladder)
  const m = ratio?.scoreMultByTier?.[tier];
  if (typeof m === "number") return m;
  return TIER_SCORE[tier] ?? TIER_SCORE.T7;
}

function harmonyFromRatios(ratios) {
  // Excel-based scoring: each ratio earns (or loses) points by tier.
  // Points are never shown in the UI; only the final percentage is shown.
  const max = ratios.reduce((s, r) => s + (r.maxPoints || 0), 0);
  if (max <= 0) return 0;

  const earned = ratios.reduce((s, r) => {
    const pts = pointsForTier(r, r.tier);
    return s + pts;
  }, 0);

  // Clamp: don't show negative harmony.
  const clamped = Math.max(0, earned);
  return (clamped / max) * 100;
}

// Points table (from your Excel screenshot). Blank tiers mean "no tier that low" and are clamped.
const POINTS_BY_RATIO_ID = {
  eye_seperation_ratio: { T1: 35, T2: 17.5, T3: 8.75, T4: 4.38, T5: -4.38, T6: -8.75, T7: -17.5 },

  // Facial thirds were a single 30pt metric in Excel; in-app we split into three metrics.
  facial_third_upper:  { T1: 10, T2: 5, T3: 2.5, T4: 1.25, T5: -5, T6: -10 },
  facial_third_middle: { T1: 10, T2: 5, T3: 2.5, T4: 1.25, T5: -5, T6: -10 },
  facial_third_lower:  { T1: 10, T2: 5, T3: 2.5, T4: 1.25, T5: -5, T6: -10 },

  canthal_tilt: { T1: 30, T2: 15, T3: 7.5, T4: 3.75, T5: -15, T6: -30 },
  facial_width_to_height_ratio_fwhr: { T1: 25, T2: 12.5, T3: 6.25, T4: 3.13, T5: -6.25, T6: -12.5, T7: -25 },
  jaw_frontal_angle: { T1: 25, T2: 12.5, T3: 6.25, T4: 3.13, T5: -6.25, T6: -12.5, T7: -25 },
  cheekbones_high_setedness: { T1: 25, T2: 12.5, T3: 6.25, T4: 3.13, T5: -3.13, T6: -12.5, T7: -25 },

  total_facial_height_to_width: { T1: 15, T2: 7.5, T3: 3.75, T4: 0, T5: -3.75, T6: -7.5 },
  bigonial_width: { T1: 15, T2: 7.5, T3: 3.75, T4: 1.88, T5: -3.75, T6: -7.5, T7: -15 },
  jaw_width: { T1: 15, T2: 7.5, T3: 3.75, T4: 1.88, T5: -3.75, T6: -7.5, T7: -15 },
  chin_to_philtrum: { T1: 12.5, T2: 6.25, T3: 3.13, T4: 1.56, T5: -6.25, T6: -12.5 },

  neck_width: { T1: 10, T2: 5, T3: 2.5, T4: 1, T5: -5, T6: -10, T7: -30 },
  brow_length_to_face_width_ratio: { T1: 10, T2: 5, T3: 2.5, T4: 1.25, T5: -5, T6: -10 },
  mouth_to_nose_width_ratio: { T1: 10, T2: 5, T3: 2.5, T4: 1.25, T5: -5, T6: -10 },
  interpupillary_mouth_width_ratio: { T1: 10, T2: 5, T3: 2.5, T4: 1.25, T5: -5, T6: -10 },
  nose_width_to_height: { T1: 10, T2: 5, T3: 2.5, T4: 1.25, T5: 0, T6: -5, T7: -10 },
  midface_ratio: { T1: 10, T2: 5, T3: 2.5, T4: 1.25, T5: 0, T6: -5, T7: -10 },
  nose_width_to_icd: { T1: 10, T2: 5, T3: 2.5, T4: 1.25, T5: 0, T6: -5, T7: -10 },
  eyebrow_setedness: { T1: 10, T2: 5, T3: 2.5, T4: 0, T5: -5, T6: -10 },
  eye_spacing_one_eye_test: { T1: 10, T2: 5, T3: 2.5, T4: 0, T5: -5, T6: -10 },
  inner_canthal_distance: { T1: 10, T2: 5, T3: 2.5, T4: 0, T5: -5, T6: -10 },
  eye_aspect_ratio: { T1: 10, T2: 5, T3: 2.5, T4: 1.25, T5: 0, T6: -5, T7: -10 },

  lower_lip_to_upper_lip_ratio: { T1: 7.5, T2: 3.75, T3: 1.88, T4: 0.94, T5: -3.75, T6: -7.5 },
  eye_mouth_eye: { T1: 7, T2: 3.5, T3: 1.75, T4: 0.88, T5: -7, T6: -10 },
  deviation_of_iaa_and_jfa: { T1: 7, T2: 3.5, T3: 1.75, T4: 0.88, T5: -7, T6: -10 },

  eyebrow_tilt: { T1: 6, T2: 3, T3: 1.5, T4: -3, T5: -6, T6: -12 },
  bitemperal_width: { T1: 5, T2: 2.5, T3: 1.25, T4: -2.5, T5: -5, T6: -10 },
  lower_third_proportion: { T1: 5, T2: 2.5, T3: 1.25, T4: -2.5, T5: -5, T6: -10 },
  ipsilateral_alar_angle: { T1: 2.5, T2: 1.25, T3: 0.63, T4: 0 },
  nose_to_bizygo_ratio: { T1: 2.5, T2: 1.25, T3: 0.63, T4: 0 },
};

function pointsForTier(ratio, tier) {
  const table = POINTS_BY_RATIO_ID[ratio.id];
  if (!table) return 0;

  // Clamp to max tier defined in the table (Excel rule: cap at lowest tier shown)
  const order = ["T1","T2","T3","T4","T5","T6","T7"];
  const available = order.filter((t) => table[t] !== undefined && table[t] !== null);
  const maxTier = available.length ? available[available.length - 1] : "T7";
  const tIdx = order.indexOf(tier);
  const mIdx = order.indexOf(maxTier);
  const useTier = (tIdx > mIdx) ? maxTier : tier;

  // If the tier doesn't exist due to a gap, walk upward until we find the nearest defined tier.
  // This prevents "fall-through to worst" when Excel uses discontinuous bands.
  let idx = order.indexOf(useTier);
  while (idx >= 0) {
    const t = order[idx];
    if (table[t] !== undefined && table[t] !== null) return table[t];
    idx -= 1;
  }
  return 0;
}

function tierFromHarmony(score) {
  if (score >= 90) return "T1";
  if (score >= 80) return "T2";
  if (score >= 70) return "T3";
  if (score >= 60) return "T4";
  if (score >= 50) return "T5";
  if (score >= 40) return "T6";
  return "T7";
}

// =========================
// Ratio computations (front)
// =========================

function buildMap(landmarksArr) {
  const map = {};
  for (const p of landmarksArr || []) map[p.id] = p;

  // Aliases to keep ratio code stable while landmark IDs evolve.
  // New IDs (from the 50-point list) are aliased to older internal IDs used by ratio formulas.
  const alias = (oldId, newId) => {
    if (!map[oldId] && map[newId]) map[oldId] = map[newId];
  };

  // Cheekbones
  alias("zygon_left", "left_zygion");
  alias("zygon_right", "right_zygion");
  alias("zygon_left", "left_cheekbone");
  alias("zygon_right", "right_cheekbone");
  alias("zygon_left", "left_zygion");
  alias("zygon_right", "right_zygion");

  // Temples
  alias("temple_left", "left_temporal");
  alias("temple_right", "right_temporal");

  // Canthi
  alias("left_medial_canthus", "left_canthus_medial");
  alias("left_lateral_canthus", "left_canthus_lateral");
  alias("right_medial_canthus", "right_canthus_medial");
  alias("right_lateral_canthus", "right_canthus_lateral");

  // Eyelids
  alias("left_upper_lid", "left_upper_eyelid");
  alias("left_lower_lid", "left_lower_eyelid");
  alias("right_upper_lid", "right_upper_eyelid");
  alias("right_lower_lid", "right_lower_eyelid");

  // Brows
  // Prefer explicit brow head points if present (your definition: brow head -> brow tail)
  alias("brow_inner_left", "left_brow_head");
  alias("brow_inner_right", "right_brow_head");
  // Fallbacks
  alias("brow_inner_left", "left_brow_inner_corner");
  alias("brow_tail_left", "left_brow_tail");
  alias("brow_inner_right", "right_brow_inner_corner");
  alias("brow_tail_right", "right_brow_tail");

  // Brow midpoint (between eyebrows)
  alias("brow_mid", "brow_midpoint");
  alias("brow_midpoint", "brow_midpoint");

  // Mouth
  alias("mouth_left", "left_cheilion");
  alias("mouth_right", "right_cheilion");

  // Nose (alar)
  alias("alar_left", "left_ala_nasi");
  alias("alar_right", "right_ala_nasi");

  // Nose bridge
  alias("nose_bridge_left", "left_dorsum_nasi");
  alias("nose_bridge_right", "right_dorsum_nasi");

  // Neck
  alias("neck_left", "left_cervicale_lateralis");
  alias("neck_right", "right_cervicale_lateralis");

  // Chin / lips
  alias("lower_lip_center", "labiale_inferius");

  // Jaw angles (fallback)
  alias("gonion_left", "left_gonion_inferior");
  alias("gonion_right", "right_gonion_inferior");

  // Jaw width points (slightly above gonions)
  alias("jaw_width_left", "left_jaw_width");
  alias("jaw_width_right", "right_jaw_width");

  // Jaw width points (slightly above gonions)
  alias("jaw_width_left", "left_jaw_width");
  alias("jaw_width_right", "right_jaw_width");

  // Nasal base center: fallback to nasal_base if present
  alias("nasal_base_center", "nasal_base");

  return map;
}

function requirePts(map, ids) {
  const pts = {};
  for (const id of ids) {
    const p = getPt(map, id);
    if (!p) return null;
    pts[id] = p;
  }
  return pts;
}

function computeFrontValue(id, map) {
  switch (id) {
    case "eye_seperation_ratio": {
      // Interpupillary distance / bizygomatic width * 100
      const pts = requirePts(map, ["left_pupil", "right_pupil", "zygon_left", "zygon_right"]);
      if (!pts) return null;
      const ipd = hDist(pts.left_pupil, pts.right_pupil);
      const bizygo = hDist(pts.zygon_left, pts.zygon_right);
      return (ipd / bizygo) * 100;
    }
    case "facial_third_upper": {
      // Upper third as % of total face height (trichion->menton)
      // Upper = trichion -> brow_midpoint
      const pts = requirePts(map, ["trichion", "brow_midpoint", "menton"]);
      if (!pts) return null;
      const total = vDist(pts.trichion, pts.menton);
      if (total === 0) return null;
      return (vDist(pts.trichion, pts.brow_midpoint) / total) * 100;
    }
    case "facial_third_middle": {
      // Middle third as % of total face height (trichion->menton)
      // Middle = brow_midpoint -> subnasale
      const pts = requirePts(map, ["trichion", "brow_midpoint", "subnasale", "menton"]);
      if (!pts) return null;
      const total = vDist(pts.trichion, pts.menton);
      if (total === 0) return null;
      return (vDist(pts.brow_midpoint, pts.subnasale) / total) * 100;
    }
    case "facial_third_lower": {
      // Lower third as % of total face height (trichion->menton)
      // Lower = subnasale -> menton
      const pts = requirePts(map, ["trichion", "subnasale", "menton"]);
      if (!pts) return null;
      const total = vDist(pts.trichion, pts.menton);
      if (total === 0) return null;
      return (vDist(pts.subnasale, pts.menton) / total) * 100;
    }
    case "canthal_tilt": {
      // Average canthal tilt of both eyes (deg)
      const pts = requirePts(map, [
        "left_medial_canthus",
        "left_lateral_canthus",
        "right_medial_canthus",
        "right_lateral_canthus",
      ]);
      if (!pts) return null;
      const left = tiltDeg(pts.left_medial_canthus, pts.left_lateral_canthus);
      const right = tiltDeg(pts.right_medial_canthus, pts.right_lateral_canthus);
      return mean(left, right);
    }
    case "facial_width_to_height_ratio_fwhr": {
      // FWHR (FaceIQLabs-style): bizygomatic width / (brow midpoint -> upper lip)
      // Width = left/right zygion (horizontal projection)
      // Height = brow midpoint (between eyebrows) down to labiale superius (Cupid's bow)
      const pts = requirePts(map, ["zygon_left", "zygon_right", "brow_mid", "labiale_superius"]);
      if (!pts) return null;
      const w = hDist(pts.zygon_left, pts.zygon_right);
      const h = vDist(pts.brow_mid, pts.labiale_superius);
      if (h === 0) return null;
      return w / h;
    }
    case "jaw_frontal_angle": {
      // JFA (your definition): two rays start at Gonion Inferior and go through
      // the side-chin points (Mentum Lateralis). Extend both rays until they meet;
      // the angle is measured at that intersection.
      const pts = requirePts(map, [
        "left_gonion_inferior",
        "right_gonion_inferior",
        "left_mentum_lateralis",
        "right_mentum_lateralis",
      ]);
      if (!pts) return null;

      // Line 1: left_gonion_inferior -> left_mentum_lateralis
      // Line 2: right_gonion_inferior -> right_mentum_lateralis
      const A = pts.left_gonion_inferior;
      const B = pts.left_mentum_lateralis;
      const C = pts.right_gonion_inferior;
      const D = pts.right_mentum_lateralis;

      const vtx = lineIntersection(A, B, C, D);
      if (!vtx) {
        // Fallback: measure at menton if intersection is numerically unstable.
        const m = map.menton;
        if (!m) return null;
        map.jfa_vertex = m;
        return angleAt(A, m, C);
      }
      map.jfa_vertex = vtx;
      return angleAt(A, vtx, C);
    }
    case "cheekbones_high_setedness": {
      // Per your ImageMeter definition:
      // 1) Vertical distance from Cupid's Bow to the pupil line level.
      // 2) Vertical distance from Cupid's Bow to the bizygomatic line level.
      // Cheekbone High Setedness (%) = (2 / 1) * 100.
      // Higher cheekbones => bizygomatic line sits closer to the pupil line => higher %.
      const pts = requirePts(map, ["labiale_superius", "left_pupil", "right_pupil", "zygon_left", "zygon_right"]);
      if (!pts) return null;
      const cupidY = pts.labiale_superius.y;
      const pupilY = mean(pts.left_pupil.y, pts.right_pupil.y);
      const bizygoY = mean(pts.zygon_left.y, pts.zygon_right.y);
      const vToPupil = Math.abs(pupilY - cupidY);
      const vToBizygo = Math.abs(bizygoY - cupidY);
      if (vToPupil === 0) return null;
      return (vToBizygo / vToPupil) * 100;
    }
    case "total_facial_height_to_width": {
      // Total face height / bizygomatic width
      const pts = requirePts(map, ["trichion", "menton", "zygon_left", "zygon_right"]);
      if (!pts) return null;
      const h = vDist(pts.trichion, pts.menton);
      const w = hDist(pts.zygon_left, pts.zygon_right);
      if (w === 0) return null;
      return h / w;
    }
    case "bigonial_width": {
      // Bigonial width as % of bizygomatic width.
      // IMPORTANT (per your definition):
      // - Bizygomatic width = left/right zygion (horizontal projection)
      // - Bigonial width = left/right gonion *superior* (horizontal projection)
      // - % = (bigonial / bizygo) * 100
      const pts = requirePts(map, [
        "left_gonion_superior",
        "right_gonion_superior",
        "zygon_left",
        "zygon_right",
      ]);
      if (!pts) return null;
      const bigonial = hDist(pts.left_gonion_superior, pts.right_gonion_superior);
      const bizygo = hDist(pts.zygon_left, pts.zygon_right);
      if (bizygo === 0) return null;
      return (bigonial / bizygo) * 100;
    }
    case "jaw_width": {
      // Jaw width (FaceIQLabs-style): jaw width line (slightly above gonions) as % of bizygomatic width.
      // i.e., (jawWidth / bizygo) * 100
      const pts = requirePts(map, ["jaw_width_left", "jaw_width_right", "zygon_left", "zygon_right"]);
      if (!pts) return null;
      const jaw = hDist(pts.jaw_width_left, pts.jaw_width_right);
      const bizygo = hDist(pts.zygon_left, pts.zygon_right);
      if (bizygo === 0) return null;
      return (jaw / bizygo) * 100;
    }
    case "chin_to_philtrum": {
      // Chin length / philtrum length
      // Philtrum is cupid's bow -> nasal base. Chin is lower lip center -> menton.
      const pts = requirePts(map, ["labiale_superius", "nasal_base_center", "labiale_inferius", "menton"]);
      if (!pts) return null;
      const phil = vDist(pts.labiale_superius, pts.nasal_base_center);
      const chin = vDist(pts.labiale_inferius, pts.menton);
      if (phil === 0) return null;
      return chin / phil;
    }
    case "neck_width": {
      // Neck width as % of bigonial width.
      // IMPORTANT (per your definition):
      // - Bigonial width = gonion superior L/R (horizontal projection)
      // - Neck width = cervical lateralis L/R (horizontal projection)
      // - % = (neck / bigonial) * 100
      const pts = requirePts(map, [
        "left_cervicale_lateralis",
        "right_cervicale_lateralis",
        "left_gonion_superior",
        "right_gonion_superior",
      ]);
      if (!pts) return null;
      const neck = hDist(pts.left_cervicale_lateralis, pts.right_cervicale_lateralis);
      const bigonial = hDist(pts.left_gonion_superior, pts.right_gonion_superior);
      if (bigonial === 0) return null;
      return (neck / bigonial) * 100;
    }
    case "brow_lenght_to_face_width_ratio": {
      // Combined brow length (L+R) / bizygomatic width
      const pts = requirePts(map, [
        "brow_inner_left",
        "brow_tail_left",
        "brow_inner_right",
        "brow_tail_right",
        "zygon_left",
        "zygon_right",
      ]);
      if (!pts) return null;
      const bl = hDist(pts.brow_inner_left, pts.brow_tail_left);
      const br = hDist(pts.brow_inner_right, pts.brow_tail_right);
      const b = bl + br;
      const fw = hDist(pts.zygon_left, pts.zygon_right);
      if (fw === 0) return null;
      return b / fw;
    }
    case "mouth_to_nose_width": {
      const pts = requirePts(map, ["mouth_left", "mouth_right", "alar_left", "alar_right"]);
      if (!pts) return null;
      const mouth = hDist(pts.mouth_left, pts.mouth_right);
      const nose = hDist(pts.alar_left, pts.alar_right);
      if (nose === 0) return null;
      return mouth / nose;
    }
    case "interpupillary_mouth_width_ratio": {
      const pts = requirePts(map, ["left_pupil", "right_pupil", "mouth_left", "mouth_right"]);
      if (!pts) return null;
      const ipd = hDist(pts.left_pupil, pts.right_pupil);
      const mouth = hDist(pts.mouth_left, pts.mouth_right);
      // As per your definition: Mouth width to Interpupillary distance (not the reverse).
      if (ipd === 0) return null;
      return mouth / ipd;
    }
    case "nose_bridge_to_nose_width": {
      const pts = requirePts(map, ["nose_bridge_left", "nose_bridge_right", "alar_left", "alar_right"]);
      if (!pts) return null;
      const bridge = hDist(pts.nose_bridge_left, pts.nose_bridge_right);
      const nose = hDist(pts.alar_left, pts.alar_right);
      // As defined in your Excel: Nose Bridge to Nose Width is (nose width / bridge width)
      // so ideal values land around ~2.0.
      if (bridge === 0) return null;
      return nose / bridge;
    }
    case "nose_width_to_height": {
      const pts = requirePts(map, ["alar_left", "alar_right", "nasion", "nasal_base_center"]);
      if (!pts) return null;
      const w = hDist(pts.alar_left, pts.alar_right);
      const h = vDist(pts.nasion, pts.nasal_base_center);
      if (h === 0) return null;
      return w / h;
    }
    case "midface_ratio": {
      // Midface Ratio: interpupillary distance / (Cupid's bow -> IPD line).
      // IPD line is the horizontal line at the average pupil height.
      const pts = requirePts(map, ["left_pupil", "right_pupil", "labiale_superius"]);
      if (!pts) return null;
      const ipd = hDist(pts.left_pupil, pts.right_pupil);
      const yPupil = (pts.left_pupil.y + pts.right_pupil.y) / 2;
      const midH = Math.abs(yPupil - pts.labiale_superius.y);
      if (midH === 0) return null;
      return ipd / midH;
    }
    case "nose_width_to_icd": {
      // As per your definition: ICD / nose width (not the other way around).
      const pts = requirePts(map, ["alar_left", "alar_right", "left_medial_canthus", "right_medial_canthus"]);
      if (!pts) return null;
      const nose = hDist(pts.alar_left, pts.alar_right);
      const icd = hDist(pts.left_medial_canthus, pts.right_medial_canthus);
      if (nose === 0) return null;
      return icd / nose;
    }
    case "eyebrow_setedness": {
      // Eyebrow Setedness (FaceIQLabs/ImageMeter style):
      // eye height / (pupil -> lowest brow point (inner corner)).
      // This yields values like ~0.40–0.70 (male ideal is "<0.66").
      const pts = requirePts(map, [
        "left_pupil",
        "right_pupil",
        "brow_inner_left",
        "brow_inner_right",
        "left_upper_lid",
        "left_lower_lid",
        "right_upper_lid",
        "right_lower_lid",
      ]);
      if (!pts) return null;
      const eyeHLeft = vDist(pts.left_upper_lid, pts.left_lower_lid);
      const eyeHRight = vDist(pts.right_upper_lid, pts.right_lower_lid);
      const dL = vDist(pts.left_pupil, pts.brow_inner_left);
      const dR = vDist(pts.right_pupil, pts.brow_inner_right);
      if (eyeHLeft === 0 || eyeHRight === 0 || dL === 0 || dR === 0) return null;

      const rL = eyeHLeft / dL;
      const rR = eyeHRight / dR;

      // Better-side rule: choose the side closer to the ideal cutoff region.
      // (We anchor to ~0.60 as a practical center under the male cutoff of 0.66.)
      return Math.abs(rL - 0.6) <= Math.abs(rR - 0.6) ? rL : rR;
    }
    case "eye_spacing_one_eye_test": {
      // One-eye test spacing = Inner canthal distance / ONE eye width.
      // Your definition: eye width is measured from Medial Canthus to Eyelid Hood End (Sulcus lateralis), not to the lateral canthus.
      // Asymmetry rule: use the better side (closer to ideal ~1.0).
      const pts = requirePts(map, [
        "left_medial_canthus",
        "right_medial_canthus",
        "left_sulcus_lateralis",
        "right_sulcus_lateralis",
      ]);
      if (!pts) return null;
      const icd = hDist(pts.left_medial_canthus, pts.right_medial_canthus);
      const ewL = hDist(pts.left_medial_canthus, pts.left_sulcus_lateralis);
      const ewR = hDist(pts.right_medial_canthus, pts.right_sulcus_lateralis);
      if (ewL === 0 || ewR === 0) return null;

      const rL = icd / ewL;
      const rR = icd / ewR;
      return Math.abs(rL - 1) <= Math.abs(rR - 1) ? rL : rR;
    }
    case "inner_canthal_distance": {
      // ICD / bizygomatic width * 100
      const pts = requirePts(map, ["left_medial_canthus", "right_medial_canthus", "zygon_left", "zygon_right"]);
      if (!pts) return null;
      const icd = hDist(pts.left_medial_canthus, pts.right_medial_canthus);
      const fw = hDist(pts.zygon_left, pts.zygon_right);
      if (fw === 0) return null;
      return (icd / fw) * 100;
    }
    case "eye_aspect_ratio": {
      // Eye Aspect Ratio (per your system): eye width / eye height.
      // (Your tiers are ~2.8–3.6 which matches width/height, not height/width.)
      // Better-side rule: use the better side if asymmetric.
      const pts = requirePts(map, [
        "left_medial_canthus",
        "left_lateral_canthus",
        "right_medial_canthus",
        "right_lateral_canthus",
        "left_upper_lid",
        "left_lower_lid",
        "right_upper_lid",
        "right_lower_lid",
      ]);
      if (!pts) return null;
      const ewL = hDist(pts.left_medial_canthus, pts.left_lateral_canthus);
      const ewR = hDist(pts.right_medial_canthus, pts.right_lateral_canthus);
      const ehL = vDist(pts.left_upper_lid, pts.left_lower_lid);
      const ehR = vDist(pts.right_upper_lid, pts.right_lower_lid);
      if (ehL === 0 || ehR === 0) return null;
      const rL = ewL / ehL;
      const rR = ewR / ehR;
      return Math.max(rL, rR);
    }
    case "lower_lip_to_upper_lip_ratio": {
      // Lower vermilion height / upper vermilion height
      // Upper: cupid's bow (labiale_superius) -> mouth middle (stomion)
      // Lower: mouth middle (stomion) -> lower lip center (labiale_inferius)
      const pts = requirePts(map, ["labiale_superius", "mouth_middle", "labiale_inferius"]);
      if (!pts) return null;
      const upper = vDist(pts.labiale_superius, pts.mouth_middle);
      const lower = vDist(pts.mouth_middle, pts.labiale_inferius);
      if (upper === 0) return null;
      return lower / upper;
    }
    case "eye_mouth_eye_eme": {
      // EME is an ANGLE metric in degrees: angle at mouth middle between the pupils.
      const pts = requirePts(map, ["left_pupil", "right_pupil", "mouth_middle"]);
      if (!pts) return null;
      return angleAt(pts.left_pupil, pts.mouth_middle, pts.right_pupil);
    }
    case "eye_mouth_eye": {
      // Alias if id differs in data
      return computeFrontValue("eye_mouth_eye_eme", map);
    }
    case "deviation_of_iaa_to_jfa": {
      // Abs difference between ipsilateral alar angle and jaw frontal angle
      const jfa = computeFrontValue("jaw_frontal_angle", map);
      const iaa = computeFrontValue("ipsilateral_alar_angle", map);
      if (jfa == null || iaa == null) return null;
      return Math.abs(iaa - jfa);
    }
    case "eyebrow_tilt": {
      // Average angle of brow inner->tail (deg)
      const pts = requirePts(map, ["brow_inner_left", "brow_tail_left", "brow_inner_right", "brow_tail_right"]);
      if (!pts) return null;
      const left = tiltDeg(pts.brow_inner_left, pts.brow_tail_left);
      const right = tiltDeg(pts.brow_inner_right, pts.brow_tail_right);
      return mean(left, right);
    }
    case "bitemperal_width": {
      // Bitemperal width / bizygomatic width * 100
      // IMPORTANT: use the explicit temporal + zygion landmarks (do not rely on aliases)
      const pts = requirePts(map, ["left_temporal", "right_temporal", "left_zygion", "right_zygion"]);
      if (!pts) return null;
      const t = hDist(pts.left_temporal, pts.right_temporal);
      const z = hDist(pts.left_zygion, pts.right_zygion);
      if (z === 0) return null;
      return (t / z) * 100;
    }
    case "lower_third_proportion": {
      // Lower third proportion (per your ImageMeter definition):
      // Line1: nasal base -> menton
      // Line2: nasal base -> mouth middle
      // Output: (Line2 / Line1) * 100
      const pts = requirePts(map, ["nasal_base_center", "menton", "mouth_middle"]);
      if (!pts) return null;
      const line1 = vDist(pts.nasal_base_center, pts.menton);
      const line2 = vDist(pts.nasal_base_center, pts.mouth_middle);
      if (line1 === 0) return null;
      return (line2 / line1) * 100;
    }
    case "ipsilateral_alar_angle": {
      // Per your definition: angle at subnasale between lines to the eyelid hood ends (sulcus lateralis).
      const pts = requirePts(map, ["left_sulcus_lateralis", "subnasale", "right_sulcus_lateralis"]);
      if (!pts) return null;
      return angleAt(pts.left_sulcus_lateralis, pts.subnasale, pts.right_sulcus_lateralis);
    }
    case "nose_to_bizygo_ratio": {
      // Per your definition: Nose width to Bizygomatic width.
      // (nose / bizygo)
      const pts = requirePts(map, ["alar_left", "alar_right", "zygon_left", "zygon_right"]);
      if (!pts) return null;
      const nose = hDist(pts.alar_left, pts.alar_right);
      const bizygo = hDist(pts.zygon_left, pts.zygon_right);
      if (bizygo === 0) return null;
      return nose / bizygo;
    }
    default:
      return null;
  }
}

// =========================
// Public API
// =========================

export function computeFrontRatios({ sex, landmarks }) {
  const map = buildMap(landmarks);

  const ratios = FRONT_RATIOS.map((def) => {
    const raw = computeFrontValue(def.id, map);

    // Enforce Excel rule: if tiers stop at a certain level, clamp there.
    const maxTier = def.maxTier || inferMaxTier(def.tiersText);

    const t1Text = def.tiersText?.T1;
    // Prefer ideal range from Tier-1 text; if that fails (some metrics use absolute tier bands),
    // fall back to the numeric band parsed for T1.
    const absBandsForIdeal = parseAbsoluteBands(def.tiersText, sex);
    const idealRange = (parseIdealRange(t1Text, sex) || absBandsForIdeal?.T1 || null);

    let tier = "T7";

    // Facial Thirds: use the custom deviation logic (not generic deviation text parsing).
    if (def.tierMode === "thirds") {
      tier = tierForThirds(raw, idealRange, maxTier);
    } else {
      // Decide if this metric is deviation-based or absolute-based by inspecting tier strings
      // Some absolute-band metrics have the word "Deviation" only in the last tier (e.g. "<56% Deviation").
      // Treat a metric as deviation-based only if deviation appears in multiple tiers (or in T2 explicitly).
      const devCount = Object.values(def.tiersText || {}).filter((v) => v && /deviation/i.test(String(v))).length;
      const hasDeviation = devCount >= 2 || /deviation/i.test(String(def.tiersText?.T2 || ""));
      if (hasDeviation) {
        const devBands = parseDeviationBands(def.tiersText);
        tier = tierFromIdealAndDeviation(raw, idealRange, devBands, maxTier);
      } else {
        const absBands = parseAbsoluteBands(def.tiersText, sex);
        tier = tierFromAbsoluteBands(raw, absBands, maxTier);
      }
    }

    const valueText = raw == null ? "—" : fmt(raw, def.unit);

    return {
      id: def.id,
      name: def.name,
      unit: def.unit === "deg" ? "°" : (def.unit || ""),
      // Excel points (T1 max) are used for scoring; raw points are never shown in UI.
      maxPoints: (POINTS_BY_RATIO_ID[def.id]?.T1 ?? 0),
      value: valueText,
      valueNumber: raw,
      tier,
      idealText: fmtIdeal(idealRange),
      tierMeta: TIERS[tier] || null,
      tiersText: def.tiersText,
      maxTier,
    };
  });

  const harmonyScore = harmonyFromRatios(ratios);
  const harmonyTier = tierFromHarmony(harmonyScore);
  const rarity = rarityFromHarmony(harmonyScore);

  return { harmonyScore, harmonyTier, rarity, ratios };
}

function rarityFromHarmony(harmonyScore) {
  // With no population dataset, we avoid fake precision.
  // This mapping is a coarse *band* intended for alpha testers.
  const s = Math.max(0, Math.min(100, Number(harmonyScore) || 0));
  if (s >= 92) return "~Top 1%";
  if (s >= 88) return "~Top 5%";
  if (s >= 84) return "~Top 10%";
  if (s >= 78) return "~Top 20%";
  if (s >= 72) return "~Top 30%";
  if (s >= 66) return "~Top 40%";
  if (s >= 60) return "~Top 50%";
  if (s >= 52) return "~Bottom 50%";
  if (s >= 44) return "~Bottom 40%";
  if (s >= 36) return "~Bottom 30%";
  if (s >= 28) return "~Bottom 20%";
  if (s >= 20) return "~Bottom 10%";
  return "~Bottom 5%";
}
