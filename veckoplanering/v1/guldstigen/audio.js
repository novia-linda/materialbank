import { readStored, storeLocal } from './storage.js';

export function initAudio(button) {
  const audioStorage = 'guldstigen-sound-v1';
  let sound = readStored(audioStorage) !== 'off';
  let audioCtx = null;
  function playChime() {
    if (sound && audioCtx && audioCtx.state === 'running') {
      const start = audioCtx.currentTime;
      [[660, 0], [988, .07], [1320, .14]].forEach(([f, d]) => {
        const osc = audioCtx.createOscillator(),
          gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = f;
        gain.gain.setValueAtTime(.001, start + d);
        gain.gain.exponentialRampToValueAtTime(.09, start + d + .018);
        gain.gain.exponentialRampToValueAtTime(.001, start + d + .26);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(start + d);
        osc.stop(start + d + .28);
      });
    }
  }
  function unlockSound() {
    if (!sound) return;
    try {
      const C = window.AudioContext || window.webkitAudioContext;
      if (C) {
        audioCtx = audioCtx || new C();
        if (audioCtx.state !== 'running') audioCtx.resume().catch(() => {});
      }
    } catch {}
  }
  function soundLabel() { return sound ? '♪ Ljud på' : '♪ Ljud av'; }
  function updateSound() {
    button.setAttribute('aria-pressed', String(sound));
    button.textContent = soundLabel();
  }
  button.onclick = toggleSound;
  function toggleSound() {
    sound = !sound;
    storeLocal(audioStorage, sound ? 'on' : 'off');
    updateSound();
    if (sound) unlockSound();
  };
  updateSound();
  return { playChime, unlockSound, toggleSound, soundLabel };
}
