# SinkIndex (v0.1 Private Alpha)

Frontend-first local rebuild of SinkIndex.

**Core:** manual landmark mapping → compute frontal ratios → tiers + rarity + harmony %. No AI.

## Run

```bash
cd web
npm install
npm run dev
```

Open: http://localhost:5173

## Notes
- Manual landmark mapping only (no ML).
- Analysis auto-runs once the last landmark is placed (no Analyze button).

### Tutorial guides (important)
Guide images live in `web/public/guides/`.

- Each landmark has a corresponding guide PNG.
- The guide should be a clean diagram (male/female if you choose) with a **single indicator dot** for the current landmark.
- The current build ships with placeholder guides so the app runs; replace them with accurate diagrams for alpha testers.

### Ratios
- Frontal ratios are defined in `web/src/data/ratios.front.js` (imported from your Excel).
- Computation logic lives in `web/src/utils/computeRatios.js`.
  - Horizontal/vertical projections are used for ratios (not diagonal distances).
  - Angles use direct point-to-point connections.
  - Some metrics average both sides; some use the better side.

### Hidden scoring
Final harmony is computed internally from tier outcomes and weights, and only the percentage is shown in the UI.
