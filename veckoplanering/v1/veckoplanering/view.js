import { syncWeekMenu } from './week-menu.js';
import { state } from './state.js';
import { $ } from './ui.js';

function syncView() {
  const inbox=state.mode==='inbox',table = state.mode === 'table',
    gold = state.mode === 'gold',
    week = state.mode === 'week',
    grade = state.mode === 'grade';
  for (const [id, pressed] of [['modeWeek', week], ['modeTable', table], ['modeGold', gold], ['modeGrade', grade],['modeInbox',inbox]]) $(id).setAttribute('aria-pressed', String(pressed));
  syncWeekMenu();
  $('weekFooter').hidden = !week || !state.token;
  $('plan').hidden = !week || !state.data;
  $('weekExtras').hidden = !week || !state.data;
  $('tableView').hidden = !table || !state.token;
  $('gradeView').hidden = !grade || !state.token;
  $('inboxView').hidden=!inbox||!state.token;
  $('empty').hidden = gold || (table || grade || inbox ? !!state.token : !!state.data);
  $('emptyLog').hidden = !week || !!state.data || !state.token || state.missingWeek !== state.current;
  $('goldView').hidden = !gold;
  $('goldSync').hidden = table || grade || inbox;
  $('todoOnly').hidden = !week || !!state.data || !state.todoDoc;
  if (gold && state.token && !$('goldFrame').hasAttribute('src')) $('goldFrame').src = '../guldstigen/?embed=1';
}

export { syncView };
