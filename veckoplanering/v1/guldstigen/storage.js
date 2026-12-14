function readStored(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function storeLocal(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
export { readStored, storeLocal };
