/**
 * lib/SensorReading.js
 * Mongoose model for DHT sensor readings.
 *
 * Collection: sensorreading
 * Fields:
 *   temperature  Number  °C   required
 *   humidity     Number  %RH  required
 *   relayStatus  String  ON|OFF
 *   ts           Number  Unix ms timestamp
 */

import mongoose from 'mongoose';

const SensorReadingSchema = new mongoose.Schema(
  {
    temperature: { type: Number, required: true, min: -40,  max: 125 },
    humidity:    { type: Number, required: true, min: 0,    max: 100 },
    relayStatus: { type: String, enum: ['ON', 'OFF'], default: 'OFF' },
    ts:          { type: Number, default: () => Date.now() },
  },
  { versionKey: false }
);

// Index for fast time-range queries and history fetches
SensorReadingSchema.index({ ts: -1 });

// Guard against model re-registration during hot-reload
export const SensorReading =
  mongoose.models.SensorReading ??
  mongoose.model('SensorReading', SensorReadingSchema);
