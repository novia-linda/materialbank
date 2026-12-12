import { assertPlan } from './tasks.js';

const repo = 'https://api.github.com/repos/novia-linda/data';
const taskPath = 'guldstigen/uppgifter.json';
const todoURL = repo + '/contents/' + taskPath;
const shaOK = x => typeof x === 'string' && /^[a-f0-9]{40}$/i.test(x);
function bytes(s) {
  const a = new TextEncoder().encode(s);
  let raw = '';
  for (let i = 0; i < a.length; i += 16000) raw += String.fromCharCode(...a.subarray(i, i + 16000));
  return btoa(raw);
}
// Development entry point can supply a memory-only transport.
let testRequest;
export function useTestData(request) {
  testRequest = request;
}
async function api(url, key, method = 'GET', body) {
  if (url !== repo && !url.startsWith(repo + '/')) throw Error('Felaktig adress.');
  if (testRequest) return testRequest(url, method, body);
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: 'Bearer ' + key,
    'X-GitHub-Api-Version': '2022-11-28'
  };
  if (body) headers['Content-Type'] = 'application/json';
  const r = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    redirect: 'error',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(15000)
  });
  if (!r.ok) {
    const msg = {
      401: 'GitHub godkände inte nyckeln. Kontrollera att den fortfarande gäller.',
      403: 'GitHub nekade åtkomst. Kontrollera nyckelns rättigheter.',
      404: 'GitHub hittade inte listan eller gav inte åtkomst till den.',
      409: 'Listan ändrades samtidigt. Försök igen.',
      422: 'GitHub kunde inte spara listan. Kontrollera åtkomsten och försök igen.'
    };
    throw Object.assign(Error(msg[r.status] || 'GitHub svarade med fel ' + r.status + '.'), {
      code: r.status
    });
  }
  return r.json();
}
async function verifyPrivate(key) {
  const info = await api(repo, key);
  if (info.full_name?.toLowerCase() !== 'novia-linda/data' || info.private !== true || info.visibility && info.visibility !== 'private' || info.archived === true || info.default_branch !== 'main') throw Error('Appen kräver rätt privat datalager med skrivbar huvudgren.');
}
function decodeFile(file) {
  if (file.type !== 'file' || file.encoding !== 'base64' || typeof file.content !== 'string' || file.content.length > 1400000 || !shaOK(file.sha)) throw Error('Ogiltigt filformat. Ingenting har skrivits över.');
  const raw = Uint8Array.from(atob(file.content.replace(/\s/g, '')), c => c.charCodeAt(0));
  return JSON.parse(new TextDecoder('utf-8', {
    fatal: true
  }).decode(raw));
}
async function retrieve(key, ref = 'main') {
  const file = await api(todoURL + '?ref=' + encodeURIComponent(ref), key);
  return {
    data: assertPlan(decodeFile(file)),
    sha: file.sha
  };
}
async function saveTasks(key, apply, onRead) {
  await verifyPrivate(key);
  let current = await retrieve(key);
  for (let i = 0; i < 2; i++) {
    onRead(current.data);
    const {
      data,
      value
    } = apply(current.data);
    assertPlan(data);
    if (data === current.data) return value;
    try {
      await api(todoURL, key, 'PUT', {
        message: 'Uppdatera Guldstigen',
        branch: 'main',
        sha: current.sha,
        content: bytes(JSON.stringify(data, null, 2) + '\n')
      });
      onRead(data);
      return value;
    } catch (e) {
      if (i || ![409, 422].includes(e.code)) throw e;
      const newer = await retrieve(key);
      if (newer.sha === current.sha) throw e;
      current = newer;
    }
  }
}
async function commitFiles(key, parent, baseTree, files, message) {
  const tree = files.map(([path, doc]) => ({
    path,
    mode: '100644',
    type: 'blob',
    content: JSON.stringify(doc, null, 2) + '\n'
  }));
  const root = await api(repo + '/git/trees', key, 'POST', {
    base_tree: baseTree,
    tree
  });
  if (!shaOK(root.sha)) throw Error('Kunde inte förbereda sparandet.');
  const commit = await api(repo + '/git/commits', key, 'POST', {
    message,
    tree: root.sha,
    parents: [parent]
  });
  if (!shaOK(commit.sha)) throw Error('Kunde inte förbereda sparandet.');
  await api(repo + '/git/refs/heads/main', key, 'PATCH', {
    sha: commit.sha,
    force: false
  });
}

export { api, bytes, commitFiles, decodeFile, repo, retrieve, saveTasks, shaOK, taskPath, verifyPrivate };
