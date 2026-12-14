import { validPlanDate } from './dates.js';
import { assertPlan } from './tasks.js';

function gradeValue(b, k) {
  if (k === 'done') return !!b.done;
  const v = b.grading?.[k];
  if (k === 'note') return typeof v === 'string' ? v : '';
  if (k === 'planDate') return validPlanDate(v) ? v : '';
  if (k === 'planTime') return validGradeTime(v) ? v : '';
  if (!Number.isSafeInteger(v) || v < 0 || v > 9999) return null;
  return k !== 'estimate' || [0, 25, 50, 75, 100].includes(v) ? v : null;
}
function validGradeTime(v) {
  return typeof v === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
}
function checkGradeCounts(values) {
  const {
    group,
    submitted,
    marked,
    planDate,
    planTime
  } = values;
  if (planDate && !validPlanDate(planDate) || planTime && !validGradeTime(planTime)) return 'Välj ett giltigt datum och klockslag.';
  if (planTime && !planDate) return 'Välj ett datum för rättningen innan du anger klockslag.';
  if (group !== null && submitted !== null && submitted > group) return 'Antalet inlämnade kan inte vara större än gruppen.';
  if (marked !== null && (submitted !== null && marked > submitted || group !== null && marked > group)) return 'Antalet rättade kan inte vara större än antalet inlämnade eller gruppens storlek.';
  return '';
}
function updateGradePlan(b, todo) {
  const date = gradeValue(b, 'planDate'),
    time = gradeValue(b, 'planTime');
  const old = b.grading?.planTaskId;
  const task = [...todo.tasks, ...(todo.plannedTasks ?? [])].find(t => t.id === old);
  const tasks = todo.tasks.filter(t => t.id !== old);
  const next = {
    ...todo,
    tasks
  };
  if (todo.plannedTasks) next.plannedTasks = todo.plannedTasks.filter(t => t.id !== old);
  if (date) {
    const id = task?.id || crypto.randomUUID();
    const head = (time ? time + ' · ' : '') + 'Rätta: ';
    let title = [...(head + b.title)].slice(0, 136).join('');
    // Keep the UTF-16 length within the shared task-file limit, including for emoji.
    while (title.length > 137) title = [...title].slice(0, -1).join('');
    if (title !== head + b.title) title += '…';
    const record = {
      ...task,
      id,
      date,
      title,
      done: !!task?.done
    };
    delete record.scope;
    tasks.push(record);
    b.grading.planTaskId = id;
  } else delete b.grading.planTaskId;
  return assertPlan(next);
}

export { checkGradeCounts, gradeValue, updateGradePlan };
