// Temperature logic: receives actions from the dashboard and replies with the full state
// Topics: convert | save | reset | clear | delete | init
const r2 = n => Math.round(n * 100) / 100;

function convert(value, unit) {
    if (value === null || value === undefined || value === '' || isNaN(Number(value))) {
        return { status: 'idle' };
    }
    const v = Number(value);

    // 1) any input -> Celsius
    let c;
    if (unit === 'F')      c = (v - 32) * 5 / 9;
    else if (unit === 'K') c = v - 273.15;
    else                   c = v;

    // 2) physical check: nothing is colder than absolute zero
    if (c < -273.15 - 1e-9) {
        return { status: 'error', message: 'Temperature is below absolute zero (−273.15 °C / 0 K).' };
    }

    // 3) Celsius -> Fahrenheit and Kelvin
    return { status: 'ok', input: r2(v), unit: unit, c: r2(c), f: r2(c * 9 / 5 + 32), k: r2(c + 273.15) };
}

let state   = flow.get('state')   || { value: null, unit: 'C' };
let history = flow.get('history') || [];
let notice  = null;

switch (msg.topic) {
    case 'convert':
        state = { value: msg.payload.value, unit: msg.payload.unit };
        break;

    case 'save': {
        state = { value: msg.payload.value, unit: msg.payload.unit };
        const res = convert(state.value, state.unit);
        if (res.status === 'ok') {
            history.unshift({ input: res.input, unit: res.unit, c: res.c, f: res.f, k: res.k, time: new Date().toISOString() });
            if (history.length > 50) history.length = 50;   // keep the last 50 rows
            notice = { type: 'success', text: '✓ Reading logged' };
        } else {
            notice = { type: 'error', text: res.message || 'Enter a valid temperature first' };
        }
        break;
    }

    case 'reset':
        state  = { value: null, unit: 'C' };
        notice = { type: 'info', text: 'Input cleared', reset: true };
        break;

    case 'clear':
        history = [];
        notice  = { type: 'info', text: 'History cleared' };
        break;

    case 'delete':
        history = history.filter(h => h.time !== (msg.payload && msg.payload.time));
        notice  = { type: 'info', text: 'Reading removed' };
        break;

    case 'init':
    default:
        break;
}

flow.set('state', state);
flow.set('history', history);

const result = convert(state.value, state.unit);

if (result.status === 'ok')         node.status({ fill: 'green', shape: 'dot',  text: `${result.c} °C | ${result.f} °F | ${result.k} K` });
else if (result.status === 'error') node.status({ fill: 'red',   shape: 'dot',  text: 'below absolute zero' });
else                                node.status({ fill: 'grey',  shape: 'ring', text: 'waiting for input' });

msg.payload = { state, result, history, notice };
return msg;
