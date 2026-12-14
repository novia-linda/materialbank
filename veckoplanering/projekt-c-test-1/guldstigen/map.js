import { $, el } from './dom.js';

const position = [[.16, .82], [.32, .72], [.44, .58], [.60, .46], [.74, .35], [.87, .26]];
function place(e, p) {
  e.style.setProperty('--x', p[0] * 100 + '%');
  e.style.setProperty('--y', p[1] * 100 + '%');
}
function drawMap(ui, { list, page, pageMax, plain, selected }) {
  const t = list.find(x => x.id === selected);
  const shown = list.slice(page * position.length, (page + 1) * position.length);
  ui.pins.replaceChildren(...shown.map((item, i) => {
    const number = page * position.length + i + 1,
      b = el('button', 'pin' + (item.done ? ' isDone' : ''), item.done ? '✓' : number);
    b.type = 'button';
    b.dataset.id = item.id;
    b.setAttribute('aria-label', 'Stopp ' + number + ': ' + item.title + (item.done ? ', klart' : ''));
    b.setAttribute('aria-pressed', String(item.id === selected));
    place(b, position[i]);
    return b;
  }));
  const index = t ? list.indexOf(t) : -1,
    onPage = shown.findIndex(x => x.id === selected);
  place(ui.avatar, onPage >= 0 ? position[onPage] : [.09, .84]);
  $('pages').hidden = pageMax === 0;
  $('page-count').textContent = 'Del ' + (page + 1) + ' av ' + (pageMax + 1);
  $('back-page').disabled = !page;
  $('next-page').disabled = page === pageMax;
  $('spot-label').textContent = t ? 'Stopp ' + (index + 1) : 'Vid start';
  $('spot-title').textContent = t ? t.title : list.length ? 'Vart vill du gå?' : 'En tom stig, helt okej.';
  $('spot-detail').textContent = t ? t.done ? '✦ Du hittade ett guldmynt!' : 'När du är klar väntar ett guldmynt.' : list.length ? 'Välj ett stopp på kartan eller i listan.' : 'Lägg till ett stopp om du vill.';
  $('spot-title').parentElement.hidden = plain;
  ui.action.hidden = !t || plain;
  ui.action.textContent = t?.done ? 'Ångra klar' : '✓ Klart! Hämta myntet';
  ui.action.classList.toggle('primary', !t?.done);
}
export { position, place, drawMap };
