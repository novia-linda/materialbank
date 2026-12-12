import { api, repo, taskPath, commitFiles, verifyPrivate, decodeFile, retrieve, shaOK } from './github.js';
import { validate, update } from './material.js?v=cherry-2';
const file = 'veckoplanering/inbox/material.json';
export async function readRegister(key, ref = 'main') {
  const data = await api(repo + '/contents/' + file + '?ref=' + ref, key);
  return validate(decodeFile(data));
}
export async function saveMaterial(key, change) {
  await verifyPrivate(key);
  for (let attempt = 0; attempt < 3; attempt++) {
    const head = (await api(repo + '/git/ref/heads/main', key)).object?.sha;
    if (!shaOK(head)) throw Error('Kunde inte läsa aktuell version.');
    const needsTasks = change.target || change.base.taskId && change.patch.links;
    const [commit, doc, list] = await Promise.all([api(repo + '/git/commits/' + head, key), readRegister(key, head), needsTasks ? retrieve(key, head) : null]);
    if (!shaOK(commit.tree?.sha)) throw Error('Kunde inte kontrollera versionen.');
    const result = update(doc, list?.data, change);
    const files = [[file, result.register]];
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
