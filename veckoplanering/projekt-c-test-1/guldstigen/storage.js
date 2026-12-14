const memory = new Map();
export function readStored(key) { return memory.get(key) ?? null; }
export function storeLocal(key, value) { memory.set(key, value); return true; }
