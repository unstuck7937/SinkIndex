import React, { useMemo, useState } from "react";
import StageUpload from "./components/StageUpload.jsx";
import StageMapping from "./components/StageMapping.jsx";
import StageResults from "./components/StageResults.jsx";
import StageWelcome from "./components/StageWelcome.jsx";
import StageAccess from "./components/StageAccess.jsx";
import { computeFrontRatios } from "./utils/computeRatios.js";

const STAGES = {
  access: "access",
  welcome: "welcome",
  upload: "upload",
  mapping: "mapping",
  results: "results",
};

export default function App() {
  const [unlocked, setUnlocked] = useState(() => {
    try {
      return localStorage.getItem("sinkindex_alpha_unlocked") === "1";
    } catch {
      return false;
    }
  });

  const [stage, setStage] = useState(unlocked ? STAGES.welcome : STAGES.access);

  const [photoUrl, setPhotoUrl] = useState(null);
  const [photoNaturalSize, setPhotoNaturalSize] = useState(null);

  const [sex, setSex] = useState("male");
  const [placed, setPlaced] = useState([]);
  const [results, setResults] = useState(null);

  const canGoBack = stage !== STAGES.welcome;

  const headerRight = useMemo(() => {
    if (stage === STAGES.access) return <span className="badge">Invite only</span>;
    if (stage === STAGES.welcome) return <span className="badge">Private Alpha</span>;
    if (stage === STAGES.upload) return <span className="badge">Upload</span>;
    if (stage === STAGES.mapping) return <span className="badge">Mapping</span>;
    return <span className="badge">Results</span>;
  }, [stage]);

  function resetAll() {
    setStage(unlocked ? STAGES.welcome : STAGES.access);
    setPhotoUrl(null);
    setPhotoNaturalSize(null);
    setPlaced([]);
    setResults(null);
  }

  function goBack() {
    if (stage === STAGES.welcome) setStage(STAGES.access);
    else if (stage === STAGES.upload) setStage(STAGES.welcome);
    else if (stage === STAGES.mapping) setStage(STAGES.upload);
    else if (stage === STAGES.results) setStage(STAGES.mapping);
  }

  function handleUpload({ url, naturalSize, sex }) {
    setPhotoUrl(url);
    setPhotoNaturalSize(naturalSize);
    setSex(sex);
    setPlaced([]);
    setResults(null);
    setStage(STAGES.mapping);
  }

  function handleMappingComplete(placedLandmarks) {
    const computed = computeFrontRatios({
      sex,
      landmarks: placedLandmarks,
      imageSize: photoNaturalSize,
    });

    setPlaced(placedLandmarks);
    setResults(computed);
    setStage(STAGES.results);
  }

  return (
    <div className="container">
      <div className="header">
        <div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>SinkIndex</div>
          <div className="muted" style={{ marginTop: 4 }}>
            Manual landmark mapping → tiers & harmony (private alpha)
          </div>
        </div>

        <div className="row">
          {headerRight}
          {canGoBack && stage !== STAGES.access && (
            <button className="ghost" onClick={goBack}>
              Back
            </button>
          )}
          {stage !== STAGES.upload && stage !== STAGES.welcome && stage !== STAGES.access && (
            <button className="danger" onClick={resetAll}>
              Reset
            </button>
          )}
        </div>
      </div>

      {stage === STAGES.access && (
        <StageAccess
          onUnlock={() => {
            try {
              localStorage.setItem("sinkindex_alpha_unlocked", "1");
            } catch {
              // ignore
            }
            setUnlocked(true);
            setStage(STAGES.welcome);
          }}
        />
      )}

      {stage === STAGES.welcome && (
        <StageWelcome onStart={() => setStage(STAGES.upload)} />
      )}

      {stage === STAGES.upload && <StageUpload onContinue={handleUpload} />}

      {stage === STAGES.mapping && (
        <StageMapping
          photoUrl={photoUrl}
          sex={sex}
          onComplete={handleMappingComplete}
        />
      )}

      {stage === STAGES.results && (
        <StageResults
          results={results}
          photoUrl={photoUrl}
          placed={placed}
          onRemap={() => setStage(STAGES.mapping)}
          onNew={resetAll}
        />
      )}
    </div>
  );
}
