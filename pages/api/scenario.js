/**
 * pages/api/scenario.js
 * POST { scenario: 'overload' } — switch the active simulation scenario
 */
import { SCENARIOS } from '../../lib/transformerEngine';

let _scenario = 'normal';

export function getScenario() { return _scenario; }

export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method === 'GET') {
    return res.status(200).json({ scenario: _scenario, available: Object.keys(SCENARIOS) });
  }

  if (req.method === 'POST') {
    const { scenario } = req.body ?? {};
    if (!scenario || !SCENARIOS[scenario]) {
      return res.status(400).json({ error: `Unknown scenario. Available: ${Object.keys(SCENARIOS).join(', ')}` });
    }
    _scenario = scenario;
    return res.status(200).json({ ok: true, scenario: _scenario });
  }

  return res.status(405).end();
}
