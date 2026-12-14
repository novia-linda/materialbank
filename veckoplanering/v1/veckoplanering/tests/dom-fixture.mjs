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
  select() {}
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

export { Element, mount };
