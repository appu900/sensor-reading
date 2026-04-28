import { useState, useEffect, useCallback, useRef } from 'react';
import Head from 'next/head';
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
  Legend,
} from 'recharts';

// ── Helpers ─────────────────────────────────────────────────────
const POLL_MS = 3000;

function clss(...args) { return args.filter(Boolean).join(' '); }

function alarmClass(level) {
  if (level >= 3) return 'trip';
  if (level === 2) return 'alarm';
  if (level === 1) return 'warn';
  return 'ok';
}

function alarmLabel(level) {
  return ['Normal', 'Warning', 'Alarm', 'TRIP'][level] ?? 'Unknown';
}

function barBg(pct, warnPct = 79, alarmPct = 90) {
  if (pct >= alarmPct) return 'var(--alarm)';
  if (pct >= warnPct)  return 'var(--warn)';
  return 'var(--ok)';
}

function useNow() {
  const [now, setNow] = useState('');
  useEffect(() => {
    const tick = () => setNow(new Date().toLocaleTimeString('en-IN', { timeZone:'Asia/Kolkata', hour12:false }) + ' IST');
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

// ── Components ───────────────────────────────────────────────────

function TopBar({ data, scenario, setScenario, now, connected }) {
  const SCENARIOS = [
    { value: 'normal',    label: 'Normal operation — 75% load' },
    { value: 'overload',  label: 'Overload — 115% load' },
    { value: 'undervolt', label: 'Undervoltage sag — 338V' },
    { value: 'moisture',  label: 'Moisture ingress warning' },
    { value: 'trip',      label: 'Thermal trip event' },
  ];
  const alm = data?.protection?.level ?? 0;

  return (
    <header style={{
      background: '#0d1520',
      borderBottom: '1px solid #1e2a38',
      padding: '0 16px',
      height: 44,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      position: 'sticky',
      top: 0,
      zIndex: 50,
    }}>
      <div style={{ display:'flex', alignItems:'center', gap:20 }}>
        <span className="font-display" style={{ fontSize:15, color:'#38bdf8', letterSpacing:'0.08em' }}>
          SmartGrid<span style={{color:'#4a6070'}}>·</span>TMS
        </span>
        <span style={{ fontSize:10, color:'#4a6070', letterSpacing:'0.12em', textTransform:'uppercase' }}>
          SS-ODISHA-33 · TXF-033-001
        </span>
        <span style={{ display:'flex', alignItems:'center', gap:5 }}>
          <span className={clss('dot', connected ? 'ok' : 'alarm')} />
          <span style={{ fontSize:10, color:'#4a6070' }}>
            {connected ? 'IEC 61850 · Online' : 'Reconnecting...'}
          </span>
        </span>
        {alm > 0 && (
          <span className={clss('tag', `tag-${alarmClass(alm)}`, 'blink')}>
            {alarmLabel(alm)}
          </span>
        )}
      </div>

      <div style={{ display:'flex', alignItems:'center', gap:12 }}>
        <select
          value={scenario}
          onChange={e => setScenario(e.target.value)}
          style={{
            background:'#111720', color:'#b8d0e0', border:'1px solid #1e2a38',
            borderRadius:3, padding:'3px 8px', fontSize:11,
            fontFamily:'JetBrains Mono, monospace', cursor:'pointer',
          }}
        >
          {SCENARIOS.map(s => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
        <span style={{ fontSize:11, color:'#4a6070', minWidth:100, textAlign:'right' }}>{now}</span>
      </div>
    </header>
  );
}

function KpiTile({ label, value, unit, sub, status = 'ok', limitText }) {
  return (
    <div className={clss('kpi-tile', status)}>
      <div className="label">{label}</div>
      <div style={{ display:'flex', alignItems:'baseline', gap:4, marginTop:4 }}>
        <span className="value-lg" style={{ color: `var(--${status === 'blue' ? 'blue' : status === 'teal' ? 'teal' : status})` }}>
          {value}
        </span>
        <span style={{ fontSize:11, color:'#4a6070' }}>{unit}</span>
      </div>
      {limitText && <div style={{ fontSize:10, color:'#4a6070', marginTop:2 }}>{limitText}</div>}
      {sub && <div style={{ fontSize:10, color:'#4a6070', marginTop:2 }}>{sub}</div>}
    </div>
  );
}

function BarRow({ label, value, max, warn, alarm, unit }) {
  const pct = Math.min(100, (value / max) * 100);
  return (
    <div style={{ marginBottom:10 }}>
      <div style={{ display:'flex', justifyContent:'space-between', marginBottom:3 }}>
        <span style={{ fontSize:10, color:'#4a6070' }}>{label}</span>
        <span style={{ fontSize:11, color: pct >= alarm ? 'var(--alarm)' : pct >= warn ? 'var(--warn)' : 'var(--ok)' }}>
          {value}{unit}
        </span>
      </div>
      <div className="bar-track">
        <div className="bar-fill" style={{
          width: pct + '%',
          background: barBg(pct, warn, alarm),
        }} />
      </div>
    </div>
  );
}

function AlarmPanel({ alarms, protection }) {
  const ts = new Date().toLocaleTimeString('en-IN', { hour12:false, timeZone:'Asia/Kolkata' });
  return (
    <div>
      {(!alarms || alarms.length === 0) ? (
        <div style={{ fontSize:11, color:'#4a6070', padding:'8px 0' }}>
          <span className="dot ok" style={{ marginRight:6 }} />No active alarms
        </div>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Time</th><th>Code</th><th>Description</th><th>Parameter</th>
            </tr>
          </thead>
          <tbody>
            {alarms.map((a, i) => (
              <tr key={i} className={a.level >= 3 ? 'alarm-row-alarm' : 'alarm-row-warn'}>
                <td style={{ color:'#4a6070' }}>{ts}</td>
                <td>
                  <span className={clss('tag', a.level >= 3 ? 'tag-alarm' : a.level === 2 ? 'tag-alarm' : 'tag-warn')}>
                    {a.code}
                  </span>
                </td>
                <td style={{ color: a.level >= 2 ? 'var(--alarm)' : 'var(--warn)' }}>{a.msg}</td>
                <td style={{ color:'#4a6070' }}>{a.param}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function RelayGrid({ relays }) {
  if (!relays) return null;
  const items = [
    { label: 'HV VCB',     value: relays.HV_VCB,   good: 'CLOSED' },
    { label: 'LV MCCB',    value: relays.LV_MCCB,  good: 'CLOSED' },
    { label: 'Buchholz',   value: relays.buchholz,  good: 'Normal' },
    { label: 'PRD',        value: relays.PRD,        good: 'Normal' },
    { label: 'Cooling fan',value: relays.fan,        good: 'Standby' },
    { label: 'Earth fault',value: relays.earth,      good: 'Normal' },
  ];
  return (
    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:6 }}>
      {items.map(it => {
        const isOk = it.value === it.good;
        const isWarn = it.value === 'Running';
        return (
          <div key={it.label} style={{
            background:'#0b0f14', border:`1px solid ${isOk ? '#1e2a38' : isWarn ? 'rgba(245,158,11,0.3)' : 'rgba(239,68,68,0.3)'}`,
            borderRadius:3, padding:'6px 8px', textAlign:'center',
          }}>
            <div style={{ fontSize:9, color:'#4a6070', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:2 }}>{it.label}</div>
            <div style={{ fontSize:11, fontWeight:500, color: isOk ? 'var(--ok)' : isWarn ? 'var(--warn)' : 'var(--alarm)' }}>
              {it.value}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function MimicDiagram({ relays, electrical }) {
  const lv = relays?.LV_MCCB === 'CLOSED';
  const hv = relays?.HV_VCB  === 'CLOSED';
  const lineColor = hv ? '#22c55e' : '#ef4444';
  const lvColor   = lv ? '#22c55e' : '#ef4444';

  return (
    <svg viewBox="0 0 520 200" width="100%" style={{ maxHeight:200 }}>
      {/* 33kV bus */}
      <line x1="220" y1="8"  x2="300" y2="8"  stroke="#2a3a4a" strokeWidth="3"/>
      <text x="260" y="5" textAnchor="middle" fontSize="9" fill="#4a6070">33 kV bus</text>

      {/* Source → VCB */}
      <line x1="260" y1="8" x2="260" y2="30" stroke={lineColor} strokeWidth="1.5"/>
      <circle cx="260" cy="36" r="6" fill="none" stroke={hv ? '#22c55e' : '#ef4444'} strokeWidth="1.5"/>
      <text x="274" y="40" fontSize="9" fill={hv ? '#22c55e' : '#ef4444'}>VCB {hv?'CLOSED':'OPEN'}</text>

      {/* VCB → TX */}
      <line x1="260" y1="42" x2="260" y2="68" stroke={lineColor} strokeWidth="1.5"/>

      {/* Transformer core box */}
      <rect x="190" y="68" width="140" height="56" rx="4" fill="none" stroke="#1e2a38" strokeWidth="1.5"/>
      <line x1="205" y1="80"  x2="315" y2="80"  stroke="#1e2a38" strokeWidth="0.8" strokeDasharray="3 2"/>
      <line x1="205" y1="92"  x2="315" y2="92"  stroke="#1e2a38" strokeWidth="0.8" strokeDasharray="3 2"/>
      <line x1="205" y1="104" x2="315" y2="104" stroke="#1e2a38" strokeWidth="0.8" strokeDasharray="3 2"/>
      <text x="260" y="118" textAnchor="middle" fontSize="9" fill="#4a6070">Dyn11 · 1 MVA · 33/0.4 kV</text>

      {/* TX → MCCB */}
      <line x1="260" y1="124" x2="260" y2="144" stroke={lvColor} strokeWidth="1.5"/>
      <circle cx="260" cy="150" r="6" fill="none" stroke={lv ? '#22c55e' : '#ef4444'} strokeWidth="1.5"/>
      <text x="274" y="154" fontSize="9" fill={lv ? '#22c55e' : '#ef4444'}>MCCB {lv?'CLOSED':'OPEN'}</text>

      {/* MCCB → 0.4kV bus */}
      <line x1="260" y1="156" x2="260" y2="172" stroke={lvColor} strokeWidth="1.5"/>
      <line x1="200" y1="172" x2="320" y2="172" stroke="#2a3a4a" strokeWidth="3"/>
      <text x="260" y="185" textAnchor="middle" fontSize="9" fill="#4a6070">0.4 kV LV bus</text>

      {/* Buchholz indicator */}
      <circle cx="140" cy="96" r="5" fill="none" stroke="#22c55e" strokeWidth="1.2"/>
      <line x1="145" y1="96" x2="190" y2="96" stroke="#2a3a4a" strokeWidth="0.8" strokeDasharray="3 2"/>
      <text x="90" y="92"  fontSize="9" fill="#4a6070">Buchholz</text>
      <text x="90" y="103" fontSize="9" fill="#22c55e">Normal</text>

      {/* Measurements */}
      <rect x="345" y="68"  width="76" height="26" rx="3" fill="none" stroke="#1e2a38" strokeWidth="0.8"/>
      <text x="383" y="79"  textAnchor="middle" fontSize="9" fill="#4a6070">Top oil</text>
      <text x="383" y="90"  textAnchor="middle" fontSize="10" fill="#22c55e" fontWeight="500">
        {electrical ? (electrical.load_pct > 0 ? '—' : '—') : '—'}
      </text>

      <rect x="345" y="104" width="76" height="26" rx="3" fill="none" stroke="#1e2a38" strokeWidth="0.8"/>
      <text x="383" y="115" textAnchor="middle" fontSize="9" fill="#4a6070">LV voltage</text>
      <text x="383" y="126" textAnchor="middle" fontSize="10" fill="#38bdf8" fontWeight="500">
        {electrical?.V_R ?? '—'} V
      </text>

      <rect x="345" y="140" width="76" height="26" rx="3" fill="none" stroke="#1e2a38" strokeWidth="0.8"/>
      <text x="383" y="151" textAnchor="middle" fontSize="9" fill="#4a6070">LV current</text>
      <text x="383" y="162" textAnchor="middle" fontSize="10" fill="#38bdf8" fontWeight="500">
        {electrical?.I_R ?? '—'} A
      </text>

      {/* OLTC */}
      <rect x="430" y="68" width="72" height="26" rx="3" fill="none" stroke="#1e2a38" strokeWidth="0.8" strokeDasharray="3 2"/>
      <text x="466" y="79"  textAnchor="middle" fontSize="9" fill="#4a6070">OLTC tap</text>
      <text x="466" y="90"  textAnchor="middle" fontSize="10" fill="#f59e0b">±0 nom</text>
    </svg>
  );
}

function TrendChart({ history, field, color, label, unit, refLines = [] }) {
  if (!history?.length) return (
    <div style={{ height:120, display:'flex', alignItems:'center', justifyContent:'center', color:'#2a3a4a', fontSize:11 }}>
      Awaiting data...
    </div>
  );

  const data = history.map((h, i) => ({
    i,
    v: h[field],
    t: new Date(h.ts).toLocaleTimeString('en-IN', { hour12:false, timeZone:'Asia/Kolkata' }),
  }));

  return (
    <ResponsiveContainer width="100%" height={110}>
      <AreaChart data={data} margin={{ top:4, right:4, bottom:0, left:0 }}>
        <defs>
          <linearGradient id={`grad-${field}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%"  stopColor={color} stopOpacity={0.25}/>
            <stop offset="95%" stopColor={color} stopOpacity={0}/>
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e2a38" />
        {refLines.map(r => (
          <ReferenceLine key={r.val} y={r.val} stroke={r.color} strokeDasharray="4 2" strokeWidth={0.8}/>
        ))}
        <XAxis dataKey="t" tick={false} axisLine={false} tickLine={false}/>
        <YAxis tick={{ fontSize:9, fill:'#4a6070' }} axisLine={false} tickLine={false} width={32}/>
        <Tooltip
          contentStyle={{ background:'#111720', border:'1px solid #1e2a38', borderRadius:4, fontSize:11 }}
          labelStyle={{ color:'#4a6070' }}
          formatter={v => [`${v} ${unit}`, label]}
        />
        <Area type="monotone" dataKey="v" stroke={color} strokeWidth={1.5} fill={`url(#grad-${field})`} dot={false} isAnimationActive={false}/>
      </AreaChart>
    </ResponsiveContainer>
  );
}

function PhaseTable({ electrical }) {
  if (!electrical) return null;
  const phases = [
    { ph:'R', V: electrical.V_R, I: electrical.I_R },
    { ph:'Y', V: electrical.V_Y, I: electrical.I_Y },
    { ph:'B', V: electrical.V_B, I: electrical.I_B },
  ];
  const vColor = v => v > 440 ? 'var(--alarm)' : v < 360 ? 'var(--alarm)' : 'var(--ok)';
  const iColor = i => i > 1587 ? 'var(--alarm)' : 'var(--ok)';

  return (
    <table className="data-table" style={{ marginTop:8 }}>
      <thead>
        <tr><th>Phase</th><th>Voltage (V)</th><th>Current (A)</th><th>Status</th></tr>
      </thead>
      <tbody>
        {phases.map(p => (
          <tr key={p.ph}>
            <td style={{ color:'var(--blue)', fontWeight:500 }}>{p.ph}</td>
            <td style={{ color: vColor(p.V) }}>{p.V}</td>
            <td style={{ color: iColor(p.I) }}>{p.I}</td>
            <td>
              <span className={clss('tag', p.V < 360 || p.V > 440 ? 'tag-alarm' : p.I > 1587 ? 'tag-warn' : 'tag-ok')}>
                {p.V < 360 || p.V > 440 ? 'fault' : p.I > 1587 ? 'overload' : 'normal'}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ── Sensor components ─────────────────────────────────────────────

function SensorKpi({ label, value, unit, color }) {
  return (
    <div style={{
      background: '#0b0f14', border: '1px solid #1e2a38', borderRadius: 4,
      padding: '10px 14px', flex: 1,
    }}>
      <div style={{ fontSize: 10, color: '#4a6070', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>
        {label}
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
        <span style={{ fontSize: 22, fontWeight: 600, color, fontFamily: 'JetBrains Mono, monospace' }}>{value}</span>
        <span style={{ fontSize: 11, color: '#4a6070' }}>{unit}</span>
      </div>
    </div>
  );
}

function SensorDualChart({ history }) {
  if (!history?.length) return (
    <div style={{ height: 160, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2a3a4a', fontSize: 11 }}>
      Awaiting sensor data...
    </div>
  );

  const data = history.map((h) => ({
    t: new Date(h.ts).toLocaleTimeString('en-IN', { hour12: false, timeZone: 'Asia/Kolkata' }),
    temperature: h.temperature,
    humidity: h.humidity,
  }));

  return (
    <ResponsiveContainer width="100%" height={160}>
      <AreaChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id="grad-temp" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%"  stopColor="#ef4444" stopOpacity={0.3}/>
            <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
          </linearGradient>
          <linearGradient id="grad-hum" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%"  stopColor="#38bdf8" stopOpacity={0.3}/>
            <stop offset="95%" stopColor="#38bdf8" stopOpacity={0}/>
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e2a38" />
        <XAxis dataKey="t" tick={false} axisLine={false} tickLine={false} />
        <YAxis yAxisId="temp" orientation="left"  tick={{ fontSize: 9, fill: '#4a6070' }} axisLine={false} tickLine={false} width={30} domain={['auto', 'auto']} unit="°C"/>
        <YAxis yAxisId="hum"  orientation="right" tick={{ fontSize: 9, fill: '#4a6070' }} axisLine={false} tickLine={false} width={32} domain={[0, 100]} unit="%"/>
        <Tooltip
          contentStyle={{ background: '#111720', border: '1px solid #1e2a38', borderRadius: 4, fontSize: 11 }}
          labelStyle={{ color: '#4a6070' }}
        />
        <Legend wrapperStyle={{ fontSize: 10, color: '#4a6070' }} />
        <Area yAxisId="temp" type="monotone" dataKey="temperature" name="Temp (°C)"    stroke="#ef4444" strokeWidth={1.5} fill="url(#grad-temp)" dot={false} isAnimationActive={false}/>
        <Area yAxisId="hum"  type="monotone" dataKey="humidity"    name="Humidity (%)" stroke="#38bdf8" strokeWidth={1.5} fill="url(#grad-hum)"  dot={false} isAnimationActive={false}/>
      </AreaChart>
    </ResponsiveContainer>
  );
}

function SensorRelayLog({ history }) {
  if (!history?.length) return (
    <div style={{ fontSize: 11, color: '#4a6070', padding: '8px 0' }}>No data yet</div>
  );

  const recent = [...history].reverse().slice(0, 8);
  return (
    <table className="data-table" style={{ marginTop: 4 }}>
      <thead>
        <tr><th>Time</th><th>Temp</th><th>Humidity</th><th>Relay</th></tr>
      </thead>
      <tbody>
        {recent.map((r) => (
          <tr key={r.id}>
            <td style={{ color: '#4a6070' }}>
              {new Date(r.ts).toLocaleTimeString('en-IN', { hour12: false, timeZone: 'Asia/Kolkata' })}
            </td>
            <td style={{ color: r.temperature > 45 ? 'var(--alarm)' : r.temperature > 35 ? 'var(--warn)' : 'var(--ok)' }}>
              {r.temperature} °C
            </td>
            <td style={{ color: r.humidity > 85 ? 'var(--alarm)' : r.humidity > 70 ? 'var(--warn)' : 'var(--blue)' }}>
              {r.humidity} %
            </td>
            <td>
              <span className={clss('tag', r.relayStatus === 'ON' ? 'tag-warn' : 'tag-ok')}>
                {r.relayStatus}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function LoadingScreen() {
  return (
    <div style={{
      position:'fixed', inset:0, background:'#0b0f14',
      display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center',
      gap:16, zIndex:100,
    }}>
      <div className="font-display" style={{ fontSize:22, color:'#38bdf8', letterSpacing:'0.1em' }}>
        SmartGrid TMS
      </div>
      <div style={{ fontSize:11, color:'#4a6070' }}>Connecting to Smart Transformer Network...</div>
      <div style={{ display:'flex', gap:6, marginTop:8 }}>
        {[0,1,2,3,4].map(i => (
          <div key={i} style={{
            width:6, height:6, borderRadius:'50%', background:'#38bdf8',
            animation:`pulse 1.2s ease-in-out ${i*0.18}s infinite`,
            opacity:0.3,
          }}/>
        ))}
      </div>
    </div>
  );
}

// ── Main Dashboard ───────────────────────────────────────────────
export default function Dashboard() {
  const [data, setData] = useState(null);
  const [history, setHistory] = useState([]);
  const [scenario, setScenario] = useState('normal');
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [updateCount, setUpdateCount] = useState(0);
  const [sensorHistory, setSensorHistory] = useState([]);
  const [sensorConnected, setSensorConnected] = useState(false);
  const now = useNow();
  const pollRef = useRef(null);
  const esRef = useRef(null);

  const fetchData = useCallback(async (sc) => {
    try {
      const r = await fetch(`/api/data?scenario=${sc}&history=1`);
      if (!r.ok) throw new Error('API error');
      const d = await r.json();
      setData(d);
      if (d.history?.length) setHistory(d.history);
      setConnected(true);
      setLoading(false);
      setUpdateCount(n => n + 1);
    } catch {
      setConnected(false);
    }
  }, []);

  // Initial fetch + polling
  useEffect(() => {
    fetchData(scenario);
    pollRef.current = setInterval(() => fetchData(scenario), POLL_MS);
    return () => clearInterval(pollRef.current);
  }, [scenario, fetchData]);

  // SSE — real-time sensor stream from ESP8266
  useEffect(() => {
    const es = new EventSource('/api/sensor-stream');
    esRef.current = es;

    es.onopen = () => setSensorConnected(true);
    es.onerror = () => setSensorConnected(false);

    es.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        if (msg.type === 'history') {
          setSensorHistory(msg.data);
          if (msg.data.length) setSensorConnected(true);
        } else if (msg.type === 'reading') {
          setSensorConnected(true);
          setSensorHistory(prev => {
            const next = [...prev, msg.data];
            if (next.length > 100) next.shift();
            return next;
          });
        }
      } catch { /* ignore malformed frames */ }
    };

    return () => es.close();
  }, []);

  if (loading) return <LoadingScreen />;

  const th  = data?.thermal      ?? {};
  const el  = data?.electrical   ?? {};
  const mo  = data?.moisture     ?? {};
  const pr  = data?.protection   ?? {};
  const rel = data?.relays       ?? {};
  const alm = pr.level ?? 0;

  const kpiRow1 = [
    { label:'Top oil temp',    value: th.T_oil_top ?? '--', unit:'°C', status: th.T_oil_top >= 95 ? 'alarm' : th.T_oil_top >= 75 ? 'warn' : 'ok', limitText:'Limit 95°C' },
    { label:'Winding hotspot', value: th.T_winding ?? '--', unit:'°C', status: th.T_winding >= 110 ? 'alarm' : th.T_winding >= 88 ? 'warn' : 'ok', limitText:'Limit 110°C' },
    { label:'LV bus voltage',  value: el.V_R ?? '--', unit:'V', status: (el.V_R < 360 || el.V_R > 440) && el.V_R > 0 ? 'alarm' : 'blue', limitText:'Nom 400V' },
    { label:'Load current',    value: el.I_R ?? '--', unit:'A', status: el.I_R >= 1587 ? 'warn' : 'blue', limitText:`Rated ${1443}A` },
    { label:'Active power',    value: el.P_kW ?? '--', unit:'kW', status:'ok', sub:`S = ${el.S_kVA ?? '--'} kVA` },
    { label:'Efficiency',      value: el.efficiency ?? '--', unit:'%', status:'ok', limitText:'IEC 60076' },
    { label:'Oil moisture',    value: mo.W_ppm ?? '--', unit:'ppm', status: mo.W_ppm >= 30 ? 'alarm' : mo.W_ppm >= 15 ? 'warn' : 'teal', limitText:'Warn 15 ppm' },
    { label:'Alarm state',     value: alarmLabel(alm), unit:'', status: alarmClass(alm), sub: pr.alarms?.length ? `${pr.alarms.length} active` : 'All nominal' },
  ];

  return (
    <>
      <Head>
        <title>SmartGrid TMS – 33kV/0.4kV Transformer Monitoring</title>
      </Head>

      <div style={{ position:'relative', zIndex:1, minHeight:'100vh' }}>
        <TopBar data={data} scenario={scenario} setScenario={setScenario} now={now} connected={connected} />

        <main style={{ padding:'10px 12px', display:'flex', flexDirection:'column', gap:10 }}>

          {/* ── KPI row ── */}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(8,minmax(0,1fr))', gap:8 }}>
            {kpiRow1.map(k => <KpiTile key={k.label} {...k} />)}
          </div>

          {/* ── Row 2: Mimic + Alarm + Relay ── */}
          <div style={{ display:'grid', gridTemplateColumns:'1fr 340px 220px', gap:8 }}>

            {/* Mimic */}
            <div className="scada-panel" style={{ padding:'12px' }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
                <span className="label">Single-line mimic — 33 kV transformer bay</span>
                <span className={clss('tag', pr.trip_relay ? 'tag-alarm' : 'tag-ok')}>
                  {pr.trip_relay ? 'DE-ENERGISED' : 'ENERGISED'}
                </span>
              </div>
              <MimicDiagram relays={rel} electrical={el} />
              <div style={{ display:'flex', gap:12, marginTop:10, flexWrap:'wrap' }}>
                {[
                  { l:'Load factor', v:`${el.load_pct}%`, c: el.load_pct > 110 ? 'var(--alarm)' : el.load_pct > 90 ? 'var(--warn)' : 'var(--ok)' },
                  { l:'Power factor', v: el.PF, c:'var(--blue)' },
                  { l:'HV current',  v:`${el.I_HV} A`, c:'var(--blue)' },
                  { l:'Freq',        v:'50.00 Hz', c:'var(--ok)' },
                  { l:'OLTC tap',    v:`${data?.OLTC?.tap ?? 0} (${data?.OLTC?.tap === 0 ? 'nom' : data?.OLTC?.tap > 0 ? '+'+data?.OLTC?.tap*2.5+'%' : data?.OLTC?.tap*2.5+'%'})`, c:'var(--warn)' },
                  { l:'FAA aging',   v:`${th.FAA}×`, c: th.FAA > 2 ? 'var(--alarm)' : 'var(--ok)' },
                ].map(x => (
                  <div key={x.l} style={{ flex:'0 0 auto' }}>
                    <div className="label">{x.l}</div>
                    <div style={{ fontSize:13, fontWeight:500, color:x.c }}>{x.v}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Alarm panel */}
            <div className="scada-panel" style={{ padding:'12px' }}>
              <div className="label" style={{ marginBottom:8 }}>Active alarms</div>
              <AlarmPanel alarms={pr.alarms} protection={pr} />
              <div style={{ marginTop:12 }}>
                <div className="label" style={{ marginBottom:6 }}>Thermal limits</div>
                <BarRow label="Top oil" value={th.T_oil_top} max={95}  warn={79} alarm={90} unit="°C"/>
                <BarRow label="Winding" value={th.T_winding} max={110} warn={80} alarm={89} unit="°C"/>
                <BarRow label="Moisture" value={mo.W_ppm}   max={30}  warn={50} alarm={80} unit=" ppm"/>
                <BarRow label="Load"    value={el.load_pct} max={150} warn={67} alarm={77} unit="%"/>
              </div>
            </div>

            {/* Right sidebar */}
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              <div className="scada-panel" style={{ padding:'12px' }}>
                <div className="label" style={{ marginBottom:8 }}>Protection status</div>
                <RelayGrid relays={rel} />
              </div>
              <div className="scada-panel" style={{ padding:'12px' }}>
                <div className="label" style={{ marginBottom:8 }}>Equipment</div>
                {[
                  ['Asset ID',   'TXF-033-001'],
                  ['Rating',     '1 MVA'],
                  ['Vector grp', 'Dyn11'],
                  ['Cooling',    'ONAN'],
                  ['Run hours',  '14,882 h'],
                  ['Life remain',`${th.life_pct ?? '--'}%`],
                ].map(([k, v]) => (
                  <div key={k} style={{ display:'flex', justifyContent:'space-between', padding:'4px 0', borderBottom:'1px solid #1e2a38' }}>
                    <span style={{ fontSize:10, color:'#4a6070' }}>{k}</span>
                    <span style={{ fontSize:11, color:'#b8d0e0' }}>{v}</span>
                  </div>
                ))}
              </div>
              <div className="scada-panel" style={{ padding:'12px' }}>
                <div className="label" style={{ marginBottom:8 }}>ThingSpeak IoT</div>
                {[
                  ['Ch.1 Thermal', 'Online'],
                  ['Ch.2 Elec.',   'Online'],
                  ['Update #',     updateCount],
                  ['FAA (aging)',  `${th.FAA}×`],
                ].map(([k, v]) => (
                  <div key={k} style={{ display:'flex', justifyContent:'space-between', padding:'4px 0', borderBottom:'1px solid #1e2a38' }}>
                    <span style={{ fontSize:10, color:'#4a6070' }}>{k}</span>
                    <span style={{ fontSize:11, color: k === 'FAA (aging)' && th.FAA > 2 ? 'var(--warn)' : 'var(--ok)' }}>{v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ── Row 3: Trend charts ── */}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,minmax(0,1fr))', gap:8 }}>
            <div className="scada-panel" style={{ padding:'12px' }}>
              <div className="label" style={{ marginBottom:6 }}>Temperature trends</div>
              <TrendChart history={history} field="T_oil_top" color="#ef4444" label="Top oil" unit="°C"
                refLines={[{val:75,color:'#f59e0b'},{val:95,color:'#ef4444'}]}/>
            </div>
            <div className="scada-panel" style={{ padding:'12px' }}>
              <div className="label" style={{ marginBottom:6 }}>LV bus voltage</div>
              <TrendChart history={history} field="V_R" color="#38bdf8" label="V_R" unit="V"
                refLines={[{val:360,color:'#f59e0b'},{val:440,color:'#ef4444'}]}/>
            </div>
            <div className="scada-panel" style={{ padding:'12px' }}>
              <div className="label" style={{ marginBottom:6 }}>Load current · 3-phase</div>
              <TrendChart history={history} field="I_R" color="#22c55e" label="I_R" unit="A"
                refLines={[{val:1587,color:'#f59e0b'},{val:2165,color:'#ef4444'}]}/>
            </div>
          </div>

          {/* ── Row 4: Phase table + Power + Moisture ── */}
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:8 }}>
            <div className="scada-panel" style={{ padding:'12px' }}>
              <div className="label" style={{ marginBottom:6 }}>3-Phase electrical</div>
              <PhaseTable electrical={el} />
            </div>
            <div className="scada-panel" style={{ padding:'12px' }}>
              <div className="label" style={{ marginBottom:8 }}>Power & losses</div>
              {[
                ['Active power',   `${el.P_kW} kW`],
                ['Reactive power', `${el.Q_kVAR} kVAR`],
                ['Apparent power', `${el.S_kVA} kVA`],
                ['Power factor',   el.PF],
                ['Efficiency',     `${el.efficiency}%`],
                ['No-load loss',   '1.2 kW (fixed)'],
                ['Cu loss (est.)', `${((el.load_pct/100)**2 * 12).toFixed(1)} kW`],
              ].map(([k,v]) => (
                <div key={k} style={{ display:'flex', justifyContent:'space-between', padding:'4px 0', borderBottom:'1px solid rgba(30,42,56,0.5)' }}>
                  <span style={{ fontSize:10, color:'#4a6070' }}>{k}</span>
                  <span style={{ fontSize:11, color:'#b8d0e0' }}>{v}</span>
                </div>
              ))}
            </div>
            <div className="scada-panel" style={{ padding:'12px' }}>
              <div className="label" style={{ marginBottom:8 }}>Oil quality & moisture</div>
              {[
                ['Oil moisture',    `${mo.W_ppm} ppm`, mo.W_ppm >= 15 ? 'var(--warn)' : 'var(--ok)'],
                ['Moisture status', mo.status?.toUpperCase() ?? '--', mo.status === 'ok' ? 'var(--ok)' : 'var(--warn)'],
                ['Top oil temp',    `${th.T_oil_top} °C`, 'var(--scada-text)'],
                ['Hot-spot temp',   `${th.T_hotspot} °C`, th.T_hotspot > 98 ? 'var(--alarm)' : 'var(--scada-text)'],
                ['FAA aging',       `${th.FAA}×`, th.FAA > 2 ? 'var(--warn)' : 'var(--ok)'],
                ['Life consumed',   `${th.AILL_h} h`, 'var(--scada-text)'],
                ['Life remaining',  `${th.life_pct}%`, th.life_pct < 50 ? 'var(--warn)' : 'var(--ok)'],
              ].map(([k, v, c]) => (
                <div key={k} style={{ display:'flex', justifyContent:'space-between', padding:'4px 0', borderBottom:'1px solid rgba(30,42,56,0.5)' }}>
                  <span style={{ fontSize:10, color:'#4a6070' }}>{k}</span>
                  <span style={{ fontSize:11, color: c ?? 'var(--scada-text)' }}>{v}</span>
                </div>
              ))}
            </div>
          </div>

          {/* ── Row 5: Live DHT Sensor Feed ── */}
          {(() => {
            const latest = sensorHistory[sensorHistory.length - 1] ?? null;
            const tempColor = latest?.temperature > 45 ? 'var(--alarm)' : latest?.temperature > 35 ? 'var(--warn)' : 'var(--ok)';
            const humColor  = latest?.humidity > 85 ? 'var(--alarm)' : latest?.humidity > 70 ? 'var(--warn)' : 'var(--blue)';
            return (
              <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr 340px', gap: 8 }}>

                {/* Current readings */}
                <div className="scada-panel" style={{ padding: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                    <span className="label">DHT Sensor · ESP8266</span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <span className={clss('dot', sensorConnected ? 'ok' : 'alarm')} />
                      <span style={{ fontSize: 9, color: '#4a6070' }}>
                        {sensorConnected ? 'Live' : 'Waiting'}
                      </span>
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                    <SensorKpi label="Temperature" value={latest?.temperature ?? '--'} unit="°C" color={tempColor} />
                    <SensorKpi label="Humidity"    value={latest?.humidity    ?? '--'} unit="%"  color={humColor}  />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 10px', background: '#0b0f14', border: '1px solid #1e2a38', borderRadius: 4 }}>
                    <span style={{ fontSize: 10, color: '#4a6070' }}>Relay status</span>
                    <span className={clss('tag', latest?.relayStatus === 'ON' ? 'tag-warn' : 'tag-ok')}>
                      {latest?.relayStatus ?? '--'}
                    </span>
                  </div>
                  {latest && (
                    <div style={{ fontSize: 9, color: '#2a3a4a', marginTop: 6, textAlign: 'right' }}>
                      Last update: {new Date(latest.ts).toLocaleTimeString('en-IN', { hour12: false, timeZone: 'Asia/Kolkata' })} IST
                    </div>
                  )}
                  <div style={{ marginTop: 10, padding: '6px 8px', background: '#0b0f14', border: '1px solid #1e2a38', borderRadius: 4 }}>
                    <div style={{ fontSize: 9, color: '#4a6070', marginBottom: 4 }}>POST endpoint (ESP8266)</div>
                    <div style={{ fontSize: 9, color: '#38bdf8', fontFamily: 'JetBrains Mono, monospace', wordBreak: 'break-all' }}>
                      /api/sensor-data
                    </div>
                  </div>
                </div>

                {/* Trend chart — temp + humidity */}
                <div className="scada-panel" style={{ padding: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span className="label">Temperature & Humidity trends</span>
                    <span style={{ fontSize: 10, color: '#4a6070' }}>{sensorHistory.length} readings</span>
                  </div>
                  <SensorDualChart history={sensorHistory} />
                </div>

                {/* Reading log */}
                <div className="scada-panel" style={{ padding: '12px' }}>
                  <div className="label" style={{ marginBottom: 8 }}>Recent readings</div>
                  <SensorRelayLog history={sensorHistory} />
                </div>

              </div>
            );
          })()}

          {/* ── Footer ── */}
          <div style={{ textAlign:'center', fontSize:10, color:'#2a3a4a', padding:'8px 0', borderTop:'1px solid #1e2a38', letterSpacing:'0.08em' }}>
            IEC 60076-1/2/7 · IEEE C57.91 · IEC 61850 · ThingSpeak MQTT · SmartGrid TMS v1.0 · Poll #{updateCount} · {now}
          </div>

        </main>
      </div>
    </>
  );
}
