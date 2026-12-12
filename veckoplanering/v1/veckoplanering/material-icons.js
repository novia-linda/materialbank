import { locations, checkLink } from './core/material.js';
const shapes = {
  inbox: 'M3 13l3-9h12l3 9v7H3z M3 13h5l2 3h4l2-3h5',
  checklist: 'M10 6h11 M10 12h11 M10 18h11 M3 6l1.5 1.5L7 4 M3 12l1.5 1.5L7 10 M3 18l1.5 1.5L7 16',
  history: 'M4 4v6h6 M4 10a9 9 0 1 1 2 9 M12 7v5l4 2',
  list: 'M4 5h16 M4 12h16 M4 19h16 M4 5v.01 M4 12v.01 M4 19v.01',
  edit: 'M4 20l5-1L21 7l-4-4L5 15z M14 6l4 4',
  trash: 'M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
  archive: 'M3 4h18v5H3z M5 9v11h14V9 M10 13h4',
  star: 'M12 2l3 6.5 7 1-5 5 1 7-6-3.5L6 21.5l1-7-5-5 7-1z',
  later: 'M12 3a9 9 0 1 0 .01 0 M12 7v5l4 2',
  gold: 'M9 4Q10 12 17 13Q10 14 9 22Q8 14 1 13Q8 12 9 4 M18 2v7 M14.5 5.5h7',
  restore: 'M4 4v6h6 M4 10a9 9 0 1 1 2 9',
  plus: 'M4 12h16 M12 4v16',
  close: 'M5 5l14 14 M19 5L5 19',
  reload: 'M20 5v6h-6 M20 11a8 8 0 1 0-1 6'
};
function hint(el, label) {
  el.setAttribute('aria-label', label);
  let timer,
    held = false,
    tip;
  function hide() {
    clearTimeout(timer);
    tip?.remove();
    tip = null;
  }
  function show() {
    hide();
    tip = document.createElement('span');
    tip.className = 'materialTip';
    tip.textContent = label;
    (el.closest('dialog') || document.body).append(tip);
    const r = el.getBoundingClientRect();
    tip.style.left = Math.max(6, Math.min(innerWidth - tip.offsetWidth - 6, r.left + (r.width - tip.offsetWidth) / 2)) + 'px';
    tip.style.top = (r.top > tip.offsetHeight + 12 ? r.top - tip.offsetHeight - 6 : r.bottom + 6) + 'px';
  }
  el.onpointerenter = e => {
    if (e.pointerType === 'mouse') timer = setTimeout(show, 200);
  };
  el.onpointerleave = hide;
  el.onblur = hide;
  el.onfocus = () => {
    if (el.matches(':focus-visible')) show();
  };
  el.onpointerdown = e => {
    held = false;
    hide();
    if (e.pointerType === 'touch') timer = setTimeout(() => {
      held = true;
      show();
    }, 500);
  };
  el.onpointerup = () => {
    clearTimeout(timer);
    if (held) timer = setTimeout(hide, 1600);
  };
  el.onpointercancel = hide;
  el.addEventListener('click', e => {
    hide();
    if (held) {
      e.stopImmediatePropagation();
      e.preventDefault();
      held = false;
    }
  });
  return el;
}
export function action(kind, label, run) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'materialIcon ' + kind;
  const ns = 'http://www.w3.org/2000/svg',
    svg = document.createElementNS(ns, 'svg'),
    path = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', shapes[kind]);
  svg.append(path);
  b.append(svg);
  hint(b, label);
  b.onclick = run;
  return b;
}
export function linkIcon(link) {
  try {
    checkLink(link);
  } catch {
    return document.createTextNode('');
  }
  const a = document.createElement('a');
  a.className = 'materialLink';
  a.dataset.site = link.site;
  a.textContent = locations[link.site];
  a.href = link.url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return hint(a, 'Öppna i ' + link.site + (link.label ? ' · ' + link.label : ''));
}
