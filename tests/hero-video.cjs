const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const root = path.join(__dirname, '..');
const script = fs.readFileSync(path.join(root, 'assets/js/hero-video.js'), 'utf8');

for (const file of ['index.html', 'bay-area-wedding-photo-booth.html']) {
  const dom = new JSDOM(fs.readFileSync(path.join(root, file), 'utf8'), { runScripts: 'outside-only' });
  const w = dom.window;
  const video = w.document.querySelector('[data-hero-video]');
  const connection = new w.EventTarget();
  connection.saveData = false;
  w.navigator.connection = connection;
  w.matchMedia = query => Object.assign(new w.EventTarget(), {
    matches: query.includes('max-width') || query.includes('prefers-reduced-motion')
  });
  const plays = [];
  video.play = async () => { plays.push([video.getAttribute('src'), video.muted, video.playsInline]); };
  video.pause = video.load = () => {};

  w.eval(script);
  assert.deepEqual(plays, [[video.dataset.mobileSrc, true, true]]);
  assert.equal(video.hidden, false);

  connection.saveData = true;
  connection.dispatchEvent(new w.Event('change'));
  assert.equal(video.hasAttribute('src'), false);
  assert.equal(plays.length, 1);

  connection.saveData = false;
  connection.dispatchEvent(new w.Event('change'));
  assert.equal(plays.length, 2);
  w.close();
  console.log('PASS: mobile hero with Reduce Motion and Data Saver', file);
}
