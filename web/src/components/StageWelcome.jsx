import React from "react";

export default function StageWelcome({ onStart }) {
  return (
    <div className="container heroWrap">
      <div className="heroCard fade-in">
        <div className="heroLeft">
          <div className="badge fade-in-item" style={{ animationDelay: "40ms" }}>
            Private Alpha
          </div>
          <h1 className="heroTitle fade-in-item" style={{ animationDelay: "90ms" }}>
            Manual facial geometry,
            <br />
            built for <span>accuracy</span>.
          </h1>
          <p className="heroSub fade-in-item" style={{ animationDelay: "140ms" }}>
            Upload a frontal photo, place landmarks by hand, and get a tier-based breakdown.
          </p>

          <div className="heroCtas fade-in-item" style={{ animationDelay: "200ms" }}>
            <button className="btn primary" onClick={onStart}>
              Start front analysis
            </button>
            <div className="btn" style={{ pointerEvents: "none", opacity: 0.85 }}>
              v0.1 alpha
            </div>
          </div>

          <p className="disclaimer fade-in-item" style={{ animationDelay: "260ms" }}>
            SinkIndex is an experimental geometric analysis tool. It is not medical advice and does not
            predict outcomes.
          </p>
        </div>

        <div className="heroRight fade-in-item" style={{ animationDelay: "180ms" }}>
          <div className="pillRow">
            <div className="pill">
              <div className="pillK">Flow</div>
              <div className="pillV">Upload → Map → Results</div>
            </div>
            <div className="pill">
              <div className="pillK">View</div>
              <div className="pillV">Frontal only</div>
            </div>
            <div className="pill">
              <div className="pillK">Output</div>
              <div className="pillV">Tiers + Harmony %</div>
            </div>
            <div className="pill">
              <div className="pillK">Philosophy</div>
              <div className="pillV">Accuracy > Automation</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
