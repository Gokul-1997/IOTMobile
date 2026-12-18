const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function load(file, resolve) {
  const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', 'src', file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React }
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(resolve, module, module.exports);
  return module.exports;
}
const classification = load('screens/alarms/alarmClassification.ts');
const { alarmPriority, alarmCategory } = classification;

test('controller priorities match ingestion and unfamiliar values are explicit', () => {
  for (const raw of ['CRITICAL', ' fatal ', 'emergency']) assert.equal(alarmPriority(raw), 'Critical');
  for (const raw of ['INFO', 'information', 'INFORMATIONAL', 'low', 'Message']) assert.equal(alarmPriority(raw), 'Information');
  for (const raw of ['NORMAL', 'WARNING', 'NON_CRITICAL', 'HIGH', 'MEDIUM', 'MAJOR', 'MINOR']) {
    assert.equal(alarmPriority(raw), 'Non-critical');
  }
  for (const raw of [null, undefined, '', ' ', 'P7']) assert.equal(alarmPriority(raw), 'Unknown');
});

test('controller wording identifies a category before generic or missing codes', () => {
  for (const [message, category] of [
    ['AIR PRESSURE LOW', 'Air pressure'], ['M06 TIMEOUT ALARM', 'Tool changer'],
    ['ARM TO CLAMP-M6 TIMEOUT', 'Tool changer'], ['ATC CYCLE INTERRUPTED', 'Tool changer'],
    ['Door open', 'Safety interlock'], ['e-stop', 'Emergency stop'], ['(Y)+ OVERTRAVEL', 'Overtravel'],
    ['UNSPECIFIED', 'Unclassified'], ['system status', 'Unclassified'],
  ]) assert.equal(alarmCategory({ alarm_code: 'EX1046', message }), category);
  assert.equal(alarmCategory({ alarm_type: 'EMERGENCY_STOP', message: 'spindle', alarm_code: 'SV0001' }), 'Emergency stop');
  for (const [prefix, category] of [['sv', 'Servo'], ['SP', 'Spindle'], ['OH', 'Overheating'], ['OT', 'Overtravel']]) {
    assert.equal(alarmCategory({ alarm_code: prefix + '0401', message: null }), category);
  }
  assert.equal(alarmCategory({}), 'Unclassified');
});

// Render the real screen callbacks with a local API and inspect the generated cards.
function screen(canResolve = true) {
  const state = [], calls = [], effects = [];
  let cursor;
  const react = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useState(initial) {
      const i = cursor++;
      if (!(i in state)) state[i] = initial;
      return [state[i], v => { state[i] = typeof v === 'function' ? v(state[i]) : v; }];
    },
    useRef(initial) { const i = cursor++; return state[i] ??= { current: initial }; },
    useCallback: fn => fn,
    useEffect: fn => effects.push(fn),
  };
  const components = new Proxy({}, { get: (_, key) => key });
  const { AlarmsScreen } = load('screens/alarms/AlarmsScreen.tsx', name => {
    if (name === 'react') return react;
    if (name === './alarmClassification') return classification;
    if (name === '../../api/latestRequest') return load('api/latestRequest.ts');
    if (name === '../../api/alarms') return { getAlarms: async params => {
      calls.push(params);
      return { data: [], pagination: { page: 1, total: 0, totalPages: 0 } };
    } };
    if (name === '../../auth/permissions') return { SCREEN_PERMISSION: { resolveAlarm: 'resolve' }, hasPermission: (_, p) => p !== 'resolve' || canResolve };
    if (name === '../../store/authStore') return { useAuthStore: () => ({}) };
    if (name === '@react-navigation/native') return { useIsFocused: () => true };
    if (name === '../../hooks/useAppActive') return { useAppActive: () => true };
    if (name === '../../theme/ThemeProvider') return { useTheme: () => ({ spacing: {}, colors: {}, radius: {}, weight: {}, shadow: {} }) };
    if (name === 'react-native' || name.startsWith('../../components/') || name === '@expo/vector-icons/Ionicons') return components;
    throw Error('Unexpected import ' + name);
  });
  const render = () => { cursor = 0; return AlarmsScreen().children[0].props; };
  return { render, calls, async fetch() {
    render();
    const cleanup = effects.pop()();
    await new Promise(resolve => setImmediate(resolve));
    cleanup();
    return calls.at(-1);
  } };
}

function nodes(node) {
  return node?.children ? [node, ...node.children.flat().flatMap(nodes)] : [node];
}

test('each list sends exactly one state filter, and Critical only applies before pagination', async () => {
  const f = screen();
  const header = nodes(f.render().ListHeaderComponent);
  const filter = header.find(n => n?.type === 'StatusFilter').props;
  assert.deepEqual(await f.fetch(), { page: 1, limit: 20, active: true });
  header.find(n => n?.props?.accessibilityRole === 'switch').props.onPress();
  for (const [view, params] of [['active', { active: true }], ['cleared', { active: false }],
    ['open', { is_resolved: false }], ['resolved', { is_resolved: true }]]) {
    filter.onChange(view);
    assert.deepEqual(await f.fetch(), { page: 1, limit: 20, severity: 'CRITICAL', ...params });
  }
});

test('an active record can be resolved and a cleared record can still need review', () => {
  const item = { id: 5, alarm_code: 'EX1027', message: 'M06 TIMEOUT ALARM', severity: 'FATAL',
    started_at: '2026-05-01T01:00:00Z', ended_at: null, is_resolved: true, resolved_by_name: 'Operator' };
  const card = (canResolve) => nodes(screen(canResolve).render().renderItem({ item }));
  const text = tree => tree.filter(n => typeof n === 'string').join(' ');
  const resolveButton = tree => tree.some(n => n?.props?.label === 'Resolve');
  const active = card(true);
  assert.match(text(active), /Critical.*Tool changer.*FATAL.*EX1027.*M06 TIMEOUT ALARM.*Active since.*Resolved by Operator/);
  assert.equal(resolveButton(active), false);
  Object.assign(item, { severity: 'P7', is_resolved: false, ended_at: '2026-05-01T01:05:00Z' });
  const cleared = card(true);
  assert.match(text(cleared), /Unknown priority.*P7.*Cleared.*6:35 am.*lasted 5m.*Unresolved/);
  assert.equal(resolveButton(cleared), true);
  assert.equal(resolveButton(card(false)), false);
});
