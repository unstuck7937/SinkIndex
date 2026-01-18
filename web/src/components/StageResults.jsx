import React, { useMemo, useState } from "react";
import RatioRow from "./RatioRow.jsx";
import TierBadge from "./TierBadge.jsx";
import ResultsPhoto from "./ResultsPhoto.jsx";

export default function StageResults({ results, photoUrl, placed, onRemap, onNew }) {
  const [selectedId, setSelectedId] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const hovered = useMemo(() => {
    if (!results?.ratios || !hoveredId) return null;
    return results.ratios.find((r) => r.id === hoveredId) || null;
  }, [results, hoveredId]);

  const sortedRatios = useMemo(() => {
    if (!results?.ratios) return [];
    const tierRank = { T1: 1, T2: 2, T3: 3, T4: 4, T5: 5, T6: 6, T7: 7 };
    return [...results.ratios].sort((a, b) => {
      const ta = tierRank[a.tier] ?? 99;
      const tb = tierRank[b.tier] ?? 99;
      if (ta !== tb) return tb - ta; // worst -> best
      const da = a.deviationAbs ?? 0;
      const db = b.deviationAbs ?? 0;
      return db - da;
    });
  }, [results]);

  const selected = useMemo(() => {
    if (!results || !selectedId) return null;
    return results.ratios.find((r) => r.id === selectedId) || null;
  }, [results, selectedId]);

  if (!results) {
    return (
      <div className="card">
        <div className="muted">No results yet.</div>
      </div>
    );
  }

  return (
    <div className="resultsGrid">
      <aside className="photoSticky" style={{ display: "grid", gap: 14 }}>
        <div className="card" style={{ padding: 18 }}>
          <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <div style={{ fontSize: 13, letterSpacing: 0.2, fontWeight: 800, color: "var(--muted)" }}>
                Harmony
              </div>
              <div style={{ fontSize: 46, fontWeight: 950, marginTop: 6, lineHeight: 1 }}>
                {Math.round(results.harmonyScore)}%
              </div>
              <div className="muted" style={{ marginTop: 8 }}>
                Approx rarity: <span style={{ color: "var(--text)", fontWeight: 800 }}>{results.rarity}</span>
              </div>
            </div>

            <div style={{ display: "grid", justifyItems: "end", gap: 8 }}>
              <TierBadge tier={results.harmonyTier} />
              <div className="row" style={{ gap: 10 }}>
                <button className="ghost" onClick={onRemap}>Remap</button>
                <button className="primary" onClick={onNew}>New photo</button>
              </div>
            </div>
          </div>
        </div>

        <ResultsPhoto
          photoUrl={photoUrl}
          placed={placed}
          ratioId={hoveredId || selectedId}
          ratioMeta={hovered || selected}
          height={640}
        />
      </aside>

      <div className="card" style={{ padding: 18, position: "relative" }}>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 900 }}>Front View Ratios</div>
            <div className="muted" style={{ marginTop: 6 }}>
              Hover a ratio to preview how it was measured. Click for details.
            </div>
          </div>
          <div className="badge">{results.ratios.length} ratios</div>
        </div>

        <hr className="sep" />

        <div style={{ display: "grid", gap: 10 }}>
          {sortedRatios.map((r) => (
            <RatioRow
              key={r.id}
              ratio={r}
              onClick={() => setSelectedId(r.id)}
              onHover={(id) => setHoveredId(id)}
              onLeave={() => setHoveredId(null)}
            />
          ))}
        </div>
      </div>

      {selected ? (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.55)",
            display: "flex",
            justifyContent: "flex-end",
            zIndex: 50,
          }}
          onClick={() => setSelectedId(null)}
        >
          <div
            className="card"
            style={{
              width: "min(560px, 94vw)",
              height: "100%",
              borderRadius: 0,
              borderLeft: "1px solid var(--border)",
              overflowY: "auto",
              padding: 18,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <div style={{ fontSize: 16, fontWeight: 900 }}>{selected.name}</div>
                <div className="muted" style={{ marginTop: 6 }}>
                  Value: <span style={{ color: "var(--text)", fontWeight: 800 }}>{selected.value}</span>{" "}
                  {selected.unit ? <span className="muted">{selected.unit}</span> : null}
                </div>
                <div className="muted" style={{ marginTop: 6 }}>
                  Ideal: <span style={{ color: "var(--text)", fontWeight: 800 }}>{selected.idealText}</span>
                </div>
              </div>

              <div style={{ display: "grid", justifyItems: "end", gap: 8 }}>
                <TierBadge tier={selected.tier} />
                <button className="ghost" onClick={() => setSelectedId(null)}>
                  Close
                </button>
              </div>
            </div>

            <hr className="sep" />

            <div style={{ marginBottom: 14 }}>
              <div style={{ fontWeight: 900, marginBottom: 8 }}>How it’s measured</div>
              <div
                role="button"
                tabIndex={0}
                onClick={() => setPreviewOpen(true)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") setPreviewOpen(true);
                }}
                style={{ cursor: "zoom-in" }}
              >
                <ResultsPhoto
                  photoUrl={photoUrl}
                  placed={placed}
                  ratioId={selected.id}
                  ratioMeta={selected}
                  height={260}
                />
              </div>
            </div>

            {previewOpen ? (
              <div
                onClick={() => setPreviewOpen(false)}
                style={{
                  position: "fixed",
                  inset: 0,
                  background: "rgba(0,0,0,0.65)",
                  zIndex: 9999,
                  display: "grid",
                  placeItems: "center",
                  padding: 16,
                }}
              >
                <div
                  className="card"
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    width: "min(980px, 96vw)",
                    maxWidth: "96vw",
                    padding: 14,
                  }}
                >
                  <div className="row" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                    <div style={{ fontWeight: 900 }}>{selected?.name || "Preview"}</div>
                    <button className="ghost" onClick={() => setPreviewOpen(false)}>
                      Close
                    </button>
                  </div>
                  <ResultsPhoto
                    photoUrl={photoUrl}
                    placed={placed}
                    ratioId={selected.id}
                    ratioMeta={selected}
                    height={560}
                  />
                </div>
              </div>
            ) : null}

            {selected.deviationText ? (
              <div className="muted" style={{ marginBottom: 12 }}>
                Deviation: <span style={{ color: "var(--text)", fontWeight: 800 }}>{selected.deviationText}</span>
              </div>
            ) : null}

            {selected.missing?.length ? (
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontWeight: 800, marginBottom: 6 }}>Missing landmarks</div>
                <div className="muted" style={{ lineHeight: 1.6 }}>{selected.missing.join(", ")}</div>
              </div>
            ) : null}

            <div>
              <div style={{ fontWeight: 800, marginBottom: 8 }}>Tier definitions (from your Excel)</div>
              <div style={{ display: "grid", gap: 10 }}>
                {Object.entries(selected.tiersText || {}).map(([tier, text]) => (
                  <div key={tier} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 12 }}>
                    <div className="row" style={{ justifyContent: "space-between" }}>
                      <div style={{ fontWeight: 900 }}>{tier}</div>
                      <div className="muted" style={{ fontSize: 12 }}>{tier === selected.tier ? "Current" : ""}</div>
                    </div>
                    <div className="muted" style={{ marginTop: 6, lineHeight: 1.6 }}>{text || "—"}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
