/**
 * pages/api/data.js
 * Returns a full transformer data snapshot + recent history.
 * Query params:
 *   ?scenario=normal|overload|undervolt|moisture|trip
 *   ?history=1  — also returns ring-buffer history array
 */

import {
  makeSnapshot,
  pushHistory,
  getHistory,
  SCENARIOS,
} from '../../lib/transformerEngine';

// Module-level state persists across requests in dev (Node.js singleton)
// In production on Vercel each invocation is isolated — we use in-memory history
// and accept that it resets. For persistence, swap pushHistory/getHistory for Redis.

let currentScenario = 'normal';
let lastSnap = null;

export default function handler(req, res) {
  // CORS headers (allow cross-origin fetch from any dashboard embed)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { scenario, history } = req.query;

  // Update scenario if valid
  if (scenario && SCENARIOS[scenario]) {
    currentScenario = scenario;
  }

  // Generate snapshot
  const snap = makeSnapshot(currentScenario);
  lastSnap = snap;

  // Push condensed point to history
  pushHistory({
    T_oil_top: snap.thermal.T_oil_top,
    T_winding: snap.thermal.T_winding,
    V_R:       snap.electrical.V_R,
    I_R:       snap.electrical.I_R,
    P_kW:      snap.electrical.P_kW,
    W_ppm:     snap.moisture.W_ppm,
    FAA:       snap.thermal.FAA,
    alarm:     snap.protection.level,
    load_pct:  snap.electrical.load_pct,
  });

  const payload = { ...snap };
  if (history === '1') {
    payload.history = getHistory();
  }

  res.status(200).json(payload);
}
