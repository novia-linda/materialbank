// Loaded only by the development HTML. Never ask for a real key.
import fixture from './fixture.mjs';
import { useTestData } from '../core/github.js';
import { state } from '../state.js';

const sample = fixture();
useTestData(sample.request);
const form = document.getElementById('connect');
form.addEventListener('submit', () => {
  document.getElementById('token').value = 'demo';
  document.getElementById('week').value = sample.week.week;
}, true);
document.getElementById('githubOpen').addEventListener('click', () => {
  queueMicrotask(() => {
    document.getElementById('githubMessage').textContent = state.token ? 'Testdata i minnet' : 'Ingen nyckel behövs.';
  });
});
