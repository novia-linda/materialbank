import { el } from './dom.js';
import { place, position } from './map.js';
import { sparkle } from '../veckoplanering/animations.js';

// Visual feedback must never turn a successful save into a reported failure.
export function initRewards(ui, playChime) {
  function optional(effect) {
    try { effect(); } catch (error) { console.warn('Belöning kunde inte visas', error); }
  }
  function animateHop() {
    ui.avatar.classList.remove('hop');
    void ui.avatar.offsetWidth;
    ui.avatar.classList.add('hop');
  }
  function reward(p) {
    animateHop();
    const float = el('div', 'floatCoin');
    float.setAttribute('aria-hidden', 'true');
    float.append(el('span', 'medal', '✦'));
    place(float, p || position[0]);
    ui.land.append(float);
    setTimeout(() => float.remove(), 1030);
  }
  function celebrate(taskId, point, embedded) {
    if (embedded) optional(() => requestAnimationFrame(() => optional(() => {
      const row = Array.from(ui.tasks.children).find(li => li.dataset.task === taskId);
      const pin = Array.from(ui.pins.children).find(b => b.dataset.id === taskId);
      sparkle(row?.querySelector('input[type=checkbox]') || pin || row);
    })));
    if (point) {
      optional(() => reward(point));
      optional(playChime);
    }
  }
  return { animateHop, celebrate };
}
