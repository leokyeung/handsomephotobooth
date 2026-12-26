const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const root = path.join(__dirname, '..');
const scriptPath = path.join(root, 'assets/js/copyright-year.js');
const script = fs.readFileSync(scriptPath, 'utf8');

for (const directory of [root, path.join(root, 'blog')]) {
  for (const file of fs.readdirSync(directory).filter(name => name.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(directory, file), 'utf8');
    const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true });
    const w = dom.window;
    const footer = w.document.querySelector('.copyright p');
    const scripts = w.document.querySelectorAll('script[src$="copyright-year.js"]');
    assert.equal(scripts.length, 1, file);
    assert.equal(path.resolve(directory, scripts[0].getAttribute('src')), scriptPath);
    assert.equal(footer.querySelectorAll('[data-copyright-year]').length, 1, file);

    let now = Date.parse('2027-01-01T07:59:59Z');
    let timer;
    w.Date.now = () => now;
    w.setTimeout = (callback, delay) => { timer = { callback, delay }; };
    w.eval(script);
    const checkYear = value => assert.equal(footer.textContent.trim(),
      '© Copyright ' + value + ' Handsome Photobooth | All Rights Reserved', file);
    checkYear(2026);
    assert.equal(timer.delay, 1000);
    now += timer.delay;
    timer.callback();
    checkYear(2027);

    now = Date.parse('2032-01-01T08:00:00Z');
    w.document.dispatchEvent(new w.Event('visibilitychange'));
    checkYear(2032);
    w.close();
    console.log('PASS: copyright year', file);
  }
}
