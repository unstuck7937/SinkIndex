import React, { useEffect, useMemo, useState } from "react";
import { LANDMARKS } from "../data/landmarks.js";
import LandmarkOverlay from "./LandmarkOverlay.jsx";

export default function StageMapping({ photoUrl, sex, onComplete }) {
  const [placed, setPlaced] = useState([]); // [{id,x,y}] in natural image pixel coords
  const [editId, setEditId] = useState(null);
  const currentIndex = placed.length;
  const done = currentIndex >= LANDMARKS.length;

  const currentLandmark = useMemo(() => {
    if (editId) return LANDMARKS.find((l) => l.id === editId);
    return LANDMARKS[currentIndex];
  }, [currentIndex, editId]);

  function handlePlacePoint(pt) {
    if (!currentLandmark) return;
    const id = currentLandmark.id;
    setPlaced((prev) => {
      // Edit: replace an existing landmark.
      if (editId) {
        return prev.map((p) => (p.id === id ? { id, ...pt } : p));
      }
      if (done) return prev;
      return [...prev, { id, ...pt }];
    });
    if (editId) setEditId(null);
  }

  function undo() {
    setPlaced((prev) => prev.slice(0, -1));
    setEditId(null);
  }

  function handleSelectPoint(id) {
    setEditId(id);
  }

  useEffect(() => {
    if (!editId && placed.length === LANDMARKS.length) {
      onComplete(placed); // auto analyze
    }
  }, [placed, editId, onComplete]);

  return (
    <div className="grid2">
      <div className="card">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700 }}>Landmark Mapping</div>
            <div className="muted" style={{ marginTop: 4 }}>
              Click the photo to place each point.
            </div>
          </div>

          <div className="badge">
            {currentIndex} / {LANDMARKS.length}
          </div>
        </div>

        <hr className="sep" />

        <LandmarkOverlay
          photoUrl={photoUrl}
          placed={placed}
          onPlace={handlePlacePoint}
          onSelectPoint={handleSelectPoint}
          activeEditId={editId}
        />

        <hr className="sep" />

        <div className="row" style={{ justifyContent: "space-between" }}>
          <div className="muted" style={{ fontSize: 12 }}>
            Sex: <span style={{ color: "var(--text)" }}>{sex}</span>
          </div>
          <div className="row">
            <button className="ghost" onClick={undo} disabled={placed.length === 0}>
              Undo last
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        <div style={{ fontSize: 14, fontWeight: 700 }}>Place this landmark</div>
        <div className="muted" style={{ marginTop: 6 }}>
          Use the guide image. The dot must be accurate.
        </div>

        <hr className="sep" />

        {currentLandmark ? (
          <>
            <div style={{ fontSize: 16, fontWeight: 700 }}>{currentLandmark.label}</div>
            <div className="muted" style={{ marginTop: 6 }}>{currentLandmark.hint}</div>

            {editId ? (
              <div className="badge" style={{ marginTop: 10, display: "inline-flex" }}>
                Editing: {editId}
              </div>
            ) : null}

            <div style={{ marginTop: 12 }}>
              <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>
                Tutorial indicator (guide)
              </div>
              <img
                src={currentLandmark.preview}
                alt={`${currentLandmark.id}-guide`}
                style={{
                  width: "100%",
                  borderRadius: 12,
                  border: "1px solid var(--border)",
                  background: "#070a0f",
                }}
              />
              <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>
                File: <span style={{ color: "var(--text)" }}>{currentLandmark.preview}</span>
              </div>
            </div>

            {placed.length > 0 ? (
              <>
                <hr className="sep" />
                <div style={{ fontSize: 14, fontWeight: 700 }}>Edit mapped points</div>
                <div className="muted" style={{ marginTop: 6, fontSize: 12 }}>
                  Click a point name to re-place it, or click a dot on the photo.
                </div>
                <div style={{ marginTop: 10, maxHeight: 220, overflow: "auto" }}>
                  {placed
                    .map((p) => p.id)
                    .map((id) => {
                      const lm = LANDMARKS.find((l) => l.id === id);
                      const label = lm?.label || id;
                      const active = editId === id;
                      return (
                        <button
                          key={id}
                          className={active ? "primary" : "ghost"}
                          style={{ width: "100%", justifyContent: "space-between", marginBottom: 8 }}
                          onClick={() => setEditId(id)}
                        >
                          <span>{label}</span>
                          <span className="badge">Edit</span>
                        </button>
                      );
                    })}
                </div>
              </>
            ) : null}
          </>
        ) : (
          <div className="muted">Finishing…</div>
        )}

        {/* Edit UI is shown above once points exist */}
      </div>
    </div>
  );
}
