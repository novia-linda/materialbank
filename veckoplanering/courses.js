import { state } from './state.js';
import { $, editable, kindOf, option, role } from './ui.js';
import { assertPrivate, github, read } from './storage.js';
import { repo } from './core/github.js';
import { parseWeek } from './core/dates.js';

function courseChoices() {
  const found = new Map();
  for (const c of [...(state.courseCache || []), ...(state.data?.blocks || []).flatMap(regCourses), ...state.whole.flatMap(regCourses)]) {
    if (c.code && c.name && !c.code.startsWith('work:') && c.code !== 'custom') found.set(c.code, c);
  }
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name, 'sv') || a.code.localeCompare(b.code));
}
function fillCourses(value = $('logCourse').value) {
  const choices = courseChoices();
  const categories = $('meetingCategory'),
    previous = categories.value;
  categories.replaceChildren(option('other', 'Övrigt'), option('private', 'Privat'), ...choices.map(c => option('course:' + c.code, c.name)));
  if ([...categories.options].some(o => o.value === previous)) categories.value = previous;
  $('logCourse').replaceChildren(option('', 'Välj kurs …'), ...choices.map(c => option(c.code, c.name === c.code ? c.name : c.name + ' · ' + c.code)), option('custom', 'Annan kurs …'));
  if ([...$('logCourse').options].some(o => o.value === value)) $('logCourse').value = value;
}
function syncCourseFields(fetch = true) {
  const show = $('meetingCategoryField').hidden && $('logType').value === 'course',
    custom = show && $('logCourse').value === 'custom';
  $('courseFields').hidden = !show;
  $('customCourseField').hidden = !custom;
  $('logCourse').required = show;
  $('customCourse').required = custom;
  if (fetch && show) void loadCourses();
}
async function loadCourses() {
  if (state.courseCache || state.loadedTable) {
    fillCourses();
    return;
  }
  if (!state.token || state.courseFetch) return;
  const key = state.token;
  const job = (async () => {
    $('courseNote').textContent = 'Hämtar kurser från veckorna …';
    try {
      await assertPrivate();
      const head = await github(repo + '/commits/main');
      if (!/^[a-f0-9]{40}$/i.test(head.sha)) throw Error();
      const entries = await github(repo + '/contents/veckoplanering/veckor?ref=' + head.sha);
      const keys = entries.filter(f => f.type === 'file').map(f => f.name.replace(/\.json$/, '')).filter(parseWeek).slice(-90);
      let next = 0;
      const found = new Map();
      await Promise.all(Array.from({
        length: Math.min(5, keys.length)
      }, async () => {
        while (next < keys.length && key === state.token) {
          try {
            const x = await read(keys[next++], head.sha);
            for (const c of x.doc.blocks.flatMap(regCourses)) found.set(c.code, c);
          } catch {}
        }
      }));
      if (key === state.token) {
        state.courseCache = [...found.values()];
        fillCourses();
        $('courseNote').textContent = 'Välj Annan kurs om du inte hittar din kurs.';
      }
    } catch {
      if (key === state.token) $('courseNote').textContent = 'Kurser från den här veckan visas. Använd Annan kurs vid behov.';
    }
  })();
  state.courseFetch = job;
  await job;
  if (job === state.courseFetch) state.courseFetch = null;
}
const regTypes = {
  lesson: 'Lektion',
  deadline: 'Deadline',
  exam: 'Examination',
  booking: 'Annat bokat',
  plan: 'Planering',
  grade: 'Rättning',
  log: 'Loggad tid'
};
function regType(b) {
  if (b.category === 'deadline' || b.recordType === 'Deadline') return 'deadline';
  if (b.recordType === 'Undervisning') return 'lesson';
  if (b.recordType === 'Examination') return 'exam';
  const r = role(b);
  return r === 'logged' ? 'log' : r === 'planned' ? kindOf(b) === 'grading' ? 'grade' : 'plan' : 'booking';
}
function regCourses(b) {
  if (Array.isArray(b.courses)) return b.courses.filter(x => typeof x?.code === 'string' && typeof x?.name === 'string');
  if (typeof b.courseCode === 'string' && b.courseCode) return b.courseCode.split(';').map(code => ({
    code: code.trim(),
    name: code.trim()
  })).filter(c => c.code);
  if (editable(b) && b.category !== 'other') return [{
    code: 'work:' + b.title,
    name: b.title
  }];
  return [];
}
function safeNotion(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && ['app.notion.com', 'www.notion.so', 'notion.so'].includes(u.hostname) ? u.href : '';
  } catch {
    return '';
  }
}
const regTime = b => b.start ? b.end ? b.start + '–' + b.end : b.start : b.dueTime || '';
const dateTimeKey = b => b.date + 'T' + (b.start || b.dueTime || '');

export { courseChoices, dateTimeKey, fillCourses, loadCourses, regCourses, regTime, regType, regTypes, safeNotion, syncCourseFields };
