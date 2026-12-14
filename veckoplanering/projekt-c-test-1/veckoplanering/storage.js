import { api, commitFiles, decodeFile, repo, retrieve, shaOK, taskPath, verifyPrivate } from './core/github.js';
import { state } from './state.js';
import { dateRange, dayMs, iso, minutes, parseWeek } from './core/dates.js';
import { overlap } from './placement.js';
import { assertPlan } from './core/tasks.js';

const github = (url, method, body) => api(url, state.token, method, body);
const assertPrivate = () => verifyPrivate(state.token);
const weekPath = key => 'veckoplanering/veckor/' + key + '.json';
const urlOf = key => repo + '/contents/' + weekPath(key);
async function readTodo(ref) {
  const {
    data: doc,
    sha
  } = await retrieve(state.token, ref);
  return {
    doc,
    sha
  };
}
function valid(doc, key) {
  const p = parseWeek(key),
    ds = Array.from({
      length: 7
    }, (_, i) => iso(new Date(p.start + i * dayMs))),
    ids = new Set();
  const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if (doc?.schemaVersion !== 1 || doc.week !== key || doc.monday !== ds[0] || doc.timezone !== 'Europe/Helsinki' || !Array.isArray(doc.blocks) || doc.blocks.length > 500) throw new Error('Veckofilen följer inte appens format.');
  for (const b of doc.blocks) {
    const startOk = typeof b?.start === 'string' && time.test(b.start),
      endOk = typeof b?.end === 'string' && (time.test(b.end) || b.end === '24:00');
    if (!b || typeof b.id !== 'string' || !b.id || ids.has(b.id) || !ds.includes(b.date) || typeof b.title !== 'string' || !(b.start == null && b.end == null || startOk && endOk && minutes(b.start) < minutes(b.end))) throw new Error('Ett block i veckofilen har fel datum, tider eller ID.');
    ids.add(b.id);
  }
  return doc;
}
async function read(key, ref = 'main') {
  const file = await github(urlOf(key) + '?ref=' + encodeURIComponent(ref));
  return {
    sha: file.sha,
    doc: valid(decodeFile(file), key)
  };
}
function explain(e, stage) {
  if (e.code === 401) return 'Nyckeln är ogiltig eller har gått ut. Anslut med en giltig PAT.';
  if (e.code === 403) return stage === 'save' ? 'GitHub nekade skrivning. Kontrollera att nyckeln har Contents: Read and write.' : 'GitHub nekade åtkomst. Kontrollera nyckelns repobehörighet.';
  if (e.code === 404 && stage === 'access') return 'GitHub hittade inte det privata repot. Kontrollera att nyckeln har åtkomst till rätt repo.';
  if (e.code === 404 && stage === 'save') return 'Veckofilen kunde inte sparas. Kontrollera skrivbehörigheten och hämta senaste versionen.';
  if (e.name === 'TypeError' || e.name === 'TimeoutError') return 'Ingen kontakt med GitHub. Kontrollera nätet och försök igen.';
  return e.message || 'Ett fel uppstod.';
}
async function readWeekForLog(ref = 'main') {
  try {
    return await read(state.current, ref);
  } catch (e) {
    if (e.code !== 404 || state.missingWeek !== state.current) throw e;
    const p = parseWeek(state.current);
    return {
      doc: {
        schemaVersion: 1,
        week: state.current,
        monday: dateRange(p)[0],
        timezone: 'Europe/Helsinki',
        blocks: []
      },
      sha: null
    };
  }
}
async function saveBlockAndTasks(block, tasks, {
  addBlock,
  patch = {},
  base = null
}) {
  await assertPrivate();
  for (let k = 0; k < 3; k++) {
    const head = await github(repo + '/git/ref/heads/main');
    if (!shaOK(head.object?.sha)) throw Error('Kunde inte fastställa den privata huvudgrenen.');
    const parent = head.object.sha;
    const [commit, week, todo] = await Promise.all([github(repo + '/git/commits/' + parent), readWeekForLog(parent), readTodo(parent)]);
    if (!shaOK(commit.tree?.sha)) throw Error('Kunde inte läsa den privata huvudgrenen.');
    if (addBlock) {
      if (overlap(week.doc.blocks, block.date, minutes(block.start), minutes(block.end))) throw Error('Tiden överlappar ett annat block. Välj en ledig tid.');
      week.doc.blocks.push(block);
    } else {
      const existing = week.doc.blocks.find(x => x.id === block.id && x.date === block.date && x.origin === 'log');
      if (!existing) throw Error('Blocket finns inte längre på samma datum. Hämta senaste veckan.');
      for (const [key, value] of Object.entries(patch)) {
        const remote = key === 'done' ? !!existing.done : existing.comment || '';
        if (remote !== base[key] && remote !== value) throw Error('Blocket ändrades på en annan enhet. Hämta senaste veckan och försök igen.');
        existing[key] = value;
      }
    }
    valid(week.doc, state.current);
    const next = assertPlan({
      ...todo.doc,
      tasks: [...todo.doc.tasks, ...tasks]
    });
    const files = [[taskPath, next]];
    if (addBlock || Object.keys(patch).length) files.push([weekPath(state.current), week.doc]);
    try {
      await commitFiles(state.token, parent, commit.tree.sha, files, 'Spara tidsblock och Guldstigen');
      return {
        week: week.doc,
        todo: next
      };
    } catch (e) {
      if (k === 2 || ![409, 422].includes(e.code)) throw e;
      const headNow = await github(repo + '/git/ref/heads/main');
      if (headNow.object?.sha === parent) throw e;
    }
  }
}

export { assertPrivate, explain, github, read, readTodo, readWeekForLog, saveBlockAndTasks, urlOf, valid, weekPath };
