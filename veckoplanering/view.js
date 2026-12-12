import { state } from './state.js';
import { $ } from './ui.js';

function syncView() {
  const table = state.mode === 'table',
    gold = state.mode === 'gold',
    week = state.mode === 'week',
    grade = state.mode === 'grade';
  for (const [id, pressed] of [['modeWeek', week], ['modeTable', table], ['modeGold', gold], ['modeGrade', grade]]) $(id).setAttribute('aria-pressed', String(pressed));
  $('weekControls').hidden = !week;
  $('weekFooter').hidden = !week || !state.token;
  $('plan').hidden = !week || !state.data;
  $('weekExtras').hidden = !week || !state.data;
  $('tableView').hidden = !table || !state.token;
  $('gradeView').hidden = !grade || !state.token;
  $('empty').hidden = gold || (table || grade ? !!state.token : !!state.data);
  $('emptyLog').hidden = !week || !!state.data || !state.token || state.missingWeek !== state.current;
  $('goldView').hidden = !gold;
  $('goldSync').hidden = table || grade;
  $('todoOnly').hidden = !week || !!state.data || !state.todoDoc;
  if (gold && !$('goldFrame').hasAttribute('src')) $('goldFrame').src = '../guldstigen/?embed=1';
}

export { syncView };
