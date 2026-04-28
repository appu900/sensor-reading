/**
 * lib/transformerEngine.js
 * Physics-accurate transformer simulation engine
 * Models: IEC 60076-7 thermal, IEEE C57.91 hot-spot, Fickian moisture,
 *         ZMPT101B voltage, SCT-013 current, MAX31865 RTD noise
 *
 * All numbers match the design document (33kV/0.4kV 1MVA ONAN Dyn11)
 */

// ── System constants ──────────────────────────────────────────────
export const TX = {
  S_MVA:       1.0,
  V1_kV:       33,
  V2_V:        400,
  f_Hz:        50,
  percent_Z:   5.0,
  percent_R:   1.2,
  I2_rated_A:  1443.4,   // sqrt(3) × V2 / S_MVA
  I1_rated_A:  17.5,
  P_noload_kW: 1.2,       // 0.12% of S_rated
  P_cu_rated_kW: 12.0,    // 1.2% of S_rated
  // IEC 60076-7 ONAN
  dOR: 60,      // rated top-oil rise (K)
  dHR: 23,      // rated winding-to-oil gradient (K)
  tau_o: 9000,  // oil time constant (s)
  tau_w: 420,   // winding time constant (s)
  n_exp: 0.8,   // ONAN oil exponent
  m_exp: 1.0,   // ONAN winding exponent
  T_amb: 35,    // ambient °C
  // Moisture
  W0_ppm:   5,
  W_sat_ppm: 55,
  tau_moist: 28800,  // 8 hours (s)
  // Aging
  B_arr:    15000,   // Arrhenius constant (K)
  theta_rated: 98,   // rated hot-spot (°C)
  normal_life_h: 200000,
};

// ── Scenario definitions ──────────────────────────────────────────
export const SCENARIOS = {
  normal: {
    label: 'Normal operation',
    K: 0.75, voltBase: 401, moistBase: 6.1,
    alarmLevel: 0, tap: 0,
    desc: '75% load, all parameters nominal',
  },
  overload: {
    label: 'Overload event',
    K: 1.15, voltBase: 396, moistBase: 7.4,
    alarmLevel: 2, tap: -1,
    desc: '115% load — alarm active, forced cooling',
  },
  undervolt: {
    label: 'Undervoltage sag',
    K: 0.70, voltBase: 338, moistBase: 5.9,
    alarmLevel: 1, tap: 1,
    desc: 'Bus voltage 338V — OLTC stepping up',
  },
  moisture: {
    label: 'Moisture ingress',
    K: 0.80, voltBase: 402, moistBase: 18.8,
    alarmLevel: 1, tap: 0,
    desc: 'Oil moisture 18.8 ppm — warning active',
  },
  trip: {
    label: 'Thermal trip',
    K: 1.35, voltBase: 0, moistBase: 8.2,
    alarmLevel: 3, tap: 0,
    desc: 'Winding hotspot 114°C — LV breaker tripped',
  },
};

// ── Thermal model (IEC 60076-7 exponential) ──────────────────────
let _thermalState = {
  T_oil_top: TX.T_amb + 30,
  T_winding: TX.T_amb + 50,
  T_oil_bot: TX.T_amb + 15,
  AILL_h: 0,
};

export function stepThermal(K, dt_s = 15) {
  const { dOR, dHR, tau_o, tau_w, n_exp, m_exp, T_amb } = TX;
  const st = _thermalState;

  // Top-oil ODE
  const dTo = (dOR * Math.pow(K, 2 * n_exp) - (st.T_oil_top - T_amb)) / tau_o;
  // Winding gradient ODE
  const dTw = (dHR * Math.pow(K, 2 * m_exp) - (st.T_winding - st.T_oil_top)) / tau_w;
  // Bottom oil
  const dTb = (0.4 * dOR * Math.pow(K, 2 * n_exp) - (st.T_oil_bot - T_amb)) / (tau_o * 0.5);

  st.T_oil_top += dTo * dt_s;
  st.T_winding += dTw * dt_s;
  st.T_oil_bot += dTb * dt_s;

  const T_hot = st.T_oil_top + st.T_winding;

  // IEC 60076-7 aging factor
  const FAA = Math.exp(TX.B_arr * (1 / (TX.theta_rated + 273) - 1 / (T_hot + 273)));
  st.AILL_h += Math.min(FAA, 100) * (dt_s / 3600);

  return {
    T_oil_top: +st.T_oil_top.toFixed(2),
    T_oil_bot: +st.T_oil_bot.toFixed(2),
    T_winding: +st.T_winding.toFixed(2),
    T_hotspot: +T_hot.toFixed(2),
    FAA: +FAA.toFixed(4),
    AILL_h: +st.AILL_h.toFixed(4),
    life_pct: +(100 * Math.max(0, TX.normal_life_h - st.AILL_h) / TX.normal_life_h).toFixed(2),
  };
}

// Reset thermal state (e.g. on scenario change)
export function resetThermal(T_init_top, T_init_winding) {
  _thermalState.T_oil_top = T_init_top ?? TX.T_amb + 30;
  _thermalState.T_winding = T_init_winding ?? TX.T_amb + 50;
  _thermalState.T_oil_bot = TX.T_amb + 15;
}

// ── Moisture model (Fickian lumped) ──────────────────────────────
let _W_ppm = TX.W0_ppm;

export function stepMoisture(T_oil_top, dt_s = 15) {
  const W_sat_k = TX.W_sat_ppm * Math.exp(0.02 * (T_oil_top - 70));
  const dW = (W_sat_k - _W_ppm) / TX.tau_moist;
  _W_ppm = Math.max(0, _W_ppm + dW * dt_s);
  return +_W_ppm.toFixed(2);
}

export function setMoisture(ppm) { _W_ppm = ppm; }

// ── Electrical model (steady-state phasor) ──────────────────────
export function calcElectrical(K, voltBase) {
  const I2 = K * TX.I2_rated_A;
  const I1 = K * TX.I1_rated_A;
  const V  = voltBase > 0 ? voltBase + (Math.random() - 0.5) * 3 : 0;
  const S  = (V > 0) ? +(Math.sqrt(3) * V * I2 / 1000).toFixed(1) : 0;
  const P  = +(S * 0.88).toFixed(1);
  const Q  = +(Math.sqrt(Math.max(0, S * S - P * P))).toFixed(1);
  const Eff = V > 0
    ? +(100 * P / (P + TX.P_noload_kW + TX.P_cu_rated_kW * K * K)).toFixed(2)
    : 0;
  return {
    V_R: +(V + (Math.random() - 0.5) * 1.5).toFixed(1),
    V_Y: +(V + (Math.random() - 0.5) * 1.5).toFixed(1),
    V_B: +(V + (Math.random() - 0.5) * 1.5).toFixed(1),
    I_R: +(I2 + (Math.random() - 0.5) * 20).toFixed(0),
    I_Y: +(I2 + (Math.random() - 0.5) * 20).toFixed(0),
    I_B: +(I2 + (Math.random() - 0.5) * 20).toFixed(0),
    I_HV: +(I1 + (Math.random() - 0.5) * 0.5).toFixed(2),
    S_kVA: S,
    P_kW: P,
    Q_kVAR: Q,
    PF: 0.88,
    efficiency: Eff,
    load_pct: +(K * 100).toFixed(1),
  };
}

// ── PT100 RTD sensor noise ────────────────────────────────────────
export function rtdNoise(T, sigma = 0.3) {
  return +(T + (Math.random() - 0.5) * 2 * sigma).toFixed(1);
}

// ── Alarm evaluation ─────────────────────────────────────────────
export function evalAlarms({ T_oil_top, T_winding, V_R, I_R, W_ppm }) {
  const alarms = [];

  // Temperature
  let a_temp = 0;
  if (T_oil_top >= 95 || T_winding >= 110) { a_temp = 3; alarms.push({ code:'TEMP-TRIP', msg:'Thermal trip', level:3, param:`T_oil=${T_oil_top}°C / T_wnd=${T_winding}°C` }); }
  else if (T_oil_top >= 85 || T_winding >= 98) { a_temp = 2; alarms.push({ code:'TEMP-ALM', msg:'High temperature alarm', level:2, param:`T_oil=${T_oil_top}°C / T_wnd=${T_winding}°C` }); }
  else if (T_oil_top >= 75 || T_winding >= 88) { a_temp = 1; alarms.push({ code:'TEMP-WARN', msg:'Temperature warning', level:1, param:`T_oil=${T_oil_top}°C` }); }

  // Voltage
  let a_volt = 0;
  if (V_R > 0 && (V_R > 460 || V_R < 330)) { a_volt = 3; alarms.push({ code:'VOLT-TRIP', msg:'Voltage trip', level:3, param:`V_R=${V_R}V` }); }
  else if (V_R > 0 && (V_R > 440 || V_R < 360)) { a_volt = 1; alarms.push({ code:'VOLT-WARN', msg:'Voltage out of band', level:1, param:`V_R=${V_R}V` }); }

  // Current
  let a_curr = 0;
  if (I_R >= 2165) { a_curr = 3; alarms.push({ code:'OC-TRIP', msg:'Overcurrent trip 150%', level:3, param:`I_R=${I_R}A` }); }
  else if (I_R >= 1587) { a_curr = 1; alarms.push({ code:'OC-WARN', msg:'Overload warning 110%', level:1, param:`I_R=${I_R}A` }); }

  // Moisture
  let a_moist = 0;
  if (W_ppm >= 30) { a_moist = 2; alarms.push({ code:'MOIST-ALM', msg:'Oil moisture alarm', level:2, param:`${W_ppm} ppm` }); }
  else if (W_ppm >= 15) { a_moist = 1; alarms.push({ code:'MOIST-WARN', msg:'Oil moisture warning', level:1, param:`${W_ppm} ppm` }); }

  const level = Math.max(a_temp, a_volt, a_curr, a_moist);
  const labels = ['Normal', 'Warning', 'Alarm', 'TRIP'];

  return {
    level,
    label: labels[level] ?? 'Unknown',
    alarms,
    a_temp, a_volt, a_curr, a_moist,
    trip_relay: level >= 3,
    fan_relay:  level >= 2,
    buzzer:     level >= 2,
    OLTC_cmd:   V_R > 0 && V_R < 370 ? 1 : V_R > 430 ? -1 : 0,
  };
}

// ── History ring buffer ───────────────────────────────────────────
const HISTORY_LEN = 120;  // 30 minutes at 15s intervals

let _history = [];

export function pushHistory(point) {
  _history.push({ ...point, ts: Date.now() });
  if (_history.length > HISTORY_LEN) _history.shift();
  return _history;
}

export function getHistory() { return [..._history]; }

// ── Produce one complete data snapshot ───────────────────────────
export function makeSnapshot(scenario) {
  const sc = SCENARIOS[scenario] ?? SCENARIOS.normal;
  const K  = sc.K + (Math.random() - 0.5) * 0.03;

  // Snap thermal state toward scenario target quickly for UI
  const thermal = stepThermal(K);
  const W_ppm   = stepMoisture(thermal.T_oil_top);
  const elec    = calcElectrical(K, sc.voltBase);
  const prot    = evalAlarms({
    T_oil_top: rtdNoise(thermal.T_oil_top),
    T_winding: rtdNoise(thermal.T_winding),
    V_R: elec.V_R,
    I_R: +elec.I_R,
    W_ppm,
  });

  return {
    meta: {
      assetId:    'TXF-033-001',
      substation: 'SS-ODISHA-33',
      rating:     '33/0.4 kV · 1 MVA',
      vectorGrp:  'Dyn11',
      cooling:    'ONAN',
      scenario,
      ts:         Date.now(),
    },
    thermal: {
      T_oil_top: rtdNoise(thermal.T_oil_top),
      T_oil_bot: +thermal.T_oil_bot.toFixed(1),
      T_winding: rtdNoise(thermal.T_winding),
      T_hotspot: +thermal.T_hotspot.toFixed(1),
      T_ambient: TX.T_amb,
      FAA:       thermal.FAA,
      AILL_h:    thermal.AILL_h,
      life_pct:  thermal.life_pct,
    },
    moisture: {
      W_ppm,
      status: W_ppm >= 30 ? 'alarm' : W_ppm >= 15 ? 'warn' : 'ok',
    },
    electrical: elec,
    protection: prot,
    relays: {
      HV_VCB:   prot.trip_relay ? 'OPEN'  : 'CLOSED',
      LV_MCCB:  prot.trip_relay ? 'OPEN'  : 'CLOSED',
      buchholz: 'Normal',
      PRD:      'Normal',
      fan:      prot.fan_relay  ? 'Running' : 'Standby',
      earth:    'Normal',
    },
    OLTC: {
      tap:     sc.tap,
      cmd:     prot.OLTC_cmd,
      stepPct: 2.5,
      range:   [-2, 2],
    },
  };
}
