const sha = 'a'.repeat(40);
const json = data => ({
  type: 'file',
  sha,
  encoding: 'base64',
  content: btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(data))))
});
export default function fixture() {
  const week = {
    schemaVersion: 1,
    week: '2026-W51',
    monday: '2026-12-14',
    timezone: 'Europe/Helsinki',
    blocks: [{
      id: 'exam',
      title: 'Provexempel',
      category: 'booked',
      recordType: 'Examination',
      date: '2026-12-14',
      start: '10:00',
      end: '11:00',
      courseCode: 'TEST',
      grading: {
        planDate: '2026-12-14',
        planTaskId: 'one'
      }
    }]
  };
  const todo = {
    version: 1,
    tasks: [],
    plannedTasks: [{
      scope: 'undated',
      id: 'one',
      title: 'Rätta: Provexempel',
      date: null,
      done: false
    }]
  };
  let entries;
  return {
    week,
    todo,
    request(url, method, body) {
      const name = new URL(url).pathname.split('/data')[1];
      const result = {
        '': {
          full_name: 'novia-linda/data',
          private: true,
          default_branch: 'main'
        },
        '/contents/veckoplanering/veckor/2026-W51.json': json(week),
        '/contents/guldstigen/uppgifter.json': json(todo),
        '/commits/main': {
          sha
        },
        '/contents/veckoplanering/veckor': [{
          type: 'file',
          name: '2026-W51.json'
        }],
        '/git/ref/heads/main': {
          object: {
            sha
          }
        },
        ['/git/commits/' + sha]: {
          tree: {
            sha
          }
        },
        '/git/trees': {
          sha
        },
        '/git/commits': {
          sha
        },
        '/git/refs/heads/main': {}
      }[name];
      if (name === '/git/trees') entries = body.tree;
      if (name === '/git/refs/heads/main') for (const e of entries) Object.assign(e.path.startsWith('guld') ? todo : week, JSON.parse(e.content));
      if (method === 'PUT') Object.assign(name.includes('guldstigen') ? todo : week, JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(body.content), c=>c.charCodeAt(0)))));
      if (!result) throw Error('Testdata finns bara för vecka 51. ' + name);
      return result;
    }
  };
};
