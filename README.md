# SmartGrid TMS — 33 kV / 0.4 kV Smart Transformer Monitoring System

Industrial SCADA dashboard for real-time monitoring of a 33 kV/0.4 kV, 1 MVA smart transformer. Built with Next.js, Recharts, and a physics-accurate simulation engine implementing IEC 60076-7, IEEE C57.91, and Fickian moisture diffusion models.

---

## Quick start (local)

```bash
npm install
npm run dev
# → http://localhost:3000/dashboard
```

## Deploy to Vercel (one command)

```bash
npm install -g vercel
vercel --prod
```

The app deploys to Vercel free tier. The `/api/data` endpoint auto-handles CORS.

---

## Project structure

```
smartgrid-tms/
├── lib/
│   └── transformerEngine.js   ← Physics simulation engine
├── pages/
│   ├── _app.js
│   ├── _document.js
│   ├── index.js               ← Redirects to /dashboard
│   ├── dashboard.js           ← Full SCADA HMI
│   └── api/
│       ├── data.js            ← Main data endpoint
│       ├── history.js         ← Time-series history
│       └── scenario.js        ← Scenario control
├── styles/
│   └── globals.css            ← SCADA dark theme + animations
├── vercel.json
├── tailwind.config.js
└── next.config.js
```

---

## API endpoints

### GET /api/data
Returns a complete transformer snapshot.

**Query params:**
- `scenario` — `normal | overload | undervolt | moisture | trip`
- `history=1` — also return ring-buffer history array

**Response:**
```json
{
  "meta": { "assetId": "TXF-033-001", "substation": "SS-ODISHA-33", ... },
  "thermal": {
    "T_oil_top": 62.4, "T_oil_bot": 48.1, "T_winding": 74.2,
    "T_hotspot": 136.6, "T_ambient": 35,
    "FAA": 0.82, "AILL_h": 0.0034, "life_pct": 99.998
  },
  "moisture": { "W_ppm": 6.1, "status": "ok" },
  "electrical": {
    "V_R": 401, "V_Y": 400, "V_B": 402,
    "I_R": 856, "I_Y": 851, "I_B": 860,
    "I_HV": 10.4, "S_kVA": 596, "P_kW": 524, "Q_kVAR": 357,
    "PF": 0.88, "efficiency": 98.4, "load_pct": 59.3
  },
  "protection": {
    "level": 0, "label": "Normal", "alarms": [],
    "trip_relay": false, "fan_relay": false,
    "OLTC_cmd": 0
  },
  "relays": { "HV_VCB": "CLOSED", "LV_MCCB": "CLOSED", ... },
  "OLTC": { "tap": 0, "cmd": 0, "stepPct": 2.5, "range": [-2, 2] }
}
```

### GET /api/history
Returns the last 120 data points (30 minutes at 15 s intervals).

### GET /api/scenario
Lists available scenarios.

### POST /api/scenario
Body: `{ "scenario": "overload" }` — switch active scenario.

---

## Simulation scenarios

| Scenario | Load | Notes |
|----------|------|-------|
| `normal` | 75% | All parameters nominal |
| `overload` | 115% | Thermal alarm, forced cooling, OLTC tap-down |
| `undervolt` | 70% | 338V bus, OLTC tap-up commanded |
| `moisture` | 80% | Oil moisture 18.8 ppm — warning |
| `trip` | 135% | Winding 114°C — LV breaker tripped |

---

## Physics models

### Thermal (IEC 60076-7 exponential, ONAN)
```
dT_o/dt = (dOR·K^2n − ΔT_o) / τ_o    [dOR=60K, n=0.8, τ_o=9000s]
dT_w/dt = (dHR·K^2m − ΔT_w) / τ_w    [dHR=23K, m=1.0, τ_w=420s]
```

### Aging (IEEE C57.91 Arrhenius)
```
FAA = exp( B × (1/θ_rated − 1/(θ_h + 273)) )   [B=15000K, θ_rated=98°C]
AILL = ∫ FAA · dt   [Normal life = 200,000 h]
```

### Moisture (Fickian lumped diffusion)
```
dW/dt = (W_sat(T) − W) / τ_moist
W_sat(T) = W_sat0 × exp(0.02 × (T − 70))   [τ_moist = 28800 s]
```

---

## Standards compliance

- IEC 60076-1/2/7 — Power transformer design and thermal model
- IEEE C57.91 — Loading guide and hot-spot calculation
- IEC 61850 — Communication architecture (GOOSE, MMS)
- IEC 60422 — Oil moisture alarm thresholds
- IS 2026 / IS 335 — Indian standards references

---

## License
MIT — Free for educational and commercial use.
