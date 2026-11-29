# ThermoSense

**ThermoSense converts temperatures between Celsius, Fahrenheit and Kelvin in real time. It is built with Node-RED and FlowFuse Dashboard 2.0.**

![Node-RED](https://img.shields.io/badge/Node--RED-v5-8F0000?logo=nodered&logoColor=white)
![Dashboard](https://img.shields.io/badge/FlowFuse%20Dashboard-2.0-4b86c6)
![Vue](https://img.shields.io/badge/Vue-3-42b883?logo=vuedotjs&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A518-339933?logo=nodedotjs&logoColor=white)

![ThermoSense dashboard](docs/screenshots/2-dashboard.jpg)

▶ **Demo video:** [`docs/demo.mp4`](docs/demo.mp4) (1:14)

---

## Features

- **Real-time conversion.** Results update as you type, with a 250 ms debounce.
- **Unit selector.** Choose °C, °F or K as the input unit.
- **Quick presets.** Freezing (0 °C), Room (25 °C), Body (98.6 °F) and Boiling (100 °C).
- **Converted values panel.** Shows each scale with its formula. The row that matches the input unit is tagged.
- **Thermometer.** A vertical gauge from −40 °C to 120 °C. The fill colour and status chip change with the temperature: *Freezing, Cold, Comfortable, Hot, Extreme heat*.
- **Physical validation.** Values below absolute zero (−273.15 °C / 0 K) are rejected with an inline error and cannot be logged.
- **Reading log:**
  - **Log reading** button, or press <kbd>Enter</kbd>
  - °C trend sparkline
  - remove a single entry, or clear them all
  - **Export CSV**
- **Persistent state.** The current input and the log are stored in Node-RED context and are kept after a restart.
- **Live status bar.** Shows the Node-RED connection state and a clock.
- **Responsive layout.** Two columns on desktop and one column on mobile.

## Screenshots

| Node-RED flow | Validation |
|---|---|
| ![Flow](docs/screenshots/1-node-red-flow.jpg) | ![Validation](docs/screenshots/4-validation.jpg) |

| Hot reading |
|---|
| ![Hot](docs/screenshots/3-hot-48C.jpg) |

---

## Architecture

The UI and the logic are kept separate. The dashboard only **sends actions** and **renders the state** it gets back. All conversion, validation and storage happen in a Node-RED function node.

```mermaid
flowchart LR
    U([User / Browser]) -- clicks & typing --> UI
    subgraph Node-RED
        UI["ThermoSense UI<br/><i>ui-template · Vue</i>"] -- "action msg<br/>{topic, payload}" --> L["Temperature logic<br/><i>function node</i>"]
        L -- "full state<br/>{state, result, history, notice}" --> UI
        I["Load state on start<br/><i>inject (once)</i>"] -- "topic: init" --> L
        L <--> C[(Flow context<br/>localfilesystem)]
    end
    UI <-. Socket.IO .-> U
```

### Message protocol

**UI → logic** (`msg.topic`, `msg.payload`)

| Topic | Triggered by | Payload |
|---|---|---|
| `convert` | typing, unit change, preset | `{ value, unit }` |
| `save` | *Log reading* / <kbd>Enter</kbd> | `{ value, unit }` |
| `reset` | *Clear* | none |
| `clear` | *Clear all* | none |
| `delete` | × on a log entry | `{ time }` |
| `init` | inject node at startup | none |

**Logic → UI** (`msg.payload`)

```js
{
  state:   { value, unit },                         // current input
  result:  { status: 'ok', input, unit, c, f, k }   // or { status: 'error', message } / { status: 'idle' }
  history: [ { input, unit, c, f, k, time } ],      // newest first, max 50
  notice:  { type, text }                           // short feedback, e.g. "✓ Reading logged"
}
```

The function node always sends the **full state** back. This keeps the UI stateless. A page refresh, or a second browser tab, shows the same data straight away, because Dashboard 2.0 replays the last message to new clients.

### Conversion logic

Every input is first converted to Celsius, which is used as the common base. The result is then derived from Celsius. This needs four formulas instead of six pairwise ones:

| From → °C | °C → others |
|---|---|
| °C = (°F − 32) × 5/9 | °F = °C × 9/5 + 32 |
| °C = K − 273.15 | K = °C + 273.15 |

Results are rounded to two decimal places. The absolute-zero check uses a small tolerance (`1e-9`), so that floating-point error does not reject valid inputs such as exactly 0 K.

---

## Tech stack

| Layer | Technology |
|---|---|
| Runtime | Node.js, Node-RED v5 |
| Dashboard | `@flowfuse/node-red-dashboard` (Dashboard 2.0) |
| UI | Vue 3 single-file template inside a `ui-template` node: HTML, CSS (Grid / Flexbox), SVG |
| Transport | Socket.IO (provided by Dashboard 2.0) |
| Persistence | Node-RED flow context with `localfilesystem` storage |

---

## Getting started

### Prerequisites
- Node.js 18 or newer
- npm

### Install and run

```bash
git clone https://github.com/Uvin-Kaveesh/thermosense-node-red.git
cd thermosense-node-red
npm install
npm start
```

| | URL |
|---|---|
| Flow editor | http://localhost:1880 |
| Dashboard | http://localhost:1880/dashboard/temperature |

### Import into an existing Node-RED instance
1. Install **@flowfuse/node-red-dashboard** from *Manage palette*.
2. Go to ☰ → **Import**, select `flows.json`, then **Deploy**.
3. *(Optional)* To keep the log after a restart, enable file-based context storage in your `settings.js`:
   ```js
   contextStorage: { default: { module: "localfilesystem" } },
   ```

---

## Project structure

```
thermosense-node-red/
├── flows.json              # Node-RED flow (generated, import-ready)
├── settings.js             # Node-RED settings (file-based context storage enabled)
├── package.json
├── src/
│   ├── dashboard.vue       # Dashboard UI: template, logic and styles
│   └── logic.js            # Function node: conversion, validation, state, history
├── scripts/
│   └── build-flow.js       # Generates flows.json from /src
└── docs/
    ├── demo.mp4
    └── screenshots/
```

## Development workflow

The UI and the logic live as normal source files in `src/`, so they are easy to read, diff and review. `flows.json` is generated from them:

```bash
# edit src/dashboard.vue or src/logic.js, then:
npm run build:flow
npm start            # or re-import flows.json into a running Node-RED
```

Changes made in the Node-RED editor are saved to `flows.json` directly. If you edit the template or the function node in the editor, copy those changes back into `src/` before you run the build again.

---

## Roadmap

- [ ] Live sensor input: DS18B20 / DHT22 → ESP32 → **MQTT** → `mqtt in` node → existing logic
- [ ] Alert thresholds with email or Telegram notifications
- [ ] Long-term storage in InfluxDB and a historical chart
- [ ] Light / dark theme toggle
