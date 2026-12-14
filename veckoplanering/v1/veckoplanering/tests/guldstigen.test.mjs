import test from 'node:test';
import assert from 'node:assert/strict';
import { mount } from './dom-fixture.mjs';

test('C4: redigera, flytta till Utan datum, fånga upp och ångra samma ID', async () => {
  const get = mount('guldstigen');
  await import('../../guldstigen/app.js?test-capture');
  get('show-list').click();
  const first = () => get('tasks').children[0];
  const id = first().dataset.task;
  first().children[0].children[1].click();
  const form = first().children[0];
  form.children[0].value = 'Test efter ändring';
  await form.onsubmit({preventDefault() {}});
  assert.equal(first().children[0].children[0].children[1].textContent, 'Test efter ändring');
  first().children[1].click();
  get('move-scope').value = 'undated';
  get('move-scope').onchange();
  await get('move-form').onsubmit({preventDefault() {}});
  assert.ok(!get('tasks').children.some(row => row.dataset.task === id));
  get('catch-panel').hidden = true;
  get('catch-open').click();
  get('catch-undated').click();
  const captured = () => get('catch-rows').children;
  assert.equal(captured()[0].children[0].children[1].value, 'Test efter ändring');
  await captured()[0].children[1].children[1].onclick();
  assert.equal(captured().length, 0);
  await get('catch-undo').onclick();
  assert.equal(captured().length, 1);
  get('undated').click();
  assert.equal(first().dataset.task, id);
});

test('C4: ljudfel hindrar inte att kartans stopp blir klara', async t => {
  const get = mount('guldstigen');
  const warning = t.mock.method(console, 'warn', () => {});
  window.AudioContext = class {
    state = 'running';
    createOscillator() { throw Error('Test: inget ljud'); }
  };
  t.mock.method(globalThis, 'setTimeout', () => 0);
  await import('../../guldstigen/app.js?test-reward');
  const pin = get('pins').children[0];
  get('pins').handlers.click({target:{closest:()=>pin}});
  get('complete').click();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(warning.mock.callCount(),1);
  assert.equal(get('coins').textContent,1);
  assert.match(get('inline-status').textContent,/guldmynt/);
  assert.equal(get('land').children[0].className,'floatCoin');
});

test('C4: endast rätt förälder, ursprung och kanal får uppdatera en inbäddad vy', async () => {
  mount('guldstigen');
  const sent = [], received = [];
  globalThis.parent = {postMessage:(data, origin)=>sent.push({data,origin})};
  globalThis.ResizeObserver = class { observe(){} };
  document.querySelector = ()=>({style:{},scrollHeight:10,getBoundingClientRect:()=>({height:10})});
  const {connectBridge} = await import('../../guldstigen/bridge.js');
  const request = connectBridge(m=>received.push(m));
  const data = {channel:'guldstigen-v1',type:'snapshot'};
  const event = {origin:location.origin, source:parent, data};
  const send = window.handlers.message;
  send({...event, source:{}});
  send({...event, origin:'https://example.org'});
  send({...event, data:{...data,channel:'other'}});
  assert.equal(received.length,0);
  send(event);
  assert.deepEqual(received,[data]);
  const result = request('done',{taskId:'fictional'});
  const last = sent.at(-1);
  assert.equal(last.origin,location.origin);
  const reply = {...data,type:'result',id:last.data.id,value:true};
  send({...event,source:{},data:{...reply,value:false}});
  send({...event,data:reply});
  assert.equal(await result,true);
});

test('C4: arbetsdagar, veckoskifte och skottår i Guldstigen', async () => {
  const {catchDate,periodEnd,periodDate} = await import('../../guldstigen/calendar.js');
  assert.equal(catchDate('1','2026-12-11'),'2026-12-14');
  assert.equal(catchDate('0','2026-12-13'),'2026-12-14');
  assert.equal(catchDate('7','2026-12-11'),'2026-12-18');
  assert.equal(periodDate('week','2027-01-01'),'2026-12-28');
  assert.equal(periodEnd({scope:'month',date:'2028-02-01'}),'2028-02-29');
});
