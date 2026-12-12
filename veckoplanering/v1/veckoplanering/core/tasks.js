import { validPlanDate, weekStart } from './dates.js';

function targetOK(p) {
  if (p?.scope === 'undated') return p.date === null;
  if (!p || !validPlanDate(p.date)) return false;
  return p.scope === 'day' || p.scope === 'week' && weekStart(p.date) === p.date || p.scope === 'month' && p.date.endsWith('-01');
}
function assertPlan(d) {
  if (!d || d.version !== 1 || !Array.isArray(d.tasks) || d.plannedTasks !== undefined && !Array.isArray(d.plannedTasks)) throw Error('Listfilen har ett oväntat format. Ingenting har skrivits över.');
  const planned = d.plannedTasks || [],
    ids = new Set();
  if (d.tasks.length + planned.length > 4000) throw Error('Listan innehåller för många uppgifter.');
  for (const [items, isPlan] of [[d.tasks, false], [planned, true]]) for (const t of items) {
    if (!t || typeof t.id !== 'string' || !t.id || t.id.length > 100 || ids.has(t.id) || !targetOK(isPlan ? t : {
      scope: 'day',
      date: t.date
    }) || isPlan && !['week', 'month', 'undated'].includes(t.scope) || typeof t.title !== 'string' || !t.title.trim() || t.title.length > 140 || t.done !== undefined && typeof t.done !== 'boolean') throw Error('En uppgift har ogiltigt format. Ingenting har skrivits över.');
    ids.add(t.id);
  }
  return d;
}
function planChange(doc, m) {
  const op = m.operation,
    scope = m.scope === undefined ? 'day' : m.scope,
    source = {
      scope,
      date: m.date
    },
    id = m.taskId;
  if (!['add', 'done', 'move', 'rename'].includes(op) || !targetOK(source) || typeof id !== 'string' || !id || id.length > 100 || (op === 'add' || op === 'rename' || m.title !== undefined) && (typeof m.title !== 'string' || !m.title.trim() || m.title.length > 140) || op === 'done' && typeof m.done !== 'boolean' || op === 'move' && !targetOK(m.target)) throw Error('Uppgiften saknar giltiga uppgifter.');
  const tasks = doc.tasks,
    planned = doc.plannedTasks || [];
  const daily = tasks.find(t => t.id === id),
    deferred = planned.find(t => t.id === id),
    task = daily || deferred;
  const from = daily ? 'day' : deferred?.scope;
  if (op !== 'add' && (!task || from !== scope || task.date !== source.date)) throw Error('Uppgiften flyttades eller togs bort på en annan enhet.');
  if (m.expectedTitle !== undefined && (task?.title !== m.expectedTitle || !!task.done !== m.expectedDone)) throw Error('Uppgiften ändrades på en annan enhet. Kontrollera den aktuella texten.');
  if (op === 'add' && task) throw Error('Uppgiftens ID används redan.');
  if (op === 'rename' && task.title === m.title.trim() || op === 'done' && !!task.done === m.done || op === 'move' && m.target.scope === scope && m.target.date === source.date) return {
    data: doc,
    value: false
  };
  const patch = (list, record) => list.map(t => t.id === id ? record : t);
  let a = tasks,
    b = planned;
  if (op === 'done' || op === 'rename') {
    const record = {
      ...task,
      ...(op === 'done' ? {
        done: m.done
      } : {}),
      ...(m.title !== undefined ? {
        title: m.title.trim()
      } : {})
    };
    if (daily) a = patch(tasks, record);else b = patch(planned, record);
  } else {
    const to = op === 'move' ? m.target : source;
    const record = op === 'move' ? {
      ...task,
      date: to.date,
      ...(m.title !== undefined ? {
        title: m.title.trim()
      } : {})
    } : {
      id,
      date: to.date,
      title: m.title.trim(),
      done: false
    };
    delete record.scope;
    // A moved task no longer belongs to the original timed calendar block.
    if (op === 'move' && m.expectedTitle === undefined) delete record.blockId;
    if (to.scope !== 'day') record.scope = to.scope;
    if (op === 'move' && from === to.scope) {
      if (daily) a = patch(tasks, record);else b = patch(planned, record);
    } else {
      if (op === 'move') {
        if (daily) a = tasks.filter(t => t.id !== id);else b = planned.filter(t => t.id !== id);
      }
      if (to.scope === 'day') a = [...a, record];else b = [...b, record];
    }
  }
  return {
    data: assertPlan({
      ...doc,
      tasks: a,
      ...(b.length || doc.plannedTasks ? {
        plannedTasks: b
      } : {})
    }),
    value: true
  };
}

export { assertPlan, planChange, targetOK };
