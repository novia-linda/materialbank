import test from 'node:test';
import assert from 'node:assert/strict';
import { planChange, assertPlan } from '../core/tasks.js';
import { calendarWeek, parseWeek, weekStart, validPlanDate } from '../core/dates.js';
import { updateGradePlan, checkGradeCounts } from '../core/grading.js';
import { bytes, saveTasks, commitFiles, verifyPrivate } from '../core/github.js';
const day = {
  scope: 'day',
  date: '2026-12-14'
};
const original = () => ({
  version: 1,
  tasks: [{
    id: 'one',
    title: 'Prov',
    date: day.date,
    done: true,
    note: 'Behåll'
  }]
});
const grade = () => ({
  title: 'Prov',
  grading: {
    planTaskId: 'one',
    planDate: '2026-12-15'
  }
});
const move = (doc, from, target) => planChange(doc, {
  ...from,
  operation: 'move',
  taskId: 'one',
  target
}).data;
for (const target of [{
  scope: 'undated',
  date: null
}, {
  scope: 'week',
  date: '2026-12-21'
}, {
  scope: 'month',
  date: '2027-01-01'
}]) {
  test('Flytta till ' + target.scope + ' och tillbaka', () => {
    const doc = move(original(), day, target);
    assert.deepEqual(move(doc, target, day).tasks, original().tasks);
    assert.throws(() => move(doc, day, target), /annan enhet/);
  });
  test('Omplanering efter ' + target.scope + ' bevarar ID, status och egna fält', () => {
    const doc = move(original(), day, target);
    doc.plannedTasks.push({
      ...doc.plannedTasks[0],
      id: 'two'
    });
    const b = grade();
    const next = updateGradePlan(b, doc);
    assert.deepEqual(next.tasks, [{
      ...original().tasks[0],
      title: 'Rätta: Prov',
      date: b.grading.planDate
    }]);
    assert.deepEqual(next.plannedTasks.map(t => t.id), ['two']);
    assert.equal(b.grading.planTaskId, 'one');
    assert.equal(doc.plannedTasks.length, 2);
  });
  test('Rensa planering efter ' + target.scope, () => {
    const b = grade();
    b.grading.planDate = '';
    const next = updateGradePlan(b, move(original(), day, target));
    assert.equal(next.tasks.length + next.plannedTasks.length, 0);
    assert.equal(b.grading.planTaskId, undefined);
  });
}
test('Veckor vid årsskifte och skottdagar', () => {
  assert.equal(calendarWeek(Date.parse('2027-01-01')), '2026-W53');
  assert.equal(weekStart('2027-01-03'), '2026-12-28');
  assert.equal(parseWeek('2027-W53'), null);
  assert.equal(validPlanDate('2028-02-29'), true);
  assert.equal(validPlanDate('2026-02-29'), false);
});
test('Validering av uppgifter och antal', () => {
  const d = original();
  assert.throws(() => assertPlan({
    ...d,
    plannedTasks: [{
      ...d.tasks[0],
      scope: 'undated',
      date: null
    }]
  }));
  assert.throws(() => planChange(d, {
    ...day,
    operation: 'rename',
    title: 'X',
    taskId: 'one',
    expectedTitle: 'Y',
    expectedDone: true
  }));
  assert.ok(checkGradeCounts({
    submitted: 3,
    marked: 4,
    group: 5
  }));
});
test('Ny rättning med lång rubrik och klockslag', () => {
  const b = {
    title: 'Ö🎯'.repeat(90),
    grading: {
      planDate: day.date,
      planTime: '09:45'
    }
  };
  const next = updateGradePlan(b, original());
  assert.equal(next.tasks[1].id, b.grading.planTaskId);
  assert.ok(next.tasks[1].title.length <= 140);
  assert.match(next.tasks[1].title, /09:45/);
});
const info = {
  full_name: 'novia-linda/data',
  default_branch: 'main',
  private: true
};
const file = (doc, n) => ({
  type: 'file',
  content: bytes(JSON.stringify(doc)),
  encoding: 'base64',
  sha: n.repeat(40)
});
test('Samtidig ändring läses om före nytt försök', async t => {
  const newer = original();
  newer.tasks.push({
    id: 'two',
    date: day.date,
    title: 'Ny'
  });
  const replies = [info, file(original(), 'a'), 409, file(newer, 'b'), {}];
  let last;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (options.method === 'PUT') last = JSON.parse(options.body);
    const x = replies.shift();
    return x === 409 ? new Response('', {
      status: 409
    }) : Response.json(x);
  });
  await saveTasks('dummy', d => planChange(d, {
    ...day,
    operation: 'done',
    taskId: 'one',
    done: false
  }), () => {});
  assert.equal(last.sha, 'b'.repeat(40));
  const doc = JSON.parse(Buffer.from(last.content, 'base64'));
  assert.equal(doc.tasks[0].done, false);
  assert.equal(doc.tasks[1].title, 'Ny');
});
test('Avbryt för offentligt datalager', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({
    ...info,
    private: false
  }));
  await assert.rejects(verifyPrivate('dummy'));
});
test('Två filer sparas tillsammans utan tvingad uppdatering', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, o) => {
    calls.push(JSON.parse(o.body));
    return Response.json({
      sha: 'a'.repeat(40)
    });
  });
  await commitFiles('dummy', 'parent', 'base', [['test1', {}], ['test2', {}]], 'Test');
  assert.equal(calls[0].tree.length, 2);
  assert.deepEqual(calls[1].parents, ['parent']);
  assert.equal(calls[2].force, false);
});
