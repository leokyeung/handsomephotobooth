(function () {
  'use strict';

  const year = document.querySelector('[data-copyright-year]');
  if (!year) return;

  const pacificYear = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric'
  });
  const hour = 60 * 60 * 1000;
  let timer;

  function refresh() {
    clearTimeout(timer);
    const now = Date.now();
    const current = pacificYear.format(now);
    if (year.textContent !== current) year.textContent = current;

    // Pacific midnight falls on a whole UTC hour. Recheck on the hour for open tabs.
    timer = setTimeout(refresh, hour - (now % hour));
  }

  refresh();
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) clearTimeout(timer);
    else refresh();
  });
})();
