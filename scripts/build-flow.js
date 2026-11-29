#!/usr/bin/env node
/**
 * Builds flows.json from the readable sources in /src.
 *   src/dashboard.vue -> ui-template node (the dashboard UI)
 *   src/logic.js      -> function node (conversion + state)
 * Usage: npm run build:flow   (then restart Node-RED or re-import the flow)
 */
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'src');
const out = process.argv[2] || path.join(__dirname, '..', 'flows.json');
const vue = fs.readFileSync(path.join(dir, 'dashboard.vue'), 'utf8');
const logic = fs.readFileSync(path.join(dir, 'logic.js'), 'utf8');

const flow = [
  { id: 'tab_temp', type: 'tab', label: 'Temperature Converter', disabled: false,
    info: 'Temperature conversion dashboard (°C / °F / K) built with Node-RED + Dashboard 2.0.\n\nThe ui-template is the UI. It sends actions (convert / save / reset / clear / delete) to the function node, which does the conversion, keeps the history in flow context and sends the full state back to the UI.' },

  { id: 'ui_base', type: 'ui-base', name: 'Temperature Dashboard', path: '/dashboard',
    includeClientData: true, acceptsClientConfig: ['ui-notification', 'ui-control'],
    showPathInSidebar: false, navigationStyle: 'none', titleBarStyle: 'hidden' },
  { id: 'ui_theme', type: 'ui-theme', name: 'Dark Theme',
    colors: { surface: '#4a4d52', primary: '#4b86c6', bgPage: '#141517', groupBg: '#141517', groupOutline: '#141517' },
    sizes: { density: 'default', pagePadding: '14px', groupGap: '0px', groupBorderRadius: '8px', widgetGap: '0px' } },
  { id: 'ui_page', type: 'ui-page', name: 'Temperature Converter', ui: 'ui_base', path: '/temperature',
    icon: 'thermometer', layout: 'grid', theme: 'ui_theme', order: 1, className: '', visible: 'true', disabled: 'false' },
  { id: 'grp_main', type: 'ui-group', name: 'Converter', page: 'ui_page', width: '12', height: '1', order: 1,
    showTitle: false, className: '', visible: 'true', disabled: 'false', groupType: 'default' },

  { id: 'cmt_info', type: 'comment', z: 'tab_temp', name: 'ThermoSense: UI sends actions -> logic converts, stores log, replies with state',
    info: '', x: 330, y: 60, wires: [] },

  { id: 'inj_init', type: 'inject', z: 'tab_temp', name: 'Load state on start',
    props: [{ p: 'topic', vt: 'str' }], repeat: '', crontab: '', once: true, onceDelay: '0.5',
    topic: 'init', x: 170, y: 220, wires: [['fn_logic']] },

  { id: 'tpl_ui', type: 'ui-template', z: 'tab_temp', group: 'grp_main', page: '', ui: '',
    name: 'ThermoSense UI', order: 1, width: '0', height: '0', head: '', format: vue,
    storeOutMessages: true, passthru: false, resendOnRefresh: true, templateScope: 'local', className: '',
    x: 200, y: 140, wires: [['fn_logic', 'dbg_actions']] },

  { id: 'fn_logic', type: 'function', z: 'tab_temp', name: 'Temperature logic', func: logic,
    outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [],
    x: 460, y: 180, wires: [['tpl_ui']] },

  { id: 'dbg_actions', type: 'debug', z: 'tab_temp', name: 'UI actions', active: false, tosidebar: true,
    console: false, tostatus: false, complete: 'true', targetType: 'full', statusVal: '', statusType: 'auto',
    x: 450, y: 100, wires: [] }
];

fs.writeFileSync(out, JSON.stringify(flow, null, 2));
console.log('flows.json written:', out);
