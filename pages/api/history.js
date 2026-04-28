/**
 * pages/api/history.js
 * Returns the ring-buffer history for trend chart rendering.
 */
import { getHistory } from '../../lib/transformerEngine';

export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'GET') return res.status(405).end();
  res.status(200).json({ history: getHistory() });
}
