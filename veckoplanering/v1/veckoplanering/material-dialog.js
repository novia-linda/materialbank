import { $, node } from './ui.js';
import { action } from './material-icons.js';
import { localDate, locations, statuses, checkLink } from './core/material.js?v=cherry-2';
import { weekStart } from './core/dates.js';
export function control(parent, name, value = '', type = 'text', options = []) {
  const label = node('label', '', name);
  const field = node(type === 'select' || type === 'textarea' ? type : 'input');
  if (field.tagName === 'INPUT') field.type = type;
  for (const entry of options) {
    const [id, text] = Array.isArray(entry) ? entry : [entry, entry];
    const o = node('option', '', text);
    o.value = id;
    field.append(o);
  }
  field.value = value || '';
  label.append(field);
  parent.append(label);
  return field;
}
function linkEditor(parent, links) {
  const panel = node('div', 'matWide');
  const heading = node('div', 'matLine'),
    list = node('div');
  function add(link = {}) {
    const row = node('div', 'matLinkEdit');
    const site = control(row, 'Plats', link.site || 'Moodle', 'select', Object.keys(locations));
    const label = control(row, 'Länktext', link.label);
    const url = control(row, 'Webbadress', link.url, 'url');
    url.placeholder = 'https://…';
    url.required = true;
    url.parentElement.className = 'matWide';
    row.append(action('trash', 'Ta bort länk', () => row.remove()));
    row.readLink = () => checkLink({
      ...link,
      site: site.value,
      label: label.value.trim(),
      url: url.value.trim()
    });
    list.append(row);
    if (!link.url) url.focus();
  }
  heading.append(node('strong', '', 'Länkar'), action('plus', 'Lägg till länk', () => add()));
  panel.append(heading, list);
  parent.append(panel);
  links.forEach(add);
  return () => Array.from(list.children, r => r.readLink());
}
function editFields(p, x) {
  const title = control(p, 'Rubrik', x.title);
  title.required = true;
  title.maxLength = 180;
  title.parentElement.className = 'matWide';
  const data = {
    title
  };
  for (const [key, name] of Object.entries({
    course: 'Kurs',
    term: 'Kursomgång',
    lesson: 'Lektion eller tema',
    kind: 'Materialtyp'
  })) data[key] = control(p, name, x[key]);
  data.status = control(p, 'Materialstatus', x.status, 'select', statuses);
  data.needed = control(p, 'Behövs senast', x.needed, 'date');
  data.author = control(p, 'Skapad av', x.author);
  data.folder = control(p, 'Placera i', x.folder, 'select', [['inbox', 'Nytt · okvitterat'], ['all', 'Enbart historik'], ['archive', 'Arkiv'], ...(x.folder === 'later' ? [['later', 'Senare']] : [])]);
  for (const [key, name] of Object.entries({
    description: 'Beskrivning',
    next: 'Nästa arbetsmoment',
    notes: 'Mina anteckningar'
  })) {
    data[key] = control(p, name, x[key], key === 'next' ? 'text' : 'textarea');
    data[key].parentElement.className = 'matWide';
  }
  data.next.maxLength = 140;
  const readLinks = linkEditor(p, x.links || []);
  return () => {
    const patch = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.value.trim()]));
    if (!patch.title) throw Error('Ange en rubrik.');
    patch.links = readLinks();
    if (patch.folder !== 'later') patch.until = '';
    if (patch.status !== 'Publicerat' && patch.links.some(l => l.site === 'Moodle' && !x.links?.some(old => old.site === 'Moodle' && old.url === l.url)) && confirm('Markera materialet som publicerat och arkivera posten? Välj Avbryt för att enbart spara ändringarna.')) {
      patch.status = 'Publicerat';
      patch.folder = 'archive';
      patch.until = '';
    }
    return {
      patch
    };
  };
}
function planFields(p, x) {
  const next = control(p, 'Uppgift i Guldstigen', x.next || x.title);
  next.required = true;
  next.maxLength = 140;
  next.parentElement.className = 'matWide';
  const scope = control(p, 'Planering', 'undated', 'select', [['undated', '? Utan datum'], ['day', 'Dag'], ['week', 'Vecka som innehåller datumet'], ['month', 'Månad som innehåller datumet']]);
  const date = control(p, 'Datum', x.needed || localDate(), 'date');
  scope.onchange = () => {
    date.disabled = scope.value === 'undated';
    date.required = !date.disabled;
  };
  scope.onchange();
  p.append(node('small', 'matWide', 'Posten arkiveras och länkarna följer med till Guldstigen.'));
  return () => {
    const d = date.value,
      s = scope.value;
    return {
      patch: {
        next: next.value.trim()
      },
      target: {
        scope: s,
        date: s === 'undated' ? null : s === 'week' ? weekStart(d) : s === 'month' ? d.slice(0, 7) + '01' : d
      }
    };
  };
}
function snoozeFields(p) {
  const tomorrow = localDate(Date.parse(localDate() + 'T12:00Z') + 86400000);
  const date = control(p, 'Visa åter under Nytt', tomorrow, 'date');
  date.min = tomorrow;
  date.required = true;
  return () => ({
    patch: {
      folder: 'later',
      until: date.value
    }
  });
}
export function openDialog(mode, x, save) {
  const dialog = $('materialDialog'),
    p = $('matFields');
  p.replaceChildren();
  $('matError').textContent = '';
  $('matTitle').textContent = mode === 'plan' ? 'Flytta till Guldstigen' : mode === 'later' ? 'Påminn mig senare' : x.created ? 'Redigera post' : 'Ny post';
  $('matSubmit').textContent = mode === 'plan' ? 'Flytta' : 'Spara';
  const read = mode === 'plan' ? planFields(p, x) : mode === 'later' ? snoozeFields(p) : editFields(p, x);
  $('matCancel').onclick = () => dialog.close();
  $('matForm').onsubmit = async e => {
    e.preventDefault();
    try {
      const change = read();
      $('matSubmit').disabled = $('matCancel').disabled = true;
      await save({
        base: x,
        ...change
      }, mode === 'plan' ? 'Flyttad till Guldstigen. Posten finns i Arkiv.' : mode === 'later' ? 'Påminnelsen finns under Senare.' : 'Posten har sparats.');
      dialog.close();
    } catch (err) {
      $('matError').textContent = err.message;
    } finally {
      $('matSubmit').disabled = $('matCancel').disabled = false;
    }
  };
  dialog.oncancel = e => {
    if ($('matSubmit').disabled) e.preventDefault();
  };
  dialog.onclose = () => {
    p.replaceChildren();
    $('matForm').onsubmit = null;
  };
  dialog.showModal();
  dialog.scrollTop = 0;
}
