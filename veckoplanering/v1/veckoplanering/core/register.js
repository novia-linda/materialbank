import { api, repo, taskPath, commitFiles, verifyPrivate, decodeFile, retrieve, shaOK } from './github.js';
import { validate, update } from './material.js?v=cherry-2';
const file = 'veckoplanering/inbox/material.json';
const dir = file.slice(0, file.lastIndexOf('/') + 1);
const cache = new Map();
async function snapshot(key, ref) {
  const head = ref === 'main' ? (await api(repo + '/git/ref/heads/main', key)).object?.sha : ref;
  if (!shaOK(head)) throw Error('Ogiltig registerversion.');
  const entries = await api(repo + '/contents/' + dir.slice(0,-1) + '?ref=' + head, key);
  if (!Array.isArray(entries) || entries.length >= 1000) throw Error('Kontrollera registermappen innan fler poster sparas.');
  const files = new Map(entries.map(x => [x.path, x.sha]));
  async function read(path) {
    const sha = files.get(path);
    if (!shaOK(sha)) throw Error('En registerfil saknas.');
    if (!cache.has(sha)) {
      const data = await api(repo + '/contents/' + path + '?ref=' + head, key);
      if (data.sha !== sha) throw Error('Fel registerversion.');
      cache.set(sha, decodeFile(data));
    }
    return structuredClone(cache.get(sha));
  }
  const doc = validate(await read(file));
  const items = new Map(doc.items.map(x => [x.id,x]));
  const paths = new Map();
  const count = entries.filter(e => /^post-[1-9][0-9]*\.json$/.test(e.name)).length;
  for (let n=1; n<=count; n++) {
    const path = dir + 'post-' + n + '.json';
    const item = await read(path);
    if (paths.has(item.id)) throw Error('Dubbelt post-ID.');
    paths.set(item.id,path);
    items.set(item.id,item);
  }
  for (const sha of cache.keys()) if (!entries.some(e => e.sha === sha)) cache.delete(sha);
  return {doc:validate({...doc,items:[...items.values()]}),paths,next:dir+'post-'+(count+1)+'.json'};
}
export async function readRegister(key, ref = 'main') {
  return (await snapshot(key,ref)).doc;
}
export async function saveMaterial(key, change) {
  await verifyPrivate(key);
  for (let attempt = 0; attempt < 3; attempt++) {
    const head = (await api(repo + '/git/ref/heads/main', key)).object?.sha;
    if (!shaOK(head)) throw Error('Kunde inte läsa aktuell version.');
    const needsTasks = change.target || change.base.taskId && change.patch.links;
    const [commit, {doc,paths,next}, list] = await Promise.all([api(repo + '/git/commits/' + head, key), snapshot(key, head), needsTasks ? retrieve(key, head) : null]);
    if (!shaOK(commit.tree?.sha)) throw Error('Kunde inte kontrollera versionen.');
    const result = update(doc, list?.data, change);
    const files = [[paths.get(result.item.id) || next, result.item]];
    if (result.tasks) files.push([taskPath, result.tasks]);
    if (files.some(([, d]) => new TextEncoder().encode(JSON.stringify(d, null, 2)).length > 1000000)) throw Error('Registret behöver delas upp innan mer kan sparas.');
    try {
      await commitFiles(key, head, commit.tree.sha, files, 'Uppdatera materialregistret');
      return result;
    } catch (e) {
      if (attempt === 2 || ![409, 422].includes(e.code)) throw e;
    }
  }
}
