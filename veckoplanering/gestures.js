import { overlap } from './placement.js';
import { node, status } from './ui.js';
import { state } from './state.js';
import { hh, minutes } from './core/dates.js';

function dragRange(blocks, day, a, b) {
  let l = a,
    r = a + 15,
    d = Math.sign(b - a) * 15;
  for (let t = a + d; d && (d > 0 ? t <= b : t >= b); t += d) {
    if (overlap(blocks, day, t, t + 15)) break;
    l = Math.min(l, t);
    r = Math.max(r, t + 15);
  }
  return [l, r];
}
function setupTrack(track, day, blocks, low, high) {
  let gesture = null;
  const picked = node('div', 'quarterPick');
  picked.hidden = true;
  track.append(picked);
  const at = e => {
    const rect = track.getBoundingClientRect();
    return Math.min(high - 15, Math.max(low, low + Math.floor((e.clientY - rect.top) * 4 / 64) * 15));
  };
  const show = ([a, b]) => {
    picked.hidden = false;
    picked.style.top = (a - low) * 64 / 60 + 'px';
    picked.style.height = (b - a) * 64 / 60 + 'px';
  };
  track.addEventListener('pointerdown', e => {
    if (state.busy || e.button !== 0 || e.pointerType === 'touch' || e.target !== track || e.clientX < track.getBoundingClientRect().left) return;
    const a = at(e);
    if (overlap(blocks, day, a, a + 15)) return;
    e.preventDefault();
    gesture = {
      id: e.pointerId,
      a
    };
    track.setPointerCapture(e.pointerId);
    show([a, a + 15]);
  });
  track.addEventListener('pointermove', e => {
    if (gesture?.id === e.pointerId) show(dragRange(blocks, day, gesture.a, at(e)));
  });
  track.addEventListener('pointerup', e => {
    if (gesture?.id !== e.pointerId) return;
    const [a, b] = dragRange(blocks, day, gesture.a, at(e));
    gesture = null;
    picked.hidden = true;
    callbacks.openLog(day, a, b);
  });
  for (const ev of ['pointercancel', 'lostpointercapture']) track.addEventListener(ev, () => {
    gesture = null;
    picked.hidden = true;
  });
}
function enablePlanGesture(el, b, tracks, low, high) {
  let cue = null,
    g = null;
  const grip = node('span', 'resizeGrip');
  grip.setAttribute('aria-hidden', 'true');
  grip.title = 'Dra för att ändra längd';
  el.append(grip);
  el.className += ' isEditable';
  function clear() {
    if (cue) cue.remove();
    cue = null;
    el.classList.toggle('isDragging', false);
  }
  function update(e) {
    if (!g.dragged && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 5) return null;
    g.dragged = true;
    const hit = tracks.find(({
      track
    }) => {
      const r = track.getBoundingClientRect();
      return e.clientX >= r.left && e.clientX < r.right;
    });
    const to = g.resize ? g.origin : hit;
    if (!to) {
      clear();
      return null;
    }
    const a = minutes(b.start),
      z = minutes(b.end);
    const delta = Math.round((e.clientY - to.track.getBoundingClientRect().top - g.offset) / 16) * 15;
    const start = g.resize ? a : Math.min(high - (z - a), Math.max(low, a + delta));
    const end = g.resize ? Math.min(high, Math.max(start + 15, z + delta)) : start + (z - a);
    const bad = overlap(state.data.blocks, to.day, start, end, b.id);
    if (!cue) cue = node('div', 'planGhost');
    cue.classList.toggle('invalid', bad);
    cue.textContent = hh(start) + '–' + hh(end) + (bad ? ' · Upptaget' : '');
    cue.style.top = (start - low) * 64 / 60 + 1 + 'px';
    cue.style.height = Math.max(14, (end - start) * 64 / 60 - 2) + 'px';
    if (cue.parentNode !== to.track) to.track.append(cue);
    el.classList.toggle('isDragging', true);
    return {
      date: to.day,
      start: hh(start),
      end: hh(end),
      bad
    };
  }
  el.addEventListener('pointerdown', e => {
    if (state.busy || e.button !== 0 || e.pointerType === 'touch' || g) return;
    const origin = tracks.find(t => t.day === b.date);
    if (!origin) return;
    const resize = e.target === grip;
    g = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      origin,
      offset: e.clientY - origin.track.getBoundingClientRect().top,
      resize,
      dragged: false
    };
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', e => {
    if (g?.id === e.pointerId) update(e);
  });
  el.addEventListener('pointerup', e => {
    if (g?.id !== e.pointerId) return;
    const p = update(e),
      wasDrag = g.dragged;
    g = null;
    clear();
    if (!wasDrag) return;
    el.dataset.suppressClick = Date.now() + 600;
    if (!p) return;
    if (p.bad) {
      status('Tiden är upptagen. Välj en ledig plats.', true);
      return;
    }
    const {
      date,
      start,
      end
    } = p;
    if (date === b.date && start === b.start && end === b.end) return;
    return callbacks.persistBlock(b.id, {
      date: b.date,
      start: b.start,
      end: b.end
    }, {
      date,
      start,
      end
    }, false);
  });
  for (const event of ['pointercancel', 'lostpointercapture']) el.addEventListener(event, () => {
    if (g?.dragged) el.dataset.suppressClick = Date.now() + 600;
    g = null;
    clear();
  });
}

export { enablePlanGesture, setupTrack };

let callbacks;
export function initGestures(handlers) {
  callbacks = handlers;
}
