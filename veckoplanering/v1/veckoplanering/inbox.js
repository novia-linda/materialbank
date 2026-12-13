import { state } from './state.js';
import { $, node, lock } from './ui.js';
import { folder, visible, tabs, localDate } from './core/material.js?v=cherry-2';
import { readRegister, saveMaterial } from './core/register.js?v=cherry-2';
import { goldSnapshot, paintTodo } from './gold.js';
import { openDialog, control } from './material-dialog.js?v=cherry-2';
import { action, linkIcon } from './material-icons.js?v=cherry-compact-1';
let items = [],
  tab = 'inbox',
  sequence = 0;
const filters = {};
const labels = {
  course: 'Kurs',
  term: 'Kursomgång',
  site: 'Placering',
  kind: 'Materialtyp',
  status: 'Status',
  author: 'Skapad av',
  from: 'Skapad från',
  to: 'Skapad till'
};
function note(text) {
  $('matNote').replaceChildren(node('span', '', text));
}
function badge() {
  const total = items.filter(x => folder(x) === 'inbox').length;
  $('matCount').textContent = total ? String(total) : '';
}
function updateFilters() {
  for (const [key, input] of Object.entries(filters)) {
    if (['from', 'to'].includes(key)) continue;
    const old = input.value;
    const values = items.flatMap(x => key === 'site' ? x.links.map(l => l.site) : [x[key]]).filter(Boolean);
    input.replaceChildren();
    for (const v of ['', ...new Set(values.sort((a, b) => a.localeCompare(b, 'sv')))]) {
      const o = node('option', '', v || 'Alla');
      o.value = v;
      input.append(o);
    }
    if (values.includes(old)) input.value = old;
  }
}
function updateFilterSummary(active = 0) {
  const name = tab === 'inbox' ? 'Inbox' : tabs[tab];
  $('matSummary').textContent = 'Filter · ' + name + (active ? ' (' + active + ')' : '');
}
function draw() {
  badge();
  for (const b of $('matTabs').children) b.setAttribute('aria-pressed', String(b.dataset.tab === tab));
  const q = Object.fromEntries(Object.entries(filters).map(([k, field]) => [k, field.value]));
  const active = Object.values(q).filter(Boolean).length;
  updateFilterSummary(active);
  const rows = visible(items, {
    ...q,
    tab,
    text: $('matSearch').value
  });
  const extra = tab === 'trash' ? ' · Kan återställas i 30 dagar' : tab === 'recent' ? ' · Senaste sju dagarna' : '';
  $('matInfo').textContent = tabs[tab] + ' · ' + (rows.length === 1 ? '1 post' : rows.length + ' poster') + extra;
  $('matResults').replaceChildren(...rows.map(row));
  if (!rows.length) $('matResults').append(node('p', 'matSmall', active || $('matSearch').value ? 'Inga träffar. Prova att rensa filtren.' : tab === 'inbox' ? 'Inga obehandlade poster. Sök i Alla för att hitta material.' : 'Här finns inga poster ännu.'));
}
export function clearInbox() {
  sequence++;
  items = [];
  tab = 'inbox';
  updateFilterSummary();
  $('matCount').textContent = '';
  $('matSearch').value = '';
  $('matResults').replaceChildren();
  $('matNote').replaceChildren();
  for (const f of Object.values(filters)) {
    f.value = '';
    if (f.tagName === 'SELECT') f.replaceChildren();
  }
  if ($('materialDialog').open) $('materialDialog').close();
}
export async function refreshInbox() {
  const key = state.token,
    seq = ++sequence;
  if (!key) return;
  try {
    const doc = await readRegister(key);
    if (key !== state.token || seq !== sequence) return;
    if ($('matCount').textContent === '!') $('matNote').replaceChildren();
    items = doc.items;
    updateFilters();
    draw();
  } catch (e) {
    if (seq === sequence) {
      note('Kunde inte hämta registret. ' + e.message);
      $('matCount').textContent = '!';
    }
  }
}
async function save(change, message) {
  if (state.busy || !state.token) throw Error('Vänta tills uppdateringen är klar.');
  lock(true);
  sequence++;
  try {
    const result = await saveMaterial(state.token, change);
    items = result.register.items;
    if (result.tasks) {
      state.todoPending++;
      state.todoDoc = result.tasks;
      state.todoError = '';
      goldSnapshot();
      paintTodo();
    }
    updateFilters();
    draw();
    note(message);
    return result.item;
  } finally {
    lock(false);
  }
}
function row(x) {
  const r = node('article', 'matRow'),
    copy = node('div', 'matCopy'),
    links = node('div', 'matLinks'),
    actions = node('div', 'matActions');
  const f = folder(x);
  const info = [x.course, x.term, x.lesson, x.kind, localDate(x.created)].filter(Boolean);
  copy.append(node('div', 'matSmall', info.join(' · ')), node('h3', '', x.title));
  if (x.description) copy.append(node('p', '', x.description));
  if (x.next) copy.append(node('p', 'matNext', x.next));
  if (x.history?.length) {
    const h = node('details');
    h.append(node('summary', '', 'Tidigare versioner (' + x.history.length + ')'));
    for (const old of x.history) {
      const part = node('div', 'matLine');
      part.append(node('span', 'matSmall', localDate(old.updated) + ' · ' + old.title), ...old.links.map(linkIcon));
      h.append(part);
    }
    copy.append(h);
  }
  if (x.notes) copy.append(node('p', 'matSmall', 'Min anteckning · ' + x.notes));
  const task = state.todoDoc && [...state.todoDoc.tasks, ...(state.todoDoc.plannedTasks || [])].find(t => t.id === x.taskId);
  copy.append(node('small', 'matSmall', [f === 'inbox' && x.revision > 1 && 'Uppdaterad', x.status, x.author, x.needed && 'Behövs ' + x.needed, f === 'later' && 'Visa igen ' + x.until, f === 'trash' && 'Raderad ' + localDate(x.deleted), x.taskId && 'Guldstigen · ' + (!task ? 'Länkad uppgift' : task.done ? 'Klar' : task.date || 'Utan datum'), x.revision && 'Version ' + x.revision].filter(Boolean).join(' · ')));
  for (const l of x.links) links.append(linkIcon(l));
  const change = (patch, message) => save({
    base: x,
    patch
  }, message).catch(e => note(e.message));
  if (f === 'trash') {
    actions.append(action('restore', 'Återställ', () => change({
      deleted: null
    }, 'Posten återställd.')));
  } else {
    const star = action('star', x.star ? 'Ta bort favorit' : 'Markera som favorit', () => change({
      star: !x.star
    }, x.star ? 'Borttagen från favoriter.' : 'Sparad i Favoriter.'));
    star.setAttribute('aria-pressed', String(!!x.star));
    actions.append(star);
    if (!x.taskId) actions.append(action('gold', 'Flytta till Guldstigen', () => openDialog('plan', x, save)));
    if (f !== 'later') actions.append(action('later', 'Påminn mig senare', () => openDialog('later', x, save)));
    if (f !== 'inbox') actions.append(action('restore', 'Till Nytt', () => change({
      folder: 'inbox',
      until: ''
    }, 'Tillbaka under Nytt.')));
    if (f !== 'archive') actions.append(action('archive', 'Arkivera', () => change({
      folder: 'archive',
      until: ''
    }, 'Arkiverad.')));
    actions.append(action('edit', 'Redigera', () => openDialog('edit', x, save)), action('trash', 'Radera', async () => {
      const removed = await change({
        deleted: new Date().toISOString()
      }, 'Flyttad till papperskorgen.');
      if (!removed) return;
      const undo = node('button', '', 'Ångra');
      undo.onclick = () => save({
        base: removed,
        patch: {
          deleted: null
        }
      }, 'Återställd.').catch(e => note(e.message));
      $('matNote').append(undo);
    }));
  }
  const toggle = node('button', 'matDisclosure', x.title);
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.onclick = () => {
    toggle.setAttribute('aria-expanded', String(r.classList.toggle('matOpen')));
  };
  r.append(toggle, copy, links, actions);
  return r;
}
export function initInbox() {
  updateFilterSummary();
  const tabIcons = { inbox: 'inbox', action: 'checklist', recent: 'history', all: 'list', star: 'star', later: 'later', archive: 'archive', trash: 'trash' };
  for (const [key, name] of Object.entries(tabs)) {
    const b = action(tabIcons[key], name, () => {
      tab = key;
      $('matNote').replaceChildren();
      draw();
    });
    b.classList.add('matTab');
    b.dataset.tab = key;
    b.setAttribute('aria-pressed', String(key === tab));
    $('matTabs').append(b);
  }
  for (const [key, label] of Object.entries(labels)) {
    const date = ['from', 'to'].includes(key);
    const field = control($('matFilters'), label, '', date ? 'date' : 'select', date ? [] : [['', 'Alla']]);
    field.onchange = draw;
    filters[key] = field;
  }
  $('matTop').append(action('reload', 'Hämta senaste', () => {
    $('matNote').replaceChildren();
    refreshInbox();
  }));
  const newButton = action('plus', 'Ny post', () => openDialog('edit', {
    id: crypto.randomUUID(),
    author: 'Linda',
    folder: 'inbox',
    status: 'Utkast',
    links: []
  }, save));
  newButton.id = 'matNew';
  newButton.classList.add('matPrimary');
  newButton.append(node('span', 'matNewLabel', 'Ny post'));
  $('matNew').replaceWith(newButton);
  $('matSearch').oninput = () => {
    if (tab === 'inbox' && $('matSearch').value.trim()) tab = 'all';
    draw();
  };
  $('matReset').onclick = () => {
    for (const f of Object.values(filters)) f.value = '';
    $('matSearch').value = '';
    draw();
  };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state.token && !state.busy && !$('materialDialog').open) refreshInbox();
  });
}
