import { state } from './state.js';
import { minutes } from './core/dates.js';

const $ = id => document.getElementById(id),
  node = (tag, cls, txt) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  };
const labels = {
  booked: 'Bokat',
  ai: 'Kursutveckling',
  design: 'Material och projekt',
  digi: 'Digimentor',
  admin: 'Admin',
  deadline: 'Deadline',
  other: 'Övrigt'
};
const weekdays = ['Måndag', 'Tisdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lördag', 'Söndag'];
function status(s, error = false) {
  $('status').textContent = s;
  $('status').classList.toggle('error', error);
  if ($('githubDialog').open) $('githubMessage').textContent = s;
}
function lock(b) {
  state.busy = b;
  for (const id of ['prev', 'next', 'show', 'week', 'reload', 'disconnect', 'save', 'token', 'done', 'comment', 'close', 'timeMode', 'meetingMode', 'meetingCategory', 'meetingName', 'logOpen', 'logClose', 'logDay', 'logStart', 'logEnd', 'logType', 'logComment', 'logSave', 'editKind', 'editDay', 'editStart', 'editEnd', 'modeInbox','modeWeek', 'modeTable', 'modeGold', 'modeGrade', 'gradeClose', 'gradeSave', 'gradeGroup', 'gradeSubmitted', 'gradeMarked', 'gradeEstimate', 'gradePlanDate', 'gradePlanTime', 'gradePlanClear', 'gradeNote', 'gradeDone', 'weekPick', 'lowerPick', 'lowerPrev', 'lowerNext', 'weekToday', 'prevMonth', 'nextMonth', 'githubOpen', 'closeGithub', 'logCourse', 'logWork', 'customCourse', 'logTaskPlus', 'editTaskPlus', 'emptyLog', 'quickTodoClose', 'quickTodoText', 'quickTodoSave']) $(id).disabled = b;
  $('connect').querySelector('button').disabled = b;
  for (const el of document.querySelectorAll('.taskInputRow input,.taskInputRow button')) el.disabled = b;
}
const category = b => Object.hasOwn(labels, b.category) ? b.category : 'other';
function role(b) {
  if (category(b) === 'deadline' || !b.start) return 'due';
  if (b.origin === 'log') return 'logged';
  if (category(b) === 'booked' || b.source === 'Peppi') return 'fixed';
  return 'planned';
}
const roles = {
  fixed: 'Bokat',
  planned: 'Planerad arbetstid',
  due: 'Deadline',
  logged: 'Loggad tid'
};
const editable = b => b.category !== 'buffer' && role(b) === 'planned';
const kindOf = b => b.workKind === 'grading' ? 'grading' : 'plan';
const workLabels = {
  plan: 'Planering',
  grading: 'Rättning'
};
const isCourseLog = b => b?.origin === 'log' && ['plan', 'grading'].includes(b.workKind);
const duration = b => minutes(b.end) - minutes(b.start);
function workIcon(kind) {
  const e = node('span', 'workIcon', kind === 'grading' ? '☑' : '✎');
  e.setAttribute('aria-hidden', 'true');
  return e;
}
const labelOf = k => typeof state.data?.categoryLabels?.[k] === 'string' ? state.data.categoryLabels[k] : labels[k];
function option(value, label = value) {
  const o = node('option', '', label);
  o.value = value;
  return o;
}

export { $, category, duration, editable, isCourseLog, kindOf, labelOf, labels, lock, node, option, role, roles, status, weekdays, workIcon, workLabels };
