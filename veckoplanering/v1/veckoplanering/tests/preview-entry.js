// Included only in the isolated Pages preview, never in the normal app.
import { previewData } from './preview-data.mjs';
import { state } from '../state.js';
import { load } from '../navigation.js';
import { useTestData } from '../core/github.js';

useTestData(previewData().request);
const $ = id => document.getElementById(id);
async function startDemo(event) {
  event.preventDefault();
  event.stopImmediatePropagation();
  if (state.busy) return;
  state.token = 'demo-only';
  await load();
}
$('welcomeConnect').addEventListener('click', startDemo, true);
$('connect').addEventListener('submit', startDemo, true);
