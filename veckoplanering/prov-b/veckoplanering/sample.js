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
  function example(id, title, course, kind, next, links, folder = 'inbox') {
    const created = new Date(Date.now() - id * 86400000).toISOString();
    return {
      id: 'demo-' + id,
      title,
      course,
      kind,
      next,
      folder,
      term: 'HT 2026',
      author: 'ChatGPT',
      status: 'Färdigt',
      created,
      updated: created,
      links: links.map(site => ({
        site,
        label: 'Exempellänk till ' + site,
        url: {
          Notion: 'https://www.notion.com/',
          GitHub: 'https://github.com/',
          Moodle: 'https://moodle.org/',
          SharePoint: 'https://www.microsoft.com/microsoft-365/sharepoint/collaboration'
        }[site]
      }))
    };
  }
  const register = {
    version: 1,
    items: [example(0, 'Checkout · Lektion 7', 'BIS', 'Moodle-etikett', 'Publicera checkout för BIS lektion 7 i Moodle', ['Notion', 'GitHub']), example(1, 'Tentamen 2 · Power BI', 'BIS', 'Tentamen', 'Granska tentmaterialet före publicering', ['Notion']), example(2, 'Rättningsmall för PowerPoint', 'IT-verktyg', 'Rättningsunderlag', 'Kontrollera bedömningskriterierna', ['SharePoint']), example(3, 'Övning i processförbättring', 'Digital Tools', 'Övning', '', ['Moodle'], 'all'), example(9, 'Rättningsinstruktion · Uppgift 2', 'BIS', 'Rättningsunderlag', '', ['Notion'], 'archive')]
  };
  let entries;
  return {
    week,
    register,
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
        '/contents/veckoplanering/inbox/material.json': json(register),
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
      if (name === '/git/refs/heads/main') for (const e of entries) Object.assign(e.path.startsWith('guld') ? todo : e.path.endsWith('material.json') ? register : week, JSON.parse(e.content));
      if (method === 'PUT') Object.assign(name.includes('guldstigen') ? todo : week, JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(body.content), c => c.charCodeAt(0)))));
      if (!result) throw Error('Testdata finns bara för vecka 51. ' + name);
      return result;
    }
  };
}
;
