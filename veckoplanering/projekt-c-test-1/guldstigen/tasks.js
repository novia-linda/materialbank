import { el } from './dom.js';
import {linkIcon} from '../veckoplanering/material-icons.js';

export function initTasks(container, { here, isBusy, setBusy, perform, render, notice, moveButton, saveDone }) {
  let titleEdit = null;
  function taskWithPen(control, item) {
    const wrap = el('div', 'taskWithPen'),
      pen = el('button', 'taskPen', '✎');
    pen.type = 'button';
    pen.title = 'Redigera uppgift';
    pen.setAttribute('aria-label', 'Redigera ' + item.title);
    pen.disabled = isBusy();
    pen.onclick = () => {
      if (isBusy()) return;
      titleEdit = {
        id: item.id,
        from: here(),
        title: item.title,
        done: !!item.done,
        draft: item.title,
        error: ''
      };
      render();
      const input = container.querySelector('.taskEditor input');
      input.focus();
      input.select();
    };
    wrap.append(control, pen);
    return wrap;
  }
  function taskEditor(item) {
    const edit = titleEdit,
      form = el('form', 'taskEditor'),
      input = el('input', 'text'),
      actions = el('div', 'taskEditorActions');
    input.required = true;
    input.maxLength = 140;
    input.value = edit.draft;
    input.disabled = isBusy();
    input.setAttribute('aria-label', 'Uppgiftstext');
    input.oninput = () => {
      edit.draft = input.value;
      input.setCustomValidity('');
    };
    const save = el('button', 'btn primary', 'Spara'),
      cancel = el('button', 'btn quiet', 'Avbryt');
    save.type = 'submit';
    cancel.type = 'button';
    save.disabled = cancel.disabled = isBusy();
    function finish() {
      titleEdit = null;
      render();
      Array.from(container.querySelectorAll('.taskPen')).find(p => p.closest('li').dataset.task === item.id)?.focus();
    }
    cancel.onclick = () => {
      if (!isBusy()) finish();
    };
    input.onkeydown = e => {
      if (e.key === 'Escape' && !isBusy()) {
        e.preventDefault();
        finish();
      }
    };
    form.onsubmit = async e => {
      e.preventDefault();
      if (isBusy()) return;
      const title = input.value.trim();
      if (!title) {
        input.setCustomValidity('Skriv en uppgiftstext.');
        input.reportValidity();
        return;
      }
      if (title === edit.title) {
        finish();
        return;
      }
      setBusy(true);
      input.disabled = save.disabled = cancel.disabled = true;
      try {
        await perform('rename', {
          taskId: edit.id,
          ...edit.from,
          title,
          expectedTitle: edit.title,
          expectedDone: edit.done
        });
        setBusy(false);
        finish();
        notice('Uppgiftstexten är sparad.');
      } catch (err) {
        setBusy(false);
        edit.error = err.message;
        render();
      }
    };
    actions.append(save, cancel);
    form.append(input, actions);
    if (edit.error) {
      const error = el('p', 'error', edit.error);
      error.setAttribute('role', 'alert');
      form.append(error);
    }
    return form;
  }
  function drawTasks(list, plain, selected, unavailable) {
    if (titleEdit && !list.some(item => item.id === titleEdit.id)) titleEdit = null;
    container.replaceChildren(...list.map((item, i) => {
      const li = el('li', 'taskLine');
      li.dataset.task = item.id;
      if (titleEdit?.id === item.id && (plain || selected === item.id)) {
        li.append(taskEditor(item));
        return li;
      }
      function appendLinks(){
        if(!Array.isArray(item.materialLinks)||!item.materialLinks.length)return;
        const group=el('div','goldMaterial');
        for(const link of item.materialLinks)group.append(linkIcon(link));
        li.append(group);
      }
      if (plain) {
        const label = el('label', 'plainTask'),
          check = el('input');
        check.type = 'checkbox';
        check.checked = !!item.done;
        check.disabled = isBusy() || unavailable;
        const title = el('span', 'taskName' + (item.done ? ' isChecked' : ''), item.title);
        label.append(check, title);
        li.append(taskWithPen(label, item), moveButton(item));
        appendLinks();
        check.onchange = () => saveDone(item, check.checked, true);
        return li;
      }
      const b = el('button', 'taskButton' + (item.done ? ' completed' : ''));
      b.type = 'button';
      b.dataset.id = item.id;
      b.setAttribute('aria-pressed', String(item.id === selected));
      const icon = el('span', 'taskIcon', item.done ? '✓' : i + 1);
      icon.setAttribute('aria-hidden', 'true');
      b.append(icon, el('span', 'taskName', item.title));
      if (item.done) b.setAttribute('aria-label', item.title + ', klart');
      li.append(item.id === selected ? taskWithPen(b, item) : b, moveButton(item));
      appendLinks();
      return li;
    }));
  }
  function keepEditor(id) {
    if (titleEdit?.id !== id) titleEdit = null;
  }
  return { drawTasks, keepEditor };
}
