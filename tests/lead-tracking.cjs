// DOM tests with mocked HTTP responses. No network requests are made.
const { JSDOM } = require('jsdom');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const script = fs.readFileSync(path.join(root, 'assets/js/formspree-ajax.js'), 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));

// Simulate navigation within a tab without making any external requests.
function visit(path, previous, referrer) {
  const html = fs.readFileSync(root + '/index.html', 'utf8');
  const dom = new JSDOM(html, {
    url: 'https://handsomephotobooth.com' + path, referrer, runScripts: 'outside-only'
  });
  const w = dom.window;
  if (previous === 'blocked') {
    Object.defineProperty(w, 'sessionStorage', { get() { throw new Error('Storage disabled'); } });
  } else if (previous) w.sessionStorage.setItem('inquiryVisit', previous);
  let data;
  w.fetch = (url, options) => {
    data = options.body;
    return new Promise(() => {});
  };
  w.eval(script);
  const form = w.document.querySelector('[data-ajax-form]');
  form.elements.namedItem('Event Type & Location').value = 'Corporate Event in Oakland {{Email}}';
  form.elements.namedItem('Event Date').value = 'Flexible';
  form.dispatchEvent(new w.Event('submit', { cancelable: true }));
  assert.equal(data.get('subject'), 'Corporate Event in Oakland Email · Flexible');
  const stored = previous !== 'blocked' && w.sessionStorage.getItem('inquiryVisit');
  w.close();
  return { stored, data };
}

(async () => {
  const first = visit('/?utm_source=google&utm_medium=cpc&utm_campaign=spring&gclid=private-id');
  assert.doesNotMatch(first.stored, /private-id/);
  const next = visit('/alameda-photo-booth-rental.html', first.stored, 'https://handsomephotobooth.com/');
  assert.equal(next.data.get('Latest source'), 'Google Ads');
  assert.equal(next.data.get('Landing page'), '/');
  assert.equal(next.data.get('Campaign'), 'spring');
  const referred = visit('/', next.stored, 'https://www.instagram.com/example');
  assert.equal(referred.data.get('First source'), 'Google Ads');
  assert.equal(referred.data.get('Latest source'), 'www.instagram.com');
  assert.equal(referred.data.has('Campaign'), false);
  const expired = JSON.stringify({ ...JSON.parse(first.stored), time: 0 });
  assert.equal(visit('/', expired).data.get('First source'), 'Direct / unknown');
  assert.equal(visit('/?utm_source=yelp', 'blocked').data.get('Latest source'), 'yelp');

  for (const file of [
    'index.html',
    'bay-area-wedding-photo-booth.html',
    'alameda-photo-booth-rental.html',
    'san-leandro-photo-booth-rental.html',
    'pleasanton-photo-booth-rental.html',
  ]) {
    for (const result of ['success', 'failure', 'network-failure', 'analytics-failure', 'honeypot']) {
      const pagePath = file === 'index.html' ? '/' : '/' + file;
      const paid = result === 'success';
      const query = paid ? '?gclid=private-click&utm_campaign=weddings&utm_term=photo+booth&device=m&unknown=private-value' : '';
      const dom = new JSDOM(fs.readFileSync(path.join(root, file), 'utf8'), {
        url: 'https://handsomephotobooth.com' + pagePath + query,
        referrer: 'https://www.google.com/search?q=private-search',
        runScripts: 'outside-only', pretendToBeVisual: true
      });
      const w = dom.window;
      const events = [];
      let calls = 0;
      let payload;
      w.fetch = async (url, options) => {
        calls++;
        payload = options.body;
        assert.equal(url, 'https://formspree.io/f/mgeqkkny');
        assert.equal(options.method.toUpperCase(), 'POST');
        assert.equal(options.body.get('_gotcha'), '');
        assert.equal(options.body.get('Email'), 'test@example.invalid');
        if (result === 'network-failure') throw new Error('Offline');
        return { ok: result !== 'failure', status: result === 'failure' ? 422 : 200, json: async () => result === 'failure' ? { errors: [{ message: 'Rejected' }] } : { ok: true } };
      };
      w.gtag = (...args) => {
        if (result === 'analytics-failure') throw new Error('Analytics unavailable');
        events.push(args);
      };
      w.requestAnimationFrame = fn => fn();
      w.setTimeout = fn => fn();
      w.eval(script);
      const form = w.document.querySelector('[data-ajax-form]');
      const field = name => form.elements.namedItem(name);
      const wedding = file === 'bay-area-wedding-photo-booth.html';
      const combined = field('Event Type & Location');
      const fieldNames = ['Submitted From', '_gotcha', 'Name', 'Email', 'Source', 'Event Type & Location',
        'Event Date', 'Number of Guest', 'Info'];
      assert.deepEqual([...new w.FormData(form).keys()].sort(), fieldNames.sort());
      assert.equal(combined.type, 'text');
      assert.equal(combined.validity.valueMissing, true);
      const details = wedding
        ? (result === 'analytics-failure' ? 'Wedding in Pleasanton' : 'Pleasanton')
        : (result === 'success' ? 'Pleasanton' : 'Birthday Party in Pleasanton');
      const symbols = result === 'success' ? ' 💍👩🏽‍💻🇺🇸❤️1️⃣' : '';
      combined.value = details + symbols;
      field('Name').value = symbols.trim() + 'Jessica Wong';
      field('Event Date').value = field('Event Date').type === 'date' ? '2027-06-12' : '6/12/2027' + symbols;
      field('Source').value = 'Referral';
      form.querySelector('[name="Email"]').value = 'test@example.invalid';
      const trap = form.elements.namedItem('_gotcha');
      assert.equal(w.getComputedStyle(trap).display, 'none');
      assert.equal(trap.tabIndex, -1);
      assert.equal(trap.required, false);
      if (result === 'honeypot') trap.value = 'automated entry';
      const submit = new w.Event('submit', { bubbles: true, cancelable: true });
      form.dispatchEvent(submit);
      assert.equal(submit.defaultPrevented, true);
      if (result === 'honeypot') {
        await tick();
        assert.equal(calls, 0);
        assert.equal(events.length, 0);
        assert.equal(form.querySelector('[type="submit"]').disabled, false);
        console.log(`PASS: ${file} ${result}`);
        dom.window.close();
        continue;
      }
      assert.equal(form.querySelector('[type="submit"]').disabled, true);
      await tick(); await tick();
      const status = w.document.querySelector('[data-form-status]');
      assert.equal(calls, 1);
      assert.equal(payload.has('Event Type'), false);
      assert.equal(payload.has('Venue or City'), false);
      assert.deepEqual(payload.getAll('Event Type & Location'), [(wedding ? 'Wedding in Pleasanton' : details) + symbols]);
      assert.equal(payload.get('Name'), symbols.trim() + 'Jessica Wong');
      assert.equal(payload.get('subject'), wedding
        ? 'Wedding · Jessica · Jun 12, 2027 · Pleasanton'
        : details + ' · Jessica · Jun 12, 2027');
      assert.equal(payload.get('Source'), 'Referral');
      assert.equal(payload.get('Latest source'), paid ? 'Google Ads' : 'www.google.com');
      assert.equal(payload.get('Landing page'), pagePath);
      assert.equal(payload.get('Campaign'), paid ? 'weddings' : null);
      assert.equal(payload.get('Tagged term'), paid ? 'photo booth' : null);
      assert.equal(payload.get('Device'), paid ? 'm' : null);
      assert.doesNotMatch(JSON.stringify([...payload]), /private-/);
      assert.equal(form.querySelector('[type="submit"]').disabled, false);
      if (result === 'failure' || result === 'network-failure') {
        assert.equal(form.hidden, false);
        assert.equal(status.classList.contains('form-status-error'), true);
        assert.equal(events.length, 0);
      } else {
        assert.equal(form.hidden, true);
        assert.equal(status.classList.contains('form-status-success'), true);
        if (file === 'index.html') {
          assert.equal(status.querySelector('h3').textContent, 'Thank You, Jessica!');
          assert.equal(status.querySelector('p').textContent,
            'We’ve received your inquiry and will get back to you within 12 hours.');
          assert.equal(status.querySelector('a').href, 'https://www.instagram.com/handsomephotobooth/');
        }
        if (result === 'success') {
          assert.deepEqual(JSON.parse(JSON.stringify(events)), [['event', 'generate_lead', { form_id: form.id || 'quote-inquiry', form_location: pagePath }]]);
          assert.ok(!JSON.stringify(events).includes('test@example'));
        } else assert.equal(events.length, 0);
      }
      console.log(`PASS: ${file} ${result}`);
      dom.window.close();
    }
  }
})().catch(error => { console.error(error); process.exit(1); });
