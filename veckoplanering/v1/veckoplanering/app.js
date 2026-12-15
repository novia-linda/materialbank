import { initInbox } from './inbox.js?v=shared-1';
import { buildFilters, initCalendar, renderTable } from './calendar.js';
import { calendarWeek, parseWeek } from './core/dates.js';
import { initEditor, open, persistBlock } from './editor.js';
import { initGestures } from './gestures.js';
import { initGold } from './gold.js';
import { initGrading } from './grading.js';
import { initMonth } from './month.js?v=shared-1';
import { initMoodle } from './moodle.js';
import { clearPlan, connected, initNavigation, load, reflectWeek } from './navigation.js?v=shared-1';
import { state, today } from './state.js';
import { initTimelog, openLog, paintAttached } from './timelog.js';
import { $ } from './ui.js';
import { syncView } from './view.js?v=version-1.1.0';
import { initWeek } from './week.js';

const weekVersionLabel = $('loaded-week-version');
if (weekVersionLabel) weekVersionLabel.textContent = 'Nya Veckovyn · v1.1.0';
initWeek({ open });
initGestures({ openLog, persistBlock });
initCalendar({ clearPlan, connected, load });
initEditor();
initInbox();
initGold({ connected, paintAttached });
initGrading({ buildFilters, renderTable });
initMonth();
initMoodle();
initNavigation();
// Keep the keyboard and reading order aligned with the visible navigation.
const compactNav = matchMedia('(max-width:600px),(hover:none) and (pointer:coarse) and (max-width:900px)');
function arrangeViewTabs() {
  const gold = $('modeGold');
  const before = $(compactNav.matches ? 'modeInbox' : 'modeGrade');
  if (gold.nextElementSibling !== before) before.parentElement.insertBefore(gold, before);
}
arrangeViewTabs();
compactNav.addEventListener('change', arrangeViewTabs);
initTimelog();
const requested = parseWeek(new URL(location.href).searchParams.get('week') || '');
state.current = requested?.key || calendarWeek(+today);
$('week').value = state.current;
reflectWeek(state.current);
syncView();
function fitPhoneWidth() {
  const root = document.documentElement;
  const mobile = matchMedia('(max-width:600px),(hover:none) and (pointer:coarse) and (max-width:900px)').matches;
  if (!mobile) {
    root.style.removeProperty('--phone-visible-width');
    return;
  }
  const v = window.visualViewport;
  // Fit normal view and small Safari zoom differences; let intentional pinch zoom roam.
  if (v && v.scale > 1.28) return;
  const layout = Math.min(root.clientWidth, window.innerWidth || root.clientWidth);
  const width = Math.floor(Math.min(layout, v && v.width > 0 ? v.width : layout));
  if (Number.isFinite(width) && width >= 230) root.style.setProperty('--phone-visible-width', width + 'px');
}
fitPhoneWidth();
window.addEventListener('resize', fitPhoneWidth, {
  passive: true
});
window.addEventListener('pageshow', fitPhoneWidth, {
  passive: true
});
window.visualViewport?.addEventListener('resize', fitPhoneWidth, {
  passive: true
});
// Safari can settle the visual viewport after focus loss or closing a keyboard.
function refitAfterInput() {
  requestAnimationFrame(fitPhoneWidth);
  setTimeout(fitPhoneWidth, 350);
}
document.addEventListener('focusout', refitAfterInput);
document.addEventListener('close', refitAfterInput, true);
if (window.parent === window && state.mode === 'inbox') {
  $('githubOpen').click();
}
if (window.parent && window.parent !== window) {
  window.parent.postMessage('weekly-live-ready',location.origin);
  window.addEventListener('message',event=>{
    if(event.source!==window.parent || event.origin!==location.origin) return;
    if(event.data==='weekly-active' && state.token && !state.busy && !document.querySelector('dialog[open]')) {
      state.loadedTable=false;
      load();
    }
  });
}
