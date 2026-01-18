import React, { useRef, useState } from "react";

export default function StageUpload({ onContinue }) {
  const fileRef = useRef(null);
  const [sex, setSex] = useState("male");
  const [previewUrl, setPreviewUrl] = useState(null);
  const [naturalSize, setNaturalSize] = useState(null);

  function onPickFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);

    const img = new Image();
    img.onload = () => setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = url;
  }

  function continueNext() {
    if (!previewUrl || !naturalSize) return;
    onContinue({ url: previewUrl, naturalSize, sex });
  }

  return (
    <div className="card">
      <div style={{ fontSize: 16, fontWeight: 700 }}>Upload Frontal</div>
      <div className="muted" style={{ marginTop: 6 }}>
        Upload Frontal.
      </div>

      <hr className="sep" />

      <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
        <div className="row">
          <span className="muted">Sex:</span>
          <button className={sex === "male" ? "primary" : "ghost"} onClick={() => setSex("male")}>
            Male
          </button>
          <button className={sex === "female" ? "primary" : "ghost"} onClick={() => setSex("female")}>
            Female
          </button>
        </div>

        <div className="row">
          <button className="ghost" onClick={() => fileRef.current?.click()}>
            Select
          </button>
          <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={onPickFile} />
          <button className="primary" onClick={continueNext} disabled={!previewUrl || !naturalSize}>
            Start Mapping
          </button>
        </div>
      </div>

      {previewUrl && (
        <div style={{ marginTop: 14 }}>
          <div className="muted" style={{ marginBottom: 8, fontSize: 12 }}>Preview</div>
          <img
            src={previewUrl}
            alt="preview"
            style={{
              width: "100%",
              maxHeight: 420,
              objectFit: "contain",
              borderRadius: 12,
              border: "1px solid var(--border)",
              background: "#070a0f",
            }}
          />
        </div>
      )}
    </div>
  );
}
