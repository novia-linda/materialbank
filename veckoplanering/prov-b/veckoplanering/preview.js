import fixture from './sample.js';
import { useTestData } from './core/github.js';
import { state } from './state.js';
import { load } from './navigation.js';
import './app.js';

const sample = fixture();
useTestData(sample.request);
state.token = 'demo';
document.getElementById('week').value = sample.week.week;
await load();
if (state.data) {
  document.documentElement.dataset.preview = 'ready';
  if (parent !== window) parent.postMessage('weekly-preview-ready', location.origin);
}
