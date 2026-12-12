const {
  chromium
} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const base = 'http://localhost:8765/';

async function check(browser, width) {
  const page = await browser.newPage({
    viewport: {
      width,
      height: 900
    },
    serviceWorkers: 'block'
  });
  page.setDefaultTimeout(3500);
  const errors = [];
  page.on('pageerror', e => {
    errors.push(e.message);
    console.error(e.stack);
  });
  page.on('console', m => {
    if (m.type() === 'error') console.log(m.text().slice(0, 200));
  });
  await page.route('**/*', async r => {
    const req = r.request(),
      url = req.url();
    if (!url.startsWith(base)) return r.abort();
    let file = path.resolve(root, '.' + new URL(url).pathname);
    if (!file.startsWith(root + '/')) return r.abort();
    if (url.split('?')[0].endsWith('/')) file += '/index.html';
    if (!fs.existsSync(file)) return r.fulfill({
      status: 404
    });
    return r.fulfill({
      path: file
    });
  });
  try {
    await page.goto(base + 'guldstigen/');
    await page.click('#undated');
    await page.fill('#new-task', 'Övning');
    await page.click('#add-btn');
    await page.getByText('Övning', {
      exact: true
    }).first().waitFor();
    await page.reload();
    await page.click('#undated');
    await page.getByText('Övning', {
      exact: true
    }).first().waitFor();
    await page.goto(base + 'veckoplanering/?week=2026-W51');
    await page.click('#weekPick');
    await page.click('#closeCalendar');
    await page.click('#githubOpen');
    await page.click('#connect button');
    await page.waitForSelector('#plan');
    await page.click('#logOpen');
    await page.click('#meetingMode');
    await page.fill('#meetingName', 'Provmöte');
    await page.selectOption('#logDay', '2026-12-15');
    await page.selectOption('#logStart', '10:00');
    await page.selectOption('#logEnd', '10:30');
    await page.click('#logSave');
    await page.waitForSelector('#logDialog', {
      state: 'hidden'
    });
    await page.getByText('Provmöte',{exact:true}).first().waitFor();
    await page.click('#modeTable');
    await page.waitForFunction(() => document.querySelector('#tableCourse').options.length > 1);
    await page.selectOption('#tableCourse', 'TEST');
    await page.click('#moodleExport');
    assert.match(await page.inputValue('#exportCode'), /Provexempel/);
    await page.click('#closeMoodle');
    await page.click('#modeGrade');
    await page.selectOption('#gradeWhen', '');
    await page.click('#gradeResults button');
    await page.fill('#gradePlanDate', '2026-12-15');
    await page.click('#gradeSave');
    await page.waitForSelector('#gradeDialog', {
      state: 'hidden'
    });
    await page.click('#modeGold');
    const frame = page.frameLocator('#goldFrame');
    await frame.locator('#undated').click();
    await frame.locator('#new-task').fill('Extra');
    await frame.locator('#add-btn').click();
    await frame.getByText('Extra', {
      exact: true
    }).first().waitFor();

    await page.click('#modeWeek');
    await page.click('#githubOpen');
    await page.click('#disconnect');
    await page.waitForSelector('#plan', {
      state: 'hidden'
    });
    assert.deepEqual(errors, []);
    console.log(width, 'OK');
  } catch (e) {
    console.log((await page.locator('body').innerText()).slice(-400));
    throw e;
  } finally {
    await page.close();
  }
}
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined
  });
  try {
    for (const width of [1440, 390]) await check(browser, width);
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
