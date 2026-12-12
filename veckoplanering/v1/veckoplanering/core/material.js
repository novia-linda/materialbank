import { planChange, assertPlan } from './tasks.js';
import { validPlanDate } from './dates.js';
export const locations = {
  Notion: 'N',
  GitHub: 'G',
  'GitHub privat': 'G⁺',
  SharePoint: 'S',
  OneDrive: 'O',
  Moodle: 'M',
  ChatGPT: 'C',
  Webb: '↗'
};
export const statuses = ['Utkast', 'Granska', 'Färdigt', 'Publicerat', 'Ersatt'];
export const tabs = {
  inbox: 'Nytt',
  action: 'Åtgärd',
  recent: 'Senaste',
  all: 'Alla',
  star: 'Favoriter',
  later: 'Senare',
  archive: 'Arkiv',
  trash: 'Papperskorg'
};
const day = 86400000;
export function localDate(time = Date.now()) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Helsinki',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(time));
}
export function checkLink(link) {
  const url = new URL(link.url);
  if (!Object.hasOwn(locations, link.site) || url.protocol !== 'https:' || url.username || url.password) throw Error('Använd en giltig https-länk utan inloggningsuppgifter.');
  return link;
}
export function validate(doc) {
  if (doc?.version !== 1 || !Array.isArray(doc.items)) throw Error('Okänt registerformat.');
  const ids = new Set();
  for (const x of doc.items) {
    if (!x || !x.id || typeof x.id !== 'string' || ids.has(x.id) || !x.title?.trim() || !Array.isArray(x.links) || !Number.isFinite(Date.parse(x.created)) || !Number.isFinite(Date.parse(x.updated)) || !['inbox', 'all', 'archive', 'later'].includes(x.folder) || x.folder === 'later' && !validPlanDate(x.until) || x.deleted && !Number.isFinite(Date.parse(x.deleted))) throw Error('Ogiltig post eller dubbelt ID. Inget har sparats.');
    x.links.forEach(checkLink);
    ids.add(x.id);
  }
  return doc;
}
export function folder(x, today = localDate()) {
  if (x.deleted) return 'trash';
  if (x.folder === 'later' && x.until <= today) return 'inbox';
  return x.folder;
}
export function visible(items, q = {}, now = Date.now()) {
  const today = localDate(now);
  const words = (q.text || '').trim().toLowerCase().split(/\s+/);
  return items.filter(x => {
    const f = folder(x, today),
      date = localDate(x.created);
    if (x.deleted && now - Date.parse(x.deleted) >= 30 * day) return false;
    if (q.tab === 'trash' ? f !== 'trash' : f === 'trash') return false;
    if (q.tab === 'action' ? !x.next?.trim() || !['inbox','all'].includes(f) : q.tab === 'star' ? !x.star : q.tab === 'recent' ? now - Date.parse(x.updated) > 7 * day : !['all', undefined].includes(q.tab) && f !== q.tab) return false;
    if (q.from && date < q.from || q.to && date > q.to || q.site && !x.links.some(l => l.site === q.site)) return false;
    if (['course', 'term', 'kind', 'status', 'author'].some(k => q[k] && q[k] !== x[k])) return false;
    const s = [x.id, x.title, x.description, x.notes, x.next, x.course, x.term, x.kind, x.status, x.author, x.lesson, x.created, x.needed, ...x.links.flatMap(l => [l.site, l.label, l.url])].join(' ').toLowerCase();
    return words.every(w => s.includes(w));
  }).sort((a, b) => Date.parse(b.updated) - Date.parse(a.updated));
}
export function update(doc, todo, change, now = new Date().toISOString()) {
  validate(doc);
  const {
    base,
    patch,
    target
  } = change;
  const current = doc.items.find(x => x.id === base.id);
  if ((current?.updated ?? null) !== (base.updated ?? null)) throw Error('Posten har ändrats. Hämta senaste versionen innan du fortsätter.');
  let item = {
    ...current,
    ...patch,
    id: base.id,
    created: current?.created || now,
    updated: now
  };
  if (current && change.source === 'assistant') {
    const history = [...(current.history || []), {
      title: current.title,
      updated: current.updated,
      links: current.links
    }];
    const additions = (patch.links || []).filter(l => !current.links.some(m => m.url === l.url));
    item = {
      ...item,
      history,
      revision: (current.revision || 1) + 1,
      links: [...current.links, ...additions],
      notes: current.notes,
      star: current.star,
      deleted: current.deleted,
      taskId: current.taskId,
      folder: current.folder,
      until: current.until
    };
  }
  let tasks;
  if (target) {
    if (current?.taskId) throw Error('Uppgiften finns redan i Guldstigen.');
    item.taskId = 'mat-' + item.id;
    const title = item.next?.trim() || item.title;
    tasks = planChange(todo, {
      operation: 'add',
      taskId: item.taskId,
      ...target,
      title
    }).data;
    item.folder = 'archive';
    item.until = '';
  }
  if (item.taskId && (target || patch.links)) {
    tasks = structuredClone(tasks || todo);
    const task = [...tasks.tasks, ...(tasks.plannedTasks || [])].find(t => t.id === item.taskId);
    if (task) task.materialLinks = structuredClone(item.links);
    assertPlan(tasks);
  }
  const items = doc.items.filter(x => x.id !== item.id && (!x.deleted || Date.parse(now) - Date.parse(x.deleted) < 30 * day));
  return {
    register: validate({
      ...doc,
      items: [item, ...items]
    }),
    tasks,
    item
  };
}
