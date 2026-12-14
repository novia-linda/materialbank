import fixture from './fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Minimal elements for module startup and event wiring. No layout or browser APIs tested.
class Element {
  tagName='INPUT';
  children = [];
  value = '';
  dataset = {};
  handlers = {};
  parentElement = {insertBefore(node,before){node.nextElementSibling=before;}};
  attributes = {};
  style = {
    setProperty() {},
    removeProperty() {}
  };
  classList = {
    add() {},
    remove() {},
    toggle() {},
    contains() {
      return false;
    }
  };
  addEventListener(event, fn) {
    this.handlers[event] = fn;
  }
  append(...nodes) {
    this.children.push(...nodes);
  }
  replaceChildren(...nodes) {
    this.children = nodes;
  }
  setAttribute(k, v) {
    this.attributes[k] = v;
  }
  getAttribute(k) { return this.attributes[k] ?? null; }
  hasAttribute(k) {
    return k in this.attributes;
  }
  removeAttribute(k) {
    delete this.attributes[k];
  }
  closest() {
    return new Element();
  }
  querySelector() {
    return new Element();
  }
  querySelectorAll() {
    return [];
  }
  showModal() {
    this.open = true;
  }
  close() {
    this.open = false;
  }
  get options() {
    return this.children;
  }
  get selectedOptions() {
    return this.children.filter(n => n.value === this.value);
  }
  focus() {}
  click(){this.onclick()}
}
function mount(name) {
  const html = readFileSync(new URL('../../' + name + '/index.html', import.meta.url), 'utf8');
  const entries = new Map(Array.from(html.matchAll(/\bid="([^"]+)"/g), m => [m[1], new Element()]));
  for (const [id, el] of entries) el.replaceWith = replacement => entries.set(id,replacement); 
  const get = id => {
    assert.ok(entries.has(id), 'Unknown element ' + id);
    return entries.get(id);
  };
  if (name === 'guldstigen') get('add-btn').form = get('add-form');
  globalThis.document = Object.assign(new Element(), {
    documentElement: new Element(),
    body: new Element(),
    getElementById: get,
    createElement: tag => Object.assign(new Element(),{tagName:tag.toUpperCase()}),
    createElementNS: () => new Element()
  });
  globalThis.location = new URL('http://localhost/' + name + '/?week=2026-W51');
  globalThis.window = globalThis.parent = new Element();
  globalThis.matchMedia = () => ({
    matches: false, addEventListener() {}
  });
  globalThis.requestAnimationFrame = () => {};
  globalThis.fetch = () => {
    throw Error('Unexpected request');
  };
  return get;
}
test('Veckovyn starts and changes views with a sample week', async () => {
  const get = mount('veckoplanering');
  await import('../app.js');
  const {
    state
  } = await import('../state.js');
  assert.equal(get('week').value, '2026-W51');
  get('weekPick').onclick();
  assert.ok(get('calendarDialog').open);
  get('closeCalendar').onclick();
  const realNow = Date.now;
  try {
    Date.now = () => Date.parse('2026-12-13T21:59Z');
    get('weekToday').click();
    assert.equal(state.current, '2026-W50');
    Date.now = () => Date.parse('2026-12-13T22:01Z');
    get('weekToday').click();
    assert.equal(state.current, '2026-W51');
  } finally { Date.now = realNow; }
  get('modeGold').onclick();
  assert.equal(get('goldView').hidden,true);
  assert.equal(get('githubDialog').open,true);
  get('closeGithub').onclick();
  get('modeWeek').onclick();
  assert.equal(get('goldView').hidden, true);
  get('modeInbox').onclick();
  assert.equal(get('githubDialog').open,true);
  get('token').value='dummy';
  const {
    week,
    todo,
    request
  } = fixture();
  (await import('../core/github.js')).useTestData(request);
  await get('connect').handlers.submit({preventDefault(){}});
  assert.equal(get('token').value,'');
  assert.equal(get('inboxView').hidden,false);
  await get('modeGold').onclick();
  assert.equal(get('goldView').hidden,false);
  await get('modeWeek').onclick();
  assert.equal(state.data.blocks.length, 1);
  const now = Date.now;
  try {
    Date.now = () => Date.parse('2026-12-14T22:01Z');
    get('logOpen').onclick();
    assert.equal(get('logDay').value, '2026-12-15');
  } finally { Date.now = now; }
  get('meetingMode').onclick();
  assert.equal(get('meetingCategoryField').hidden, false);
  get('meetingName').value = 'Möte';
  get('logDay').value = '2026-12-15';
  await get('logForm').handlers.submit({
    preventDefault() {}
  });
  assert.equal(week.blocks.length, 2, get('logMessage').textContent);
  await get('modeTable').onclick();
  assert.equal(get('tableView').hidden, false);
  get('tableCourse').value = 'TEST';
  get('tableCourse').handlers.input();
  get('moodleExport').onclick();
  assert.match(get('exportCode').value, /Provexempel/);
  get('modeGrade').onclick();
  assert.equal(get('gradeView').hidden, false);
  get('gradeResults').children[0].children[0].onclick();
  get('gradePlanDate').value = '2026-12-15';
  await get('gradeForm').handlers.submit({
    preventDefault() {}
  });
  assert.equal(todo.tasks.length, 1, get('gradeMessage').textContent);
  assert.equal(todo.tasks[0].id, 'one');
  assert.equal(todo.plannedTasks.length, 0);
  assert.equal(week.blocks[0].grading.planDate, '2026-12-15');
  await get('modeInbox').onclick();
  assert.equal(get('inboxView').hidden,false);
  assert.equal(get('matCount').textContent,'3',get('matNote').textContent);
  assert.equal(get('matResults').children.length,3);
  get('matSearch').value='processförbättring';
  get('matSearch').oninput();
  assert.equal(get('matResults').children[0].className,'matRow');
  assert.equal(get('matResults').children.length,1);
  get('disconnect').onclick();
  assert.equal(state.token, '');
  assert.equal(state.data, null);
});
test('Guldstigen starts in demo mode and accepts undated tasks', async () => {
  const get = mount('guldstigen');
  await import('../../guldstigen/app.js');
  get('undated').onclick();
  assert.equal(get('page-title').textContent, 'Uppgifter utan datum');
  get('new-task').value = 'Test';
  await get('add-form').handlers.submit({
    preventDefault() {}
  });
  assert.match(get('progress-summary').textContent, /0 av 1/);
});

test('Inbäddad Guldstigen: I dag från månadsvyn följer inte det valda datumet', async () => {
  const get = mount('guldstigen');
  let bar, calls = 0;
  document.querySelector = () => ({ before(row) {bar = row;} });
  const actions=[];
  const {initGoldMenu} = await import('../../guldstigen/mobile-gold.js');
  const update = initGoldMenu({
    today: ()=>'2026-12-14', pick: assert.fail, goToday:()=>calls++,
    shift: delta=>actions.push(delta), showList: value=>actions.push(value),
    changeScope: scope=>actions.push(scope), toggleSound:()=>actions.push('audio'),
    catchOpen:()=>false, soundLabel:()=> 'Ljud på', toggleCatch:()=>actions.push('catch')
  });
  update({scope:'month',date:'2026-12-01',list:false,canPrev:true,canNext:true});
  bar.children[1].click();
  bar.children[3].click();
  for(const [menu,option] of [[0,2],[4,2],[5,3],[5,4]]){
    bar.children[menu].click();
    get('goldOptions').children[option].click();
  }
  assert.deepEqual(actions,[-1,1,true,'week','catch','audio']);
  bar.children[2].click();
  const picker = get('picker');
  assert.match(picker.innerHTML, /aria-current="date">14</);
  assert.match(picker.innerHTML, /data-a="today">I dag/);
  picker.onclick({target:{closest:()=>({dataset:{a:'today'}})}});
  assert.equal(calls,1);
  assert.equal(picker.open,false);
});

test('Mobil: låsning, knoppens startläge och glitter på rätt uppgifts-ID', async t => {
  const get = mount('veckoplanering');
  const watchers = new Map();
  globalThis.MutationObserver = class {
    constructor(fn){this.fn=fn}
    observe(el){watchers.set(el,this.fn)}
  };
  globalThis.cancelAnimationFrame=()=>{};
  let bar;
  get('weekControls').after = row => {bar=row};
  const {state} = await import('../state.js');
  const {lock} = await import('../ui.js');
  const {reflectWeek} = await import('../navigation.js?v=shared-1');
  state.current='2026-W51';
  reflectWeek(state.current);
  const menus={};
  for(const id of ['tableView','gradeView'])get(id).prepend=row=>{menus[id]=row.children};
  const blossom=new Element();
  const petals=Array.from({length:5},()=>new Element());
  blossom.querySelectorAll=()=>petals;
  document.querySelector=()=>blossom;
  await import('../mobile-tools.js');
  assert.equal(bar.children[1].textContent,'V 51 ▾');
  for(const disabled of [true,false]){
    lock(disabled);
    assert.equal(get('weekToday').disabled,disabled);
    assert.equal(bar.children[3].disabled,disabled);
  }
  // No desktop onclick handlers wired on this mount.
  get('week').value=state.current;
  bar.children[2].click();
  assert.equal(state.current,'2026-W52');
  bar.children[0].click();
  assert.equal(state.current,'2026-W51');
  bar.children[1].click();
  assert.equal(get('calendarDialog').open,true);
  get('calendarDialog').close();
  state.token='dummy';
  state.missingWeek=state.current;
  lock(false);
  assert.equal(bar.children[5].disabled,false);
  bar.children[5].click();
  assert.equal(get('meetingMode').getAttribute('aria-pressed'),'true');
  get('logDialog').close();
  bar.children[4].click();
  assert.equal(get('timeMode').getAttribute('aria-pressed'),'true');
  const {week}=fixture();
  state.whole=week.blocks.map(block=>({...block,week:week.week}));
  state.loadedTable=true;
  const {renderTable}=await import('../calendar.js');
  get('tableCourse').value='TEST';
  renderTable();
  assert.equal(menus.tableView[5].disabled,false);
  menus.tableView[5].click();
  assert.match(get('exportCode').value,/Provexempel/);
  menus.tableView.at(-1).click();
  assert.equal(get('tableCourse').value,'');
  assert.equal(menus.tableView[5].disabled,true);
  get('gradeFilter').value='open';
  menus.gradeView.at(-1).click();
  assert.equal(get('gradeFilter').value,'');
  state.token='';
  for(const petal of petals){
    assert.equal(Number(petal.attributes.cy),0);
    assert.equal(petal.attributes.rx,petal.attributes.ry);
    assert.match(petal.attributes.transform,/translate\(0 0\)/);
  }
  t.mock.method(globalThis,'setTimeout',()=>0);
  const box=(taskId,left)=>({dataset:{taskId},getClientRects:()=>[1],
    getBoundingClientRect:()=>({left,top:0,width:20,height:20})});
  document.querySelectorAll=()=>[box('other',10),box('done',90)];
  document.handlers['week-task-completed']({detail:'done'});
  assert.equal(document.body.children[0].style.left,'100px');
});

test('Guldstigen: mobil och dator delar period, datum, lista och ljud', async () => {
  const get=mount('guldstigen');
  location.search='?embed=1';
  globalThis.parent={postMessage(){}};
  globalThis.ResizeObserver=class {observe(){}};
  let bar;
  const main={style:{},scrollHeight:1,getBoundingClientRect:()=>({height:1})};
  document.querySelector=selector=>selector==='main'?main:{before(row){bar=row}};
  await import('../../guldstigen/app.js?test-embedded');
  const choose=(button,item)=>{
    bar.children[button].click();
    get('goldOptions').children[item].click();
  };
  get('scope-month').click();
  get('period-pick').value='2026-12';
  get('period-pick').onchange();
  assert.equal(bar.children[4].textContent,'M');
  bar.children[3].click();
  assert.equal(get('period-pick').value,'2027-01');
  get('period-prev').click();
  assert.equal(get('period-pick').value,'2026-12');
  choose(4,2);
  assert.equal(get('scope-week').getAttribute('aria-pressed'),'true');
  choose(0,2);
  assert.equal(get('show-list').getAttribute('aria-pressed'),'true');
  assert.equal(bar.children[4].textContent,'D');
  choose(5,4);
  assert.equal(get('audio').getAttribute('aria-pressed'),'false');
  get('audio').click();
  assert.equal(get('audio').getAttribute('aria-pressed'),'true');
});
