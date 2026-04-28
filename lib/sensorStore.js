/**
 * lib/sensorStore.js
 * In-memory ring buffer (live cache for SSE) + SSE event emitter.
 *
 * Both the EventEmitter and history array are stored on `global` so
 * Next.js hot-reload does not create new instances — without this,
 * sensor-data.js emits on one instance while sensor-stream.js listens
 * on a different one, and the dashboard receives nothing.
 *
 * Persistence is handled by Mongoose in lib/SensorReading.js.
 */

import { EventEmitter } from 'events';

// ── Global singletons (survive hot-reload) ────────────────────────
if (!global._sensorEvents) {
  global._sensorEvents = new EventEmitter();
  global._sensorEvents.setMaxListeners(100);
}
export const sensorEvents = global._sensorEvents;

if (!global._sensorHistory) {
  global._sensorHistory = [];
}

// ── Validation ────────────────────────────────────────────────────
export function validateSensorReading({ temperature, humidity, relayStatus }) {
  const errors = [];

  if (temperature === undefined || temperature === null)
    errors.push('temperature is required');
  else if (typeof temperature !== 'number' || isNaN(temperature))
    errors.push('temperature must be a number');
  else if (temperature < -40 || temperature > 125)
    errors.push('temperature out of sensor range (-40 to 125 °C)');

  if (humidity === undefined || humidity === null)
    errors.push('humidity is required');
  else if (typeof humidity !== 'number' || isNaN(humidity))
    errors.push('humidity must be a number');
  else if (humidity < 0 || humidity > 100)
    errors.push('humidity out of range (0–100 %)');

  if (relayStatus && !['ON', 'OFF'].includes(relayStatus))
    errors.push('relayStatus must be "ON" or "OFF"');

  return errors;
}

// ── In-memory ring buffer (live cache, last 100 readings for SSE) ─
const SENSOR_HISTORY_LEN = 100;

function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function storeSensorReading({ temperature, humidity, relayStatus }) {
  const record = {
    id:          makeId(),
    temperature: +temperature.toFixed(2),
    humidity:    +humidity.toFixed(2),
    relayStatus: relayStatus ?? 'OFF',
    ts:          Date.now(),
  };
  global._sensorHistory.push(record);
  if (global._sensorHistory.length > SENSOR_HISTORY_LEN) {
    global._sensorHistory.shift();
  }
  global._sensorEvents.emit('reading', record);
  return record;
}

export function getLatestReading() {
  const h = global._sensorHistory;
  return h[h.length - 1] ?? null;
}

export function getSensorHistory() {
  return [...global._sensorHistory];
}
