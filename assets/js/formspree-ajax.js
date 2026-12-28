(function () {
  if (!window.fetch || !window.FormData) return;

  function findStatus(form) {
    var target = form.getAttribute('data-status-target');
    if (target) return document.querySelector(target);
    return form.parentElement && form.parentElement.querySelector('[data-form-status]');
  }

  function showStatus(status, type, message, title, shouldFocus) {
    if (!status) return;
    status.textContent = '';
    status.classList.remove('is-entered');
    if (message && message.nodeType) {
      status.appendChild(message);
    } else if (type === 'success' && title) {
      var heading = document.createElement('h3');
      var body = document.createElement('p');
      heading.textContent = title;
      body.textContent = message;
      status.appendChild(heading);
      status.appendChild(body);
    } else {
      status.textContent = message;
    }
    status.classList.remove('form-status-success', 'form-status-error');
    status.classList.add('is-visible', type === 'success' ? 'form-status-success' : 'form-status-error');
    status.setAttribute('role', type === 'success' ? 'status' : 'alert');
    window.requestAnimationFrame(function () {
      status.classList.add('is-entered');
    });

    if (shouldFocus) {
      try {
        status.focus({ preventScroll: true });
      } catch (error) {
        status.focus();
      }
    }
  }

  function clearStatus(status) {
    if (!status) return;
    status.textContent = '';
    status.classList.remove('is-visible', 'is-entered', 'form-status-success', 'form-status-error');
    status.setAttribute('role', 'status');
  }

  function getErrorMessage(response, data) {
    if (data && data.errors && data.errors.length) {
      return data.errors.map(function (error) {
        return error.message;
      }).join(' ');
    }

    if (response && response.status === 422) {
      return 'Please check the highlighted fields and try again.';
    }

    return 'Sorry, something went wrong. Please try again or email leo@handsomephotobooth.com.';
  }

  function setSubmitting(button, submitting) {
    if (!button) return;
    if (!button.getAttribute('data-original-text')) {
      button.setAttribute('data-original-text', button.textContent);
    }

    button.disabled = submitting;
    button.textContent = submitting
      ? button.getAttribute('data-sending-text') || 'Sending...'
      : button.getAttribute('data-original-text');
  }

  function prepareSuccessTransition(form) {
    var container = form.parentElement;
    if (!container) return;

    container.style.setProperty('--success-area-height', form.offsetHeight + 'px');
    container.classList.add('form-success-active');
    form.classList.add('form-is-leaving');
  }

  function clean(value, limit) {
    return String(value || '').replace(/[\x00-\x1f\x7f{}]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, limit);
  }

  function subjectText(value, limit) {
    // Remove emoji sequences before shortening or splitting a name. Keep ordinary digits and punctuation.
    var emoji = /[#*0-9]\uFE0F?\u20E3|[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}][\uFE0E\uFE0F\u200D\u{E0020}-\u{E007F}]*/gu;
    return clean(String(value || '').replace(emoji, ' '), limit);
  }

  function subjectDate(value) {
    var iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    var us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
    if (!iso && !us) return value;
    var year = Number(iso ? iso[1] : us[3]);
    var month = Number(iso ? iso[2] : us[1]) - 1;
    var day = Number(iso ? iso[3] : us[2]);
    var date = new Date(year, month, day);
    if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) return value;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function setInquirySubject(data, weddingPage) {
    // Keep the original Formspree field name on every page, including native submissions.
    var field = 'Event Type & Location';
    var details = (data.get(field) || '').trim();
    var venue = '';
    if (weddingPage) {
      venue = details.replace(/^wedding\s+(?:in|at)\s+/i, '');
      if (!/\bwedding\b/i.test(details)) {
        data.set(field, details ? 'Wedding in ' + details : 'Wedding');
      }
    }
    data.set('subject', [
      weddingPage ? 'Wedding' : subjectText(details, 80) || 'Inquiry',
      subjectText(data.get('Name'), 32).split(' ')[0],
      subjectDate(subjectText(data.get('Event Date'), 32)),
      subjectText(venue, 60)
    ].filter(Boolean).join(' · '));
  }

  // Only copy known campaign fields. Never send raw URLs or click identifiers.
  var campaignFields = {
    utm_source: 'UTM source', utm_medium: 'UTM medium', utm_campaign: 'Campaign',
    utm_content: 'Ad content', utm_term: 'Tagged term', matchtype: 'Match type',
    device: 'Device', campaignid: 'Campaign ID', adgroupid: 'Ad group ID'
  };

  function visitDetails() {
    var params = new URLSearchParams(window.location.search);
    var referrer = document.referrer && new URL(document.referrer);
    var external = referrer && referrer.origin !== window.location.origin && referrer.hostname;
    var googleAd = ['gclid', 'gbraid', 'wbraid'].some(function (key) { return !!params.get(key); });
    var tags = {};
    Object.keys(campaignFields).forEach(function (key) {
      var raw = params.get(key);
      if (raw && !/[{}]/.test(raw)) tags[key] = clean(raw, 100);
    });
    var taggedSource = [tags.utm_source, tags.utm_medium].filter(Boolean).join(' / ');
    // A Google referrer alone doesn't prove whether a click was paid or organic.
    var googlePaid = /^google$/i.test(tags.utm_source) && /^(cpc|ppc|paid_search)$/i.test(tags.utm_medium);
    var source = googleAd || googlePaid ? 'Google Ads' : taggedSource || external || 'Direct / unknown';
    var visit = { first: source, latest: source, landing: window.location.pathname, tags: tags };

    // Remember only this tab's visit across inquiry pages, expiring after 30 minutes of inactivity.
    try {
      var key = 'inquiryVisit';
      var previous = JSON.parse(window.sessionStorage.getItem(key));
      if (previous && Date.now() - previous.time < 30 * 60 * 1000) {
        visit.first = previous.first;
        visit.landing = previous.landing;
        if (!external && !googleAd && !Object.keys(tags).length) {
          visit.latest = previous.latest;
          visit.tags = previous.tags;
        }
      }
      visit.time = Date.now();
      window.sessionStorage.setItem(key, JSON.stringify(visit));
    } catch (error) {
      // The current page still provides context when storage is unavailable.
    }
    return visit;
  }

  var visit;
  try {
    visit = visitDetails();
  } catch (error) {
    // Optional marketing information must never prevent a submission.
  }

  function addVisitDetails(data) {
    if (!visit) return;
    data.set('First source', clean(visit.first, 200));
    data.set('Latest source', clean(visit.latest, 200));
    data.set('Landing page', clean(visit.landing, 150));
    Object.keys(campaignFields).forEach(function (key) {
      var value = clean(visit.tags && visit.tags[key], 100);
      if (value) data.set(campaignFields[key], value);
    });
  }

  document.querySelectorAll('[data-ajax-form]').forEach(function (form) {
    var status = findStatus(form);
    var submitButton = form.querySelector('[type="submit"]');

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var formData = new FormData(form);
      // Formspree can silently accept spam. Stop here before sending or counting a lead.
      if (formData.get('_gotcha')) return;

      try {
        setInquirySubject(formData, form.dataset.eventType === 'Wedding');
        addVisitDetails(formData);
      } catch (error) {
        // Submit the original form even if optional email formatting is unavailable.
      }
      clearStatus(status);
      setSubmitting(submitButton, true);

      fetch(form.action, {
        method: form.method || 'POST',
        body: formData,
        headers: {
          Accept: 'application/json'
        }
      })
        .then(function (response) {
          return response.json().catch(function () {
            return {};
          }).then(function (data) {
            if (!response.ok) {
              throw { response: response, data: data };
            }
            return data;
          });
        })
        .then(function () {
          try {
            if (typeof window.gtag === 'function') {
              window.gtag('event', 'generate_lead', {
                form_id: form.id || 'quote-inquiry',
                form_location: window.location.pathname
              });
            }
          } catch (analyticsError) {
            // Analytics must never interrupt delivery of an accepted inquiry.
          }
          // Only the homepage supplies this template. Keep the submitted fields intact.
          var template = form.parentElement.querySelector('template[data-inquiry-confirmation]');
          if (template && status) {
            var confirmation = template.content.cloneNode(true);
            var firstName = subjectText(formData.get('Name'), 80).split(' ')[0];
            if (firstName) confirmation.querySelector('h3').textContent = 'Thank You, ' + firstName + '!';
            form.reset();
            form.hidden = true;
            showStatus(status, 'success', confirmation, null, true);
            var bounds = status.getBoundingClientRect();
            if (status.scrollIntoView && (bounds.top < 100 || bounds.bottom > window.innerHeight)) {
              status.scrollIntoView({ block: 'center', behavior: 'instant' });
            }
            return;
          }
          prepareSuccessTransition(form);
          form.reset();
          showStatus(
            status,
            'success',
            form.getAttribute('data-success-message') ||
              'Thank you! We received your inquiry and will reply within 12 hours.',
            form.getAttribute('data-success-title'),
            false
          );
          window.setTimeout(function () {
            form.hidden = true;
            form.classList.remove('form-is-leaving');
          }, 280);
        })
        .catch(function (error) {
          showStatus(status, 'error', getErrorMessage(error.response, error.data), null, true);
        })
        .finally(function () {
          setSubmitting(submitButton, false);
        });
    });
  });
})();
