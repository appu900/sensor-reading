/**
 * pages/api/sensor-stream.js
 *
 * GET /api/sensor-stream
 *   Server-Sent Events endpoint. Streams sensor readings to the dashboard
 *   in real time as they arrive from the ESP8266 POST to /api/sensor-data.
 *
 *   Events:
 *     { type: 'history', data: SensorReading[] }   — sent once on connect
 *     { type: 'reading', data: SensorReading }      — sent on each new POST
 */

import { sensorEvents, getSensorHistory } from '../../lib/sensorStore';

export const config = {
  api: { bodyParser: false },
};

export default function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();

  res.setHeader('Content-Type',  'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection',    'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.flushHeaders();

  // Flush existing history to newly connected client
  const history = getSensorHistory();
  if (history.length) {
    res.write(`data: ${JSON.stringify({ type: 'history', data: history })}\n\n`);
  }

  // Push each new reading from the event bus
  const onReading = (record) => {
    res.write(`data: ${JSON.stringify({ type: 'reading', data: record })}\n\n`);
  };
  sensorEvents.on('reading', onReading);

  // Heartbeat keeps the connection alive through proxies (Vercel, nginx)
  const heartbeat = setInterval(() => {
    res.write(': heartbeat\n\n');
  }, 20000);

  req.on('close', () => {
    sensorEvents.off('reading', onReading);
    clearInterval(heartbeat);
  });
}
