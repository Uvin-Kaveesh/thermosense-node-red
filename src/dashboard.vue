<template>
  <div class="tp">
    <!-- top bar -->
    <div class="tp-top">
      <div class="tp-brand">
        <div class="tp-logo">TS</div>
        <div>
          <div class="tp-title">ThermoSense</div>
          <div class="tp-tag">Temperature conversion console</div>
        </div>
      </div>
      <div class="tp-top-r">
        <span class="tp-live" :class="{ on: loaded }"><i></i>{{ loaded ? 'Node-RED connected' : 'Connecting…' }}</span>
        <span class="tp-clock">{{ clock }}</span>
      </div>
    </div>

    <div class="tp-grid">
      <!-- LEFT column -->
      <div class="tp-col">
        <div class="tp-panel">
          <div class="tp-ph">Input</div>

          <div class="tp-seg">
            <button v-for="u in units" :key="u.v" :class="{ act: unit === u.v }" @click="setUnit(u.v)">{{ u.t }}</button>
          </div>

          <div class="tp-num" :class="{ bad: isError }">
            <input type="number" step="any" v-model="value" @input="onInput" @keyup.enter="save" placeholder="0.00" />
            <span class="tp-suffix">{{ unitSym(unit) }}</span>
          </div>
          <div class="tp-err" v-if="isError">⚠ {{ result.message }}</div>
          <div class="tp-hint" v-else>Type a value. Press <b>Enter</b> to log it</div>

          <div class="tp-presets">
            <span>Presets:</span>
            <button v-for="p in presets" :key="p.l" @click="preset(p)">{{ p.l }}</button>
          </div>

          <div class="tp-btns">
            <button class="tp-b tp-b-main" :disabled="!ok" @click="save">＋ Log reading</button>
            <button class="tp-b" @click="reset">Clear</button>
          </div>
          <div class="tp-toast" v-if="notice && notice.type !== 'error'">{{ notice.text }}</div>
        </div>

        <div class="tp-panel tp-thermo-panel">
          <div class="tp-ph">Thermometer <span class="tp-chip" :style="{ color: level.color, borderColor: level.color }">{{ level.label }}</span></div>
          <div class="tp-thermo">
            <div class="tp-scale">
              <span v-for="m in marks" :key="m" :style="{ bottom: pct(m) + '%' }">{{ m }}°</span>
            </div>
            <div class="tp-tube">
              <div class="tp-fill" :style="{ height: (ok ? fillPct : 0) + '%', background: level.color }"></div>
              <div class="tp-tick" v-for="m in marks" :key="'t' + m" :style="{ bottom: pct(m) + '%' }"></div>
            </div>
            <div class="tp-read">
              <div class="tp-read-v">{{ ok ? result.c.toFixed(1) : '--' }}<small>°C</small></div>
              <div class="tp-read-l">{{ rangeText }}</div>
            </div>
          </div>
          <div class="tp-bulb" :style="{ background: ok ? level.color : '#1f2023' }"></div>
        </div>
      </div>

      <!-- RIGHT column -->
      <div class="tp-col">
        <div class="tp-panel">
          <div class="tp-ph">Converted values</div>
          <div class="tp-res" v-for="r in rows" :key="r.key" :class="r.key">
            <div class="tp-res-l">
              <div class="tp-res-n">{{ r.name }} <em v-if="ok && unit === r.u">input</em></div>
              <div class="tp-res-f">{{ r.formula }}</div>
            </div>
            <div class="tp-res-v">{{ ok ? result[r.key].toFixed(2) : '—' }}<span>{{ r.sym }}</span></div>
          </div>
        </div>

        <div class="tp-panel">
          <div class="tp-ph">
            Reading log <span class="tp-count">{{ history.length }}</span>
            <div class="tp-ph-r">
              <button class="tp-link" :disabled="!history.length" @click="exportCsv">Export CSV</button>
              <button class="tp-link danger" :disabled="!history.length" @click="clearHistory">Clear all</button>
            </div>
          </div>

          <div class="tp-spark" v-if="history.length > 1">
            <svg viewBox="0 0 300 70" preserveAspectRatio="none">
              <polyline :points="sparkPoints" fill="none" stroke="#5b93cf" stroke-width="2" vector-effect="non-scaling-stroke" />
            </svg>
            <div class="tp-spark-l"><span>°C trend (oldest → newest)</span><span>{{ sparkMin }}° … {{ sparkMax }}°</span></div>
          </div>

          <div class="tp-log">
            <div class="tp-log-i" v-for="(h, i) in history" :key="h.time">
              <span class="tp-dot" :class="'d-' + h.unit"></span>
              <div class="tp-log-m">
                <div><b>{{ h.input.toFixed(2) }} {{ unitSym(h.unit) }}</b>
                  <span class="tp-arrow">→</span>
                  <span class="c">{{ h.c.toFixed(2) }}°C</span> ·
                  <span class="f">{{ h.f.toFixed(2) }}°F</span> ·
                  <span class="k">{{ h.k.toFixed(2) }}K</span></div>
                <div class="tp-log-t">{{ when(h.time) }}</div>
              </div>
              <button class="tp-x" title="Remove" @click="remove(h.time)">×</button>
            </div>
            <div class="tp-empty" v-if="!history.length">No readings logged yet</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  data() {
    return {
      value: '', unit: 'C', result: { status: 'idle' }, history: [], notice: null,
      timer: null, loaded: false, clock: '', clockTimer: null,
      units: [{ v: 'C', t: '°C  Celsius' }, { v: 'F', t: '°F  Fahrenheit' }, { v: 'K', t: 'K  Kelvin' }],
      presets: [{ l: 'Freezing', v: 0, u: 'C' }, { l: 'Room', v: 25, u: 'C' }, { l: 'Body', v: 98.6, u: 'F' }, { l: 'Boiling', v: 100, u: 'C' }],
      marks: [-40, -20, 0, 20, 40, 60, 80, 100, 120],
      rows: [
        { key: 'c', u: 'C', name: 'Celsius', sym: '°C', formula: '°C = (°F − 32) × 5/9' },
        { key: 'f', u: 'F', name: 'Fahrenheit', sym: '°F', formula: '°F = °C × 9/5 + 32' },
        { key: 'k', u: 'K', name: 'Kelvin', sym: 'K', formula: 'K = °C + 273.15' }
      ]
    }
  },
  computed: {
    ok() { return this.result && this.result.status === 'ok' },
    isError() { return this.result && this.result.status === 'error' },
    fillPct() { return Math.min(100, Math.max(2, this.pct(this.result.c))) },
    level() {
      if (!this.ok) return { label: 'No data', color: '#7d8189' }
      const c = this.result.c
      if (c < 0) return { label: 'Freezing', color: '#5b93cf' }
      if (c < 15) return { label: 'Cold', color: '#4fa3b0' }
      if (c < 30) return { label: 'Comfortable', color: '#6aa776' }
      if (c < 50) return { label: 'Hot', color: '#d9874f' }
      return { label: 'Extreme heat', color: '#e0625a' }
    },
    rangeText() {
      if (this.isError) return 'invalid reading'
      if (!this.ok) return 'waiting for input'
      if (this.result.c < -40) return 'below scale (−40 °C)'
      if (this.result.c > 120) return 'above scale (120 °C)'
      return 'scale −40 °C … 120 °C'
    },
    sparkSeries() { return this.history.slice().reverse().map(h => h.c) },
    sparkMin() { return Math.min(...this.sparkSeries).toFixed(1) },
    sparkMax() { return Math.max(...this.sparkSeries).toFixed(1) },
    sparkPoints() {
      const s = this.sparkSeries, min = Math.min(...s), max = Math.max(...s), span = (max - min) || 1
      return s.map((v, i) => `${(i / (s.length - 1)) * 300},${62 - ((v - min) / span) * 54}`).join(' ')
    }
  },
  watch: {
    msg: function (m) { this.apply(m) }
  },
  mounted() {
    if (this.msg) this.apply(this.msg)
    this.tick(); this.clockTimer = setInterval(this.tick, 1000)
  },
  unmounted() { clearInterval(this.clockTimer) },
  methods: {
    apply(m) {
      if (!m || !m.payload || !m.payload.result) return
      const p = m.payload
      this.result = p.result
      this.history = p.history || []
      this.notice = p.notice || null
      // only overwrite the input on first load or after "Clear", so replies never fight with typing
      if (!this.loaded || (p.notice && p.notice.type === 'info' && p.notice.reset)) {
        this.value = (p.state && p.state.value !== null && p.state.value !== undefined) ? p.state.value : ''
        this.unit = (p.state && p.state.unit) || 'C'
        this.loaded = true
      }
    },
    tick() { this.clock = new Date().toLocaleTimeString('en-GB') },
    onInput() { clearTimeout(this.timer); this.timer = setTimeout(this.convertNow, 250) },
    convertNow() { this.send({ topic: 'convert', payload: { value: this.value, unit: this.unit } }) },
    setUnit(u) { this.unit = u; this.convertNow() },
    preset(p) { this.value = p.v; this.unit = p.u; this.convertNow() },
    save() { clearTimeout(this.timer); this.send({ topic: 'save', payload: { value: this.value, unit: this.unit } }) },
    reset() { this.send({ topic: 'reset' }) },
    clearHistory() { this.send({ topic: 'clear' }) },
    remove(time) { this.send({ topic: 'delete', payload: { time } }) },
    unitSym(u) { return u === 'K' ? 'K' : '°' + u },
    pct(c) { return (c + 40) / 160 * 100 },
    when(t) { return new Date(t).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' }) },
    exportCsv() {
      const rows = [['time', 'input', 'unit', 'celsius', 'fahrenheit', 'kelvin']]
        .concat(this.history.map(h => [h.time, h.input, h.unit, h.c, h.f, h.k]))
      const blob = new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob); a.download = 'temperature-log.csv'; a.click()
      URL.revokeObjectURL(a.href)
    }
  }
}
</script>

<style>
.tp { --bg: #1c1d20; --panel: #26272b; --line: #393b40; --soft: #2e3034; --field: #1f2023; --txt: #e4e5e7; --mut: #9a9ea6; --acc: #4b86c6;
  --cC: #5b93cf; --cF: #d9874f; --cK: #6aa776; --bad: #e0625a;
  font-family: "Segoe UI", Roboto, Arial, sans-serif; color: var(--txt); background: var(--bg);
  border: 1px solid #2c2e32; border-radius: 8px; min-height: calc(100vh - 28px); box-sizing: border-box; overflow: hidden; }
.tp * { box-sizing: border-box; }
.tp-top { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;
  background: #4a4d52; border-bottom: 1px solid #3a3c40; padding: 12px 20px; }
.tp-brand { display: flex; align-items: center; gap: 12px; }
.tp-logo { width: 36px; height: 36px; border-radius: 8px; display: grid; place-items: center; font-size: 13px; font-weight: 700; background: var(--acc); color: #fff; }
.tp-title { font-size: 17px; font-weight: 600; color: #fff; }
.tp-tag { font-size: 12px; color: #c9ccd1; }
.tp-top-r { display: flex; align-items: center; gap: 16px; }
.tp-live { font-size: 12px; color: #e4e5e7; display: flex; align-items: center; gap: 6px; background: #3f4247; border: 1px solid #5a5d63; padding: 4px 10px; border-radius: 6px; }
.tp-live i { width: 8px; height: 8px; border-radius: 50%; background: #7d8189; }
.tp-live.on i { background: #6aa776; }
.tp-clock { font-family: Consolas, "Courier New", monospace; font-size: 14px; color: #fff; }
.tp-grid { display: grid; grid-template-columns: minmax(300px, 5fr) 7fr; gap: 20px; padding: 20px; }
.tp-col { display: flex; flex-direction: column; gap: 20px; }
.tp-panel { background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 18px 20px; position: relative; }
.tp-ph { font-size: 15px; font-weight: 600; color: var(--txt); margin-bottom: 14px; display: flex; align-items: center; gap: 10px; }
.tp-ph-r { margin-left: auto; display: flex; gap: 6px; }
.tp-seg { display: grid; grid-template-columns: repeat(3, 1fr); background: var(--field); border: 1px solid var(--line); border-radius: 6px; padding: 3px; gap: 3px; }
.tp-seg button { border: 0; background: transparent; color: var(--mut); padding: 8px 4px; border-radius: 4px; font-size: 13px; font-weight: 500; cursor: pointer; white-space: pre; }
.tp-seg button:hover { color: var(--txt); }
.tp-seg button.act { background: #3a3d42; color: #fff; font-weight: 600; }
.tp-num { display: flex; align-items: center; margin-top: 14px; border: 1px solid #45484e; border-radius: 6px; background: var(--field); padding: 0 14px; }
.tp-num:focus-within { border-color: var(--acc); }
.tp-num.bad { border-color: var(--bad); }
.tp-num input { flex: 1; min-width: 0; background: transparent; border: 0; outline: none; color: var(--txt); font-size: 30px; padding: 6px 0; font-family: inherit; }
.tp-num input::placeholder { color: #55585e; }
.tp-num input::-webkit-outer-spin-button, .tp-num input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.tp-num input[type=number] { -moz-appearance: textfield; appearance: textfield; }
.tp-suffix { font-size: 18px; color: var(--mut); }
.tp-err { color: var(--bad); font-size: 13px; margin-top: 6px; }
.tp-hint { color: var(--mut); font-size: 12px; margin-top: 6px; }
.tp-presets { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 12px; font-size: 12px; color: var(--mut); }
.tp-presets button { background: var(--soft); border: 1px solid var(--line); color: var(--txt); border-radius: 6px; padding: 4px 10px; font-size: 12px; cursor: pointer; }
.tp-presets button:hover { border-color: #5a5d63; background: #34363b; }
.tp-btns { display: flex; gap: 8px; margin-top: 16px; }
.tp-b { border: 1px solid #45484e; background: var(--soft); color: var(--txt); border-radius: 6px; padding: 9px 16px; font-size: 14px; font-weight: 500; cursor: pointer; }
.tp-b:hover:not(:disabled) { background: #34363b; }
.tp-b-main { flex: 1; background: var(--acc); border-color: var(--acc); color: #fff; font-weight: 600; }
.tp-b-main:hover:not(:disabled) { background: #3f75b0; }
.tp-b:disabled { opacity: .45; cursor: not-allowed; }
.tp-toast { margin-top: 8px; font-size: 12px; color: #6aa776; }
.tp-chip { margin-left: auto; font-size: 12px; font-weight: 600; border: 1px solid; border-radius: 12px; padding: 1px 10px; background: transparent; }
.tp-thermo-panel { padding-bottom: 54px; }
.tp-thermo { display: flex; align-items: stretch; gap: 14px; height: 230px; padding-left: 4px; }
.tp-scale { position: relative; width: 34px; font-size: 11px; color: var(--mut); }
.tp-scale span { position: absolute; right: 0; transform: translateY(50%); }
.tp-tube { position: relative; width: 22px; border-radius: 11px 11px 0 0; background: var(--field); border: 1px solid #45484e; border-bottom: 0; overflow: hidden; }
.tp-fill { position: absolute; left: 3px; right: 3px; bottom: 0; border-radius: 8px 8px 0 0; transition: height .5s ease; }
.tp-tick { position: absolute; left: 0; width: 7px; height: 1px; background: #55585e; }
.tp-bulb { position: absolute; left: 63px; bottom: 16px; width: 40px; height: 40px; border-radius: 50%; border: 1px solid #45484e; transition: background .5s; }
.tp-read { flex: 1; display: flex; flex-direction: column; justify-content: center; align-items: center; }
.tp-read-v { font-size: 46px; font-weight: 600; line-height: 1; color: var(--txt); }
.tp-read-v small { font-size: 18px; color: var(--mut); margin-left: 4px; font-weight: 400; }
.tp-read-l { margin-top: 10px; font-size: 12px; color: var(--mut); }
.tp-res { display: flex; justify-content: space-between; align-items: center; padding: 12px 14px; border: 1px solid var(--line); border-radius: 6px; margin-bottom: 10px; background: var(--soft); }
.tp-res:last-child { margin-bottom: 0; }
.tp-res-l { display: flex; flex-direction: column; padding-left: 12px; border-left: 3px solid; }
.tp-res.c .tp-res-l { border-color: var(--cC); } .tp-res.f .tp-res-l { border-color: var(--cF); } .tp-res.k .tp-res-l { border-color: var(--cK); }
.tp-res-n { font-weight: 600; font-size: 15px; }
.tp-res-n em { font-style: normal; font-size: 11px; color: #c9d6e6; background: #34404e; border-radius: 4px; padding: 1px 6px; margin-left: 6px; font-weight: 500; }
.tp-res-f { font-size: 12px; color: var(--mut); margin-top: 3px; }
.tp-res-v { font-size: 28px; font-weight: 600; font-variant-numeric: tabular-nums; color: #f1f2f3; }
.tp-res-v span { font-size: 15px; color: var(--mut); margin-left: 4px; font-weight: 400; }
.tp-count { background: var(--soft); border: 1px solid var(--line); color: var(--mut); border-radius: 10px; padding: 0 8px; font-size: 12px; font-weight: 500; }
.tp-link { background: var(--soft); border: 1px solid #45484e; color: var(--txt); font-size: 12px; border-radius: 6px; padding: 4px 10px; cursor: pointer; font-weight: 500; }
.tp-link:hover:not(:disabled) { background: #34363b; }
.tp-link.danger { color: var(--bad); }
.tp-link:disabled { opacity: .45; cursor: not-allowed; }
.tp-spark { border: 1px solid var(--line); border-radius: 6px; padding: 8px 10px 6px; margin-bottom: 10px; background: var(--field); }
.tp-spark svg { width: 100%; height: 70px; display: block; }
.tp-spark-l { display: flex; justify-content: space-between; font-size: 11px; color: var(--mut); margin-top: 4px; }
.tp-log { max-height: 290px; overflow-y: auto; }
.tp-log::-webkit-scrollbar { width: 8px; } .tp-log::-webkit-scrollbar-thumb { background: #45484e; border-radius: 4px; }
.tp-log-i { display: flex; align-items: center; gap: 10px; padding: 9px 2px; border-bottom: 1px solid #323439; font-size: 13px; }
.tp-log-i:last-child { border-bottom: 0; }
.tp-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; }
.d-C { background: var(--cC); } .d-F { background: var(--cF); } .d-K { background: var(--cK); }
.tp-log-m { flex: 1; }
.tp-arrow { color: var(--mut); margin: 0 6px; }
.tp-log-m .c, .tp-log-m .f, .tp-log-m .k { color: #c3c6cb; }
.tp-log-t { font-size: 11px; color: var(--mut); margin-top: 2px; }
.tp-x { background: transparent; border: 0; color: #7d8189; font-size: 17px; cursor: pointer; padding: 0 6px; }
.tp-x:hover { color: var(--bad); }
.tp-empty { text-align: center; color: var(--mut); padding: 20px; font-size: 13px; }
@media (max-width: 820px) { .tp-grid { grid-template-columns: 1fr; } }
</style>
