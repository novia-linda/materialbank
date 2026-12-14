import test from 'node:test';
import assert from 'node:assert/strict';
import {previewData} from './preview-data.mjs';
import {useTestData, saveTasks, retrieve, verifyPrivate} from '../core/github.js';
import {planChange} from '../core/tasks.js';
import {readRegister, saveMaterial} from '../core/register.js';
const repo='https://api.github.com/repos/novia-linda/data';
test('Testlagret har tre giltiga veckor över årsskiftet och släpper inte igenom externa adresser',()=>{
  const d=previewData('2027-01-01');
  const files=d.request(repo+'/contents/veckoplanering/veckor');
  assert.equal(files.length,3);
  assert.equal(d.todayWeek,'2026-W53');
  assert.throws(()=>d.request('https://example.org'),/Utanför/);
});
test('Testlagret stöder sparning och materialöverföring utan nätverk',async()=>{
  globalThis.fetch=()=>assert.fail('Nätverksanrop är förbjudna');
  const d=previewData('2026-12-14');
  useTestData(d.request);
  try{
    await verifyPrivate('demo');
    await saveTasks('demo',doc=>planChange(doc,{operation:'done',scope:'day',date:'2026-12-14',taskId:'demo-a',done:true}),()=>{});
    assert.equal((await retrieve('demo')).data.tasks[0].done,true);
    const item=(await readRegister('demo')).items[0];
    await saveMaterial('demo',{base:item, patch:{}, target:{scope:'undated',date:null}, taskId:'preview-transfer'});
    assert.ok((await retrieve('demo')).data.plannedTasks.some(x=>x.id==='mat-'+item.id));
  }finally{useTestData(undefined)}
});

test('Demostart behöver ingen nyckel och öppnar alla fem vyerna',async t=>{
  const {mount}=await import('./dom-fixture.mjs');
  const get=mount('veckoplanering');
  t.mock.method(Date,'now',()=>Date.parse('2026-12-14T10:00Z'));
  await import('../app.js');
  await import('./preview-entry.js');
  await get('welcomeConnect').handlers.click({preventDefault(){},stopImmediatePropagation(){}});
  const {state}=await import('../state.js');
  assert.equal(state.token,'demo-only');
  assert.equal(state.data.blocks.length,3);
  for(const [button,panel] of [['modeTable','tableView'],['modeGrade','gradeView'],['modeGold','goldView'],['modeInbox','inboxView'],['modeWeek','plan']]){
    await get(button).onclick();
    assert.equal(get(panel).hidden,false);
  }
  get('disconnect').onclick();
  assert.equal(state.token,'');
  useTestData(undefined);
});
