import { state } from './state.js';

// Both layouts consume the same state, including weeks without a plan.
let renderCompact;
let selectedWeek;

export function canLog() {
  return !state.busy && !!state.token && (!!state.data || state.missingWeek === state.current);
}

export function attachWeekMenu(render) {
  renderCompact = render;
  syncWeekMenu();
}

export function syncWeekMenu(key = selectedWeek ?? state.current) {
  selectedWeek = key;
  const visible = state.mode === 'week';
  const disabled = state.busy;
  const logDisabled = !canLog();
  document.getElementById('weekControls').hidden = !visible;
  for (const id of ['prev', 'next', 'lowerPrev', 'lowerNext', 'weekToday', 'weekPick', 'lowerPick']) {
    document.getElementById(id).disabled = disabled;
  }
  for (const id of ['logOpen', 'emptyLog']) document.getElementById(id).disabled = logDisabled;
  renderCompact?.({ key, visible, disabled, logDisabled });
}
