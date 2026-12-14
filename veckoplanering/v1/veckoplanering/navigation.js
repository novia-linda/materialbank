import { syncWeekMenu } from './week-menu.js';
import { refreshInbox,clearInbox } from './inbox.js?v=shared-1';
import { $, lock, status } from './ui.js';
import { state } from './state.js';
import { calendarWeek, dayMs, parseWeek } from './core/dates.js';
import { loadGold, paintTodo, refreshTodo, resetTodo } from './gold.js';
import { syncView } from './view.js';
import { loadTable, renderTable, resetTable } from './calendar.js';
import { assertPrivate, explain, read } from './storage.js';
import { render } from './week.js';
import { buildGradeCourses, renderGrades } from './grading.js';

function reflectWeek(key) {
  syncWeekMenu(key);
  for (const id of ['weekPick', 'lowerPick']) {
    $(id).textContent = key + ' ▾';
    $(id).setAttribute('aria-label', 'Välj vecka i kalendern, vald vecka ' + key);
  }
}
function pickWeek(key) {
  if (state.busy) return;
  const p = parseWeek(key);
  if (!p) {
    $('calendarNotice').textContent = 'Skriv veckan som ÅÅÅÅ-WVV, till exempel 2027-W02.';
    return;
  }
  state.current = p.key;
  $('week').value = p.key;
  reflectWeek(p.key);
  if ($('calendarDialog').open) $('calendarDialog').close();
  if (state.token) return load();
  state.current = p.key;
  status('Anslut till GitHub för att visa ' + p.key + '.');
}
function shift(delta) {
  const p = parseWeek($('week').value) || parseWeek(state.current),
    t = p.start + delta * 7 * dayMs;
  const key = calendarWeek(t);
  if (parseWeek(key)) return pickWeek(key);
}
function connected(v) {
  $('connect').hidden = v;
  $('connected').hidden = !v;
  $('githubDot').classList.toggle('on', v);
  $('githubOpen').setAttribute('aria-label', v ? 'GitHub anslutet, hantera anslutning' : 'Anslut till GitHub');
  $('githubOpen').title = v ? 'GitHub anslutet' : 'Anslut till GitHub';
  if (v && $('githubDialog').open) $('githubDialog').close();
  if (v) {refreshTodo(true);refreshInbox()}else {
    clearInbox();
    resetTodo();
    state.missingWeek = null;
    state.courseCache = null;
    state.courseFetch = null;
  }
}
function clearPlan(msg) {
  state.data = null;
  $('plan').hidden = true;
  $('empty').hidden = false;
  $('emptyText').textContent = msg;
  $('subtitle').textContent = 'Läs och uppdatera din privata veckoplan.';
  for (const id of ['weekgrid', 'list', 'summary', 'stats', 'legend', 'budget']) $(id).replaceChildren();
  syncView();
  paintTodo();
}
async function load() {
  if (state.busy) return;
  if (state.mode === 'inbox') {
    if (!state.token) return;
    lock(true);
    try {
      await assertPrivate();
      connected(true);
      status('');
    } catch (err) {
      state.token = '';
      connected(false);
      status(explain(err, 'access'), true);
    } finally {
      lock(false);
      syncView();
    }
    return;
  }
  if (state.mode === 'table' || state.mode === 'grade') return loadTable();
  if (state.mode === 'gold') return loadGold();
  const p = parseWeek($('week').value);
  if (!p) {
    status('Skriv veckan som ÅÅÅÅ-WVV, till exempel 2027-W02.', true);
    return;
  }
  $('week').value = p.key;
  reflectWeek(p.key);
  if (!state.token) {
    status('Ange din GitHub-nyckel för att läsa veckan.');
    return;
  }
  lock(true);
  status('Hämtar från GitHub …');
  let stage = 'access';
  try {
    await assertPrivate();
    stage = 'read';
    state.current = p.key;
    const {
      doc
    } = await read(state.current);
    state.missingWeek = null;
    state.data = doc;
    render();
    connected(true);
    status('Visar senaste sparade versionen från GitHub.');
  } catch (e) {
    if (stage === 'read' && e.code === 404) {
      state.missingWeek = p.key;
      clearPlan('Ingen plan har lagts in för ' + p.key + '.');
      connected(true);
      status('Ingen veckofil hittades.');
    } else {
      state.missingWeek = null;
      clearPlan('Veckan kunde inte visas.');
      status(explain(e, stage), true);
      if (stage === 'access' || e.code === 401) {
        state.token = '';
        connected(false);
      }
    }
  } finally {
    lock(false);
    syncView();
  }
}
function setMode(m) {
  if (state.busy) return;
  state.mode = m;
  syncView();
  if (m === 'gold' && !state.token) {
    state.mode = 'week';
    syncView();
    return $('githubOpen').click();
  }
  if (m === 'gold') {
    if (state.token) return loadGold();
    status('');
    return;
  }
  if (m === 'week' && state.token) void refreshTodo();
  if (!state.token) {
    if (m === 'inbox') return $('githubOpen').click();
    status('Anslut till GitHub för att visa dina privata veckofiler.');
    return;
  }
  if(m==='inbox'){status('');return refreshInbox()}
  if (m === 'table') {
    if (!state.loadedTable) return loadTable();
    renderTable();
    status('Visar kalenderregistret.');
  } else if (m === 'grade') {
    if (!state.loadedTable) return loadTable();
    buildGradeCourses();
    renderGrades();
    status('');
  } else if (!state.data) return load();else status('Visar veckoplanen.');
}
function initNavigation() {
  $('connect').addEventListener('submit', e => {
    e.preventDefault();
    if (state.busy) return;
    state.token = $('token').value.trim();
    $('token').value = '';
    return load();
  });
  $('disconnect').onclick = () => {
    if ($('githubDialog').open) $('githubDialog').close();
    state.token = '';
    state.mode = 'week';
    $('token').value = '';
    connected(false);
    resetTable();
    clearPlan('Anslut till GitHub för att visa din plan. Nyckeln sparas inte när du stänger eller laddar om sidan.');
    status('Frånkopplad.');
  };
  $('prev').onclick = $('lowerPrev').onclick = () => shift(-1);
  $('next').onclick = $('lowerNext').onclick = () => shift(1);
  $('show').onclick = () => pickWeek($('week').value);
  $('reload').onclick = () => {
    if ($('githubDialog').open) $('githubDialog').close();
    return load();
  };
  $('githubOpen').onclick = () => {
    if (state.busy) return;
    $('githubMessage').textContent = state.token ? 'Ansluten till privata GitHub.' : 'Nyckeln sparas inte när du stänger eller laddar om sidan.';
    $('githubDialog').showModal();
  };
  $('closeGithub').onclick = () => {
    if (!state.busy) $('githubDialog').close();
  };
  $('githubDialog').addEventListener('close', () => {
    $('token').value = '';
  });
  $('githubDialog').addEventListener('cancel', e => {
    if (state.busy) e.preventDefault();
  });
  $('week').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      pickWeek($('week').value);
    }
  });
  $('modeInbox').onclick=()=>setMode('inbox');
  $('modeGrade').onclick = () => setMode('grade');
  $('modeGold').onclick = () => setMode('gold');
  $('modeWeek').onclick = () => setMode('week');
  $('modeTable').onclick = () => setMode('table');
}

export { clearPlan, connected, initNavigation, load, pickWeek, reflectWeek, shift };
