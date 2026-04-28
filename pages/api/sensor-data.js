/**
 * pages/api/sensor-data.js
 *
 * POST /api/sensor-data
 *   Body: { "temperature": 28.4, "humidity": 65.2, "relayStatus": "ON" }
 *   Saves to MongoDB + emits SSE event to dashboard.
 *   Response 201: { ok: true, data: <SensorReading> }
 *
 * GET /api/sensor-data
 *   Response 200: { latest, history[] } — fetched from MongoDB
 */

import { connectDB }            from '../../lib/mongodb';
import { SensorReading }        from '../../lib/SensorReading';
import {
  validateSensorReading,
  storeSensorReading,
} from '../../lib/sensorStore';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'OPTIONS') return res.status(200).end();

  await connectDB();

  // ── POST — receive from ESP8266 ──────────────────────────────────
  if (req.method === 'POST') {
    // Handles missing / wrong Content-Type (Postman "raw text", ESP8266 quirks)
    let raw = req.body ?? {};
    if (typeof raw === 'string') {
      try { raw = JSON.parse(raw); } catch { raw = {}; }
    }

    // Coerce strings to numbers
    const temperature = raw.temperature !== undefined ? +raw.temperature : undefined;
    const humidity    = raw.humidity    !== undefined ? +raw.humidity    : undefined;
    const relayStatus = raw.relayStatus ?? 'OFF';

    const errors = validateSensorReading({ temperature, humidity, relayStatus });
    if (errors.length) {
      return res.status(400).json({ error: errors.join('; ') });
    }

    // Save to MongoDB
    const doc = await SensorReading.create({
      temperature,
      humidity,
      relayStatus,
      ts: Date.now(),
    });

    // Push to in-memory cache + emit SSE event to dashboard
    const record = storeSensorReading({ temperature, humidity, relayStatus });

    return res.status(201).json({ ok: true, data: { ...record, _id: doc._id } });
  }

  // ── GET — fetch from MongoDB ─────────────────────────────────────
  if (req.method === 'GET') {
    const history = await SensorReading
      .find({})
      .sort({ ts: -1 })
      .limit(100)
      .lean();

    return res.status(200).json({
      latest:  history[0] ?? null,
      history: history.reverse(),
    });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
