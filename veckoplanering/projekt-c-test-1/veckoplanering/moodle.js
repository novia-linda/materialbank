import { $, node } from './ui.js';
import { state } from './state.js';
import { dateTimeKey, regCourses, regTime, regType, regTypes } from './courses.js';
import { dateLabel } from './core/dates.js';

function exportSelection() {
  const c = $('tableCourse').value;
  if (!c || c === '_' || c.startsWith('work:')) return [];
  return state.filtered.filter(b => regCourses(b).some(o => o.code === c) && ['lesson', 'deadline', 'exam'].includes(regType(b))).sort((a, b) => dateTimeKey(a).localeCompare(dateTimeKey(b)) || a.id.localeCompare(b.id));
}
const escapeHtml = v => String(v ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[c]);
function moodleHtml(title, rows) {
  const head = escapeHtml(title || 'Tidtabell och viktiga datum');
  const body = rows.map(b => {
    const f = escapeHtml(dateLabel(b.date) + b.date.slice(0, 4)),
      t = regTime(b),
      time = t ? ' kl. ' + escapeHtml(t) : '';
    return '<div style="display:flex;flex-wrap:wrap;gap:4px 14px;padding:10px 0;border-bottom:1px solid #dededb;">' + '<span style="font-weight:600;flex:0 1 170px;">' + f + time + '</span>' + '<span style="flex:0 1 100px;color:#454a46;">' + escapeHtml(regTypes[regType(b)]) + '</span>' + '<span style="flex:1 1 230px;">' + escapeHtml(b.title) + '</span></div>';
  }).join('\n');
  return '<section style="max-width:860px;margin:0 auto;padding:16px;color:#26372e;line-height:1.5;">\n<h2 style="margin:0 0 12px;">' + head + '</h2>\n' + body + '\n</section>';
}
function updateExport() {
  const rows = state.exportRows.filter(x => x.check.checked).map(x => x.row);
  $('exportCode').value = rows.length ? moodleHtml($('exportTitle').value.trim(), rows) : '';
  $('copyMoodle').disabled = $('downloadMoodle').disabled = !rows.length;
  $('exportNotice').textContent = rows.length + ' rader redo att exportera. Klistra in HTML via Visa → Källkod i Moodles etikett.';
}
function openExport() {
  const rows = exportSelection();
  if (!rows.length) return;
  $('exportTitle').value = ($('tableCourse').selectedOptions[0]?.textContent || 'Tidtabell') + ' · tidtabell';
  $('exportList').replaceChildren();
  state.exportRows = rows.map(b => {
    const item = node('label'),
      c = node('input');
    c.type = 'checkbox';
    c.checked = true;
    c.onchange = updateExport;
    item.append(c, node('span', '', b.date + ' ' + (regTime(b) || '') + ' · ' + b.title));
    $('exportList').append(item);
    return {
      row: b,
      check: c
    };
  });
  updateExport();
  $('moodleDialog').showModal();
}
function initMoodle() {
  $('moodleExport').onclick = openExport;
  $('closeMoodle').onclick = () => $('moodleDialog').close();
  $('exportTitle').addEventListener('input', updateExport);
  $('moodleDialog').addEventListener('close', () => {
    state.exportRows = [];
    $('exportList').replaceChildren();
    $('exportCode').value = '';
    $('exportTitle').value = '';
  });
  $('copyMoodle').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('exportCode').value);
      $('exportNotice').textContent = 'HTML kopierat. Klistra in via Visa → Källkod i Moodles etikett.';
    } catch {
      $('exportCode').focus();
      $('exportCode').select();
      $('exportNotice').textContent = 'HTML markerat. Kopiera med Ctrl+C eller Cmd+C.';
    }
  };
  $('downloadMoodle').onclick = () => {
    const u = URL.createObjectURL(new Blob([$('exportCode').value], {
      type: 'text/html;charset=utf-8'
    }));
    const a = node('a');
    a.href = u;
    a.download = 'moodle-tidtabell.html';
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  };
}

export { exportSelection, initMoodle, openExport };
