import test from 'node:test';
import assert from 'node:assert/strict';
import fixture from './fixture.mjs';
import { update, visible, validate, folder, localDate, checkLink } from '../core/material.js';
import { planChange } from '../core/tasks.js';
import { saveMaterial, readRegister } from '../core/register.js';
import { useTestData } from '../core/github.js';
test('Sökning inkluderar historik, placering och datum', () => {
  const {
    items
  } = fixture().register;
  assert.equal(visible(items, {
    tab: 'inbox'
  }).length, 3);
  assert.equal(visible(items, {
    tab: 'all'
  }).length, 5);
  assert.equal(visible(items, {
    course: 'BIS',
    site: 'Notion',
    from: localDate(),
    text: 'lektion checkout'
  }).length, 1);
  assert.equal(visible(items, {
    tab: 'archive'
  }).length, 1);
});
test('Papperskorg i 30 dagar och återställning', () => {
  const {
      register
    } = fixture(),
    base = register.items[0];
  const deleted = new Date().toISOString();
  const next = update(register, null, {
    base,
    patch: {
      deleted
    }
  });
  assert.equal(visible(next.register.items, {
    tab: 'trash'
  }).length, 1);
  assert.equal(visible(next.register.items, {
    tab: 'all'
  }).length, 4);
  assert.equal(visible(next.register.items, {
    tab: 'trash'
  }, Date.parse(deleted) + 30 * 86400000).length, 0);
  assert.equal(folder(update(next.register, null, {
    base: next.item,
    patch: {
      deleted: null
    }
  }).item), 'inbox');
});
test('Senare kommer tillbaka på valt datum', () => {
  const item = {
    folder: 'later',
    until: '2027-01-01'
  };
  assert.equal(folder(item, '2026-12-31'), 'later');
  assert.equal(folder(item, '2027-01-01'), 'inbox');
});
for (const [scope, date] of [['undated', null], ['day', '2026-12-15'], ['week', '2026-12-14'], ['month', '2026-12-01']]) {
  test('Gemensam överföring till ' + scope + ' behåller länkar efter flytt och redigering', async () => {
    const sample = fixture();
    useTestData(sample.request);
    const base = (await readRegister('test')).items[0];
    const change = {
      base,
      patch: {},
      target: {
        scope,
        date
      }
    };
    const {
      item
    } = await saveMaterial('test', change);
    assert.equal(folder(item), 'archive');
    const find = () => [...sample.todo.tasks, ...sample.todo.plannedTasks].find(t => t.id === item.taskId);
    assert.equal(find().materialLinks.length, 2);
    await assert.rejects(saveMaterial('test', {
      ...change,
      base: item
    }), /redan/);
    const moved = planChange(sample.todo, {
      operation: 'move',
      scope,
      date,
      taskId: item.taskId,
      target: {
        scope: 'day',
        date: '2026-12-16'
      }
    });
    Object.assign(sample.todo, moved.data);
    const links = [...item.links, {
      site: 'Moodle',
      url: 'https://moodle.org/'
    }];
    await saveMaterial('test', {
      base: item,
      patch: {
        links
      }
    });
    assert.equal(find().date, '2026-12-16');
    assert.deepEqual(find().materialLinks, links);
  });
}
test('Skydd vid samtidig redigering och AI-uppdatering', () => {
  const {
      register
    } = fixture(),
    base = register.items[0];
  const patch = {
    star: true,
    notes: 'Min anteckning',
    links: [{
      site: 'Moodle',
      url: 'https://moodle.org/'
    }]
  };
  const a = update(register, null, {
    base,
    patch
  }, '2027-01-01T10:00:00Z');
  assert.throws(() => update(a.register, null, {
    base,
    patch: {
      notes: 'X'
    }
  }), /ändrats/);
  const b = update(a.register, null, {
    base: a.item,
    source: 'assistant',
    patch: {
      notes: 'X',
      title: 'Version två',
      links: base.links
    }
  });
  assert.equal(b.item.notes, patch.notes);
  assert.equal(b.item.links.length, 3);
  assert.equal(b.item.history.length, 1);
});
test('Ogiltiga länkar och dubbla ID stoppas', () => {
  const {
    register
  } = fixture();
  assert.throws(() => checkLink({
    site: 'Moodle',
    url: 'javascript:alert(1)'
  }));
  register.items.push(register.items[0]);
  assert.throws(() => validate(register));
});
