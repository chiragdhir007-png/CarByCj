/* Cars by CJ — pre-approval application (apply.html) */
(function () {
  'use strict';

  var CFG = window.CBC_CONFIG || {};
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var digits = function (v) { return String(v || '').replace(/\D/g, ''); };

  var form = $('#apply-form');
  if (!form) return;

  var steps = $$('.form-step', form);
  var backBtn = $('[data-back]', form);
  var nextBtn = $('[data-next]', form);
  var nextLabel = $('[data-next-label]', form);
  var stepCount = $('[data-step-count]', form);
  var stepName = $('[data-step-name]', form);
  var stepPct = $('[data-step-pct]', form);
  var bar = $('[data-progress-bar]', form);
  var alertBox = $('[data-form-alert]', form);
  var alertText = $('[data-form-alert-text]', form);
  var successBox = $('[data-form-success]');
  var formCard = $('.form-card');
  var current = 0;
  var startedAt = 0;
  var submitting = false;
  var LAST_LABEL = 'Send to CJ';

  form.addEventListener('focusin', function () { if (!startedAt) startedAt = Date.now(); }, { once: true });
  form.addEventListener('pointerdown', function () { if (!startedAt) startedAt = Date.now(); }, { once: true });

  /* ---------- Years / months selects ---------- */
  $$('select[data-years]', form).forEach(function (s) {
    var html = '<option value="">Years</option>';
    for (var y = 0; y <= 20; y++) html += '<option value="' + y + '">' + (y === 20 ? '20+ yrs' : y + (y === 1 ? ' yr' : ' yrs')) + '</option>';
    s.innerHTML = html;
  });
  $$('select[data-months]', form).forEach(function (s) {
    var html = '<option value="">Months</option>';
    for (var m = 0; m <= 11; m++) html += '<option value="' + m + '">' + m + ' mo</option>';
    s.innerHTML = html;
  });

  /* ---------- Phone keyboards: show "Next" on the return key ---------- */
  $$('input[type="text"], input[type="email"], input[type="tel"]', form).forEach(function (el) {
    if (!el.readOnly && el.name !== 'company_website') el.setAttribute('enterkeyhint', 'next');
  });

  /* ---------- Date of birth: MM / DD / YYYY, typed on a number pad ---------- */
  // Returns {y, m, d} from what was typed or autofilled (MM/DD/YYYY, YYYY-MM-DD or 8 digits).
  function parseDob(v) {
    v = String(v || '').trim();
    var iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
    if (iso) return { y: +iso[1], m: +iso[2], d: +iso[3] };
    var d = digits(v);
    if (d.length !== 8) return null;
    return { m: +d.slice(0, 2), d: +d.slice(2, 4), y: +d.slice(4) };
  }
  function formatDob(v) {
    var d = digits(v).slice(0, 8);
    if (d.length > 4) return d.slice(0, 2) + ' / ' + d.slice(2, 4) + ' / ' + d.slice(4);
    if (d.length > 2) return d.slice(0, 2) + ' / ' + d.slice(2);
    return d;
  }

  /* ---------- Steps ---------- */
  function showStep(index, moveFocus) {
    current = index;
    steps.forEach(function (s, i) { s.hidden = i !== index; });
    var isLast = index === steps.length - 1;
    form.classList.toggle('is-last', isLast);
    backBtn.hidden = index === 0;
    nextLabel.textContent = isLast ? LAST_LABEL : 'Continue';
    stepCount.textContent = 'Step ' + (index + 1) + ' of ' + steps.length;
    stepName.textContent = steps[index].getAttribute('data-title');
    var pct = Math.round(index / steps.length * 100);
    stepPct.textContent = pct + '% complete';
    bar.style.width = Math.max(pct, 3) + '%';
    hideAlert();

    if (moveFocus) {
      var top = formCard.getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight * 0.4) {
        formCard.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      }
      $('.step-title', steps[index]).focus({ preventScroll: true });
    }
  }
  backBtn.addEventListener('click', function () { if (current > 0) showStep(current - 1, true); });

  /* ---------- Budget slider ---------- */
  var slider = $('#monthly_budget');
  var budgetOut = $('[data-budget-out]');
  function syncSlider() {
    var v = Number(slider.value), min = Number(slider.min), max = Number(slider.max);
    var label = '$' + v + (v >= max ? '+' : '');
    budgetOut.textContent = label;
    slider.setAttribute('aria-valuetext', label + ' per month');
    slider.style.setProperty('--fill', ((v - min) / (max - min) * 100) + '%');
  }
  slider.addEventListener('input', syncSlider);
  syncSlider();

  /* ---------- Conditional fields ---------- */
  function syncConditionals() {
    $$('[data-show-when]', form).forEach(function (block) {
      var rule = block.getAttribute('data-show-when').split('=');
      var field = form.elements[rule[0]];
      var value = field ? (field.value !== undefined ? field.value : '') : '';
      if (field && field.length !== undefined && !field.tagName) { // RadioNodeList
        var checked = $('input[name="' + rule[0] + '"]:checked', form);
        value = checked ? checked.value : '';
      }
      var show = rule[1].split(',').indexOf(value) !== -1;
      block.hidden = !show;
      $$('input, select', block).forEach(function (el) {
        el.disabled = !show;
        if (!show) clearFieldError(el.name);
      });
    });
    var housing = $('input[name="housing_status"]:checked', form);
    $('[data-housing-label]').textContent = housing && housing.value === 'own' ? 'Monthly mortgage payment' : 'Monthly rent';
    $('#housing_payment-error').setAttribute('data-msg', housing && housing.value === 'own' ? 'Please enter your monthly mortgage payment.' : 'Please enter your monthly rent.');
    var selfEmp = form.elements.income_source.value === 'self_employed';
    $('[data-employer-label]').textContent = selfEmp ? 'Business name' : 'Employer name';
    $('#employer_name-error').setAttribute('data-msg', selfEmp ? 'Please enter your business name.' : "Please enter your employer's name.");
  }
  form.addEventListener('change', syncConditionals);
  syncConditionals();

  /* ---------- Vehicle tiles: auto-advance like a quiz ---------- */
  // Only a tap/click advances; arrow keys just change the selection (keyboard users press Continue).
  $$('[data-autoadvance]', form).forEach(function (group) {
    var byPointer = false;
    group.addEventListener('pointerdown', function () { byPointer = true; });
    group.addEventListener('change', function (e) {
      clearFieldError(e.target.name);
      if (!byPointer) return;
      byPointer = false;
      setTimeout(function () {
        if (steps[current].contains(e.target)) showStep(current + 1, true);
      }, reduceMotion ? 0 : 280);
    });
    // Re-tapping the already-selected tile should still move on.
    group.addEventListener('click', function (e) {
      var input = e.target.closest('input');
      if (input && input.checked && byPointer) {
        byPointer = false;
        setTimeout(function () { if (steps[current].contains(input)) showStep(current + 1, true); }, reduceMotion ? 0 : 280);
      }
    });
  });

  /* ---------- Input formatting ---------- */
  form.addEventListener('input', function (e) {
    var el = e.target;
    var type = el.getAttribute('data-type');
    if (type === 'phone') {
      var d = digits(el.value);
      if (d.length === 11 && d[0] === '1') d = d.slice(1);
      d = d.slice(0, 10);
      var out = d;
      if (d.length > 6) out = '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6);
      else if (d.length > 3) out = '(' + d.slice(0, 3) + ') ' + d.slice(3);
      if (el.value !== out && !(e.inputType || '').startsWith('delete')) el.value = out;
    } else if (type === 'postal') {
      var p = el.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      el.value = p.length > 3 ? p.slice(0, 3) + ' ' + p.slice(3) : p;
    } else if (type === 'money') {
      var m = digits(el.value).replace(/^0+(?=\d)/, '');
      el.value = m ? Number(m).toLocaleString('en-CA') : '';
    } else if (type === 'age') {
      var ag = digits(el.value).slice(0, 3);
      if (el.value !== ag) el.value = ag;
    } else if (type === 'dob') {
      var parsedIso = /^\d{4}-\d{1,2}-\d{1,2}$/.test(el.value.trim()) ? parseDob(el.value) : null; // browser autofill
      if (parsedIso) el.value = ('0' + parsedIso.m).slice(-2) + ' / ' + ('0' + parsedIso.d).slice(-2) + ' / ' + parsedIso.y;
      else if (!(e.inputType || '').startsWith('delete')) el.value = formatDob(el.value);
    }
    var wrap = el.closest('.field, .consent-box');
    if (wrap && wrap.classList.contains('has-error')) validateTarget(el);
  });

  form.addEventListener('change', function (e) {
    var el = e.target;
    var wrap = el.closest('.field, .consent-box');
    if (wrap && wrap.classList.contains('has-error')) validateTarget(el);
  });

  // Phones: lift the address field to the top so suggestions aren't hidden behind the keyboard.
  var street = $('#street_address');
  if (street) street.addEventListener('focus', function () {
    if (window.innerWidth >= 768) return;
    setTimeout(function () {
      var header = document.querySelector('.apply-header');
      var y = street.getBoundingClientRect().top + window.scrollY - (header ? header.offsetHeight : 0) - 40;
      window.scrollTo({ top: y, behavior: reduceMotion ? 'auto' : 'smooth' });
    }, 250);
  });

  form.addEventListener('focusout', function (e) {
    var el = e.target;
    if (el.matches('input[type="text"], input[type="email"], input[type="tel"]') && el.value.trim() && !el.readOnly) {
      // Let a click on an address suggestion land before validating the street field.
      setTimeout(function () { validateTarget(el); }, el.id === 'street_address' ? 200 : 0);
    }
  });

  /* ---------- Validation ---------- */
  var POSTAL_RE = /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z] ?\d[ABCEGHJ-NPRSTV-Z]\d$/;
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function errorEl(key) { return document.getElementById(key + '-error'); }
  function wrapOf(err) { return err.closest('.field, .consent-box'); }

  function setError(key, msg, inputs) {
    var err = errorEl(key);
    if (!err) return;
    err.textContent = msg;
    err.classList.add('is-visible');
    var w = wrapOf(err); if (w) w.classList.add('has-error');
    (inputs || []).forEach(function (i) { i.setAttribute('aria-invalid', 'true'); });
  }
  function clearError(key, inputs) {
    var err = errorEl(key);
    if (!err) return;
    err.textContent = '';
    err.classList.remove('is-visible');
    var w = wrapOf(err); if (w) w.classList.remove('has-error');
    (inputs || []).forEach(function (i) { i.removeAttribute('aria-invalid'); });
  }
  function clearFieldError(name) {
    if (!name) return;
    clearError(name, $$('[name="' + name + '"]', form));
  }

  function fieldMessage(el) {
    var v = el.value.trim();
    var err = errorEl(el.name);
    var base = err ? err.getAttribute('data-msg') : 'This field is required.';
    if (el.type === 'checkbox') return el.required && !el.checked ? base : '';
    if (el.required && !v) return base;
    if (!v) return '';
    switch (el.getAttribute('data-type')) {
      case 'email': return EMAIL_RE.test(v) ? '' : 'Please enter a valid email, like name@example.com.';
      case 'phone': {
        var d = digits(v);
        if (d.length === 11 && d[0] === '1') d = d.slice(1);
        return /^[2-9]\d{2}[2-9]\d{6}$/.test(d) ? '' : 'Please enter a 10-digit phone number, like (416) 555-0123.';
      }
      case 'postal': return POSTAL_RE.test(v.toUpperCase()) ? '' : 'Please enter a valid postal code, like M5V 2T6.';
      case 'money': return Number(digits(v)) < 1000000 ? '' : 'Please enter an amount in dollars.';
      case 'fullname': return /[A-Za-zÀ-ÿ'’-]+\s+[A-Za-zÀ-ÿ'’-]+/.test(v) ? '' : 'Please enter your first and last name.';
      case 'age': {
        var a = Number(digits(v));
        if (!a) return 'Please enter your age in years.';
        if (a < 18) return 'You must be at least 18 to apply for financing.';
        if (a > 100) return 'Please check your age.';
        return '';
      }
      case 'dob': {
        var p = parseDob(v);
        if (!p) return 'Please enter your date of birth as MM / DD / YYYY.';
        var bd = new Date(p.y, p.m - 1, p.d);
        if (bd.getFullYear() !== p.y || bd.getMonth() !== p.m - 1 || bd.getDate() !== p.d) return 'That date doesn’t exist — please check the month and day.';
        var t = new Date();
        var age = t.getFullYear() - p.y - ((t.getMonth() < p.m - 1 || (t.getMonth() === p.m - 1 && t.getDate() < p.d)) ? 1 : 0);
        if (age < 18) return 'You must be at least 18 to apply for financing.';
        if (age > 100) return 'Please check the year of your date of birth.';
        return '';
      }
    }
    return '';
  }

  function validateField(el) {
    if (el.disabled || el.readOnly) return true;
    var msg = fieldMessage(el);
    if (msg) setError(el.name, msg, [el]); else clearError(el.name, [el]);
    return !msg;
  }

  function validateGroup(fs) {
    var name = fs.getAttribute('data-group');
    var radios = $$('input[name="' + name + '"]', fs);
    var ok = radios.some(function (r) { return r.checked; });
    if (!ok) setError(name, errorEl(name).getAttribute('data-msg'), radios);
    else clearError(name, radios);
    return ok;
  }

  function validatePair(fs) {
    var key = fs.getAttribute('data-pair');
    var selects = $$('select', fs);
    var ok = selects.every(function (s) { return s.value !== ''; });
    if (!ok) setError(key, errorEl(key).getAttribute('data-msg'), selects.filter(function (s) { return s.value === ''; }));
    else clearError(key, selects);
    return ok;
  }

  function validateTarget(el) {
    var group = el.closest('fieldset[data-group]');
    if (group) return validateGroup(group);
    var pair = el.closest('fieldset[data-pair]');
    if (pair) return validatePair(pair);
    return validateField(el);
  }

  function validateStep(stepEl) {
    var ok = true;
    $$('fieldset[data-group]', stepEl).forEach(function (fs) { if (!validateGroup(fs)) ok = false; });
    $$('fieldset[data-pair]', stepEl).forEach(function (fs) { if (!validatePair(fs)) ok = false; });
    $$('input, select', stepEl).forEach(function (el) {
      if (el.closest('fieldset[data-group], fieldset[data-pair], .hp') || el.disabled || el.type === 'range') return;
      if (!validateField(el)) ok = false;
    });
    if (!ok) {
      var first = $('[aria-invalid="true"]', stepEl);
      if (first) {
        first.focus({ preventScroll: true });
        first.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      }
    }
    return ok;
  }

  /* ---------- Address autocomplete (Google Places API, New) ---------- */
  (function setupAddress() {
    var input = $('#street_address');
    var list = $('#address-suggestions');
    if (!CFG.googleMapsKey || !input || !list) return;

    var lib = null, token = null, items = [], active = -1, timer = null, seq = 0;

    function load() {
      return new Promise(function (resolve, reject) {
        window.__cbcMapsReady = resolve;
        var s = document.createElement('script');
        s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(CFG.googleMapsKey) +
          '&v=weekly&loading=async&callback=__cbcMapsReady';
        s.async = true;
        s.onerror = reject;
        document.head.appendChild(s);
      }).then(function () { return window.google.maps.importLibrary('places'); });
    }

    function close() {
      list.hidden = true; list.innerHTML = ''; items = []; active = -1;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    }
    function highlight(i) {
      active = i;
      $$('li', list).forEach(function (li, k) { li.setAttribute('aria-selected', String(k === i)); });
      if (i >= 0) input.setAttribute('aria-activedescendant', 'addr-opt-' + i);
    }
    function render() {
      if (!items.length) { close(); return; }
      list.innerHTML = items.map(function (it, i) {
        return '<li role="option" id="addr-opt-' + i + '" aria-selected="false"></li>';
      }).join('') + '<li class="combo-attrib" aria-hidden="true">powered by Google</li>';
      $$('li[role="option"]', list).forEach(function (li, i) { li.textContent = items[i].text; });
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
    }

    function component(comps, type, short) {
      for (var i = 0; i < comps.length; i++) {
        if (comps[i].types.indexOf(type) !== -1) return short ? comps[i].shortText : comps[i].longText;
      }
      return '';
    }

    function pick(i) {
      var it = items[i];
      if (!it) return;
      close();
      input.value = it.text.split(',')[0];
      var place = it.prediction.toPlace();
      place.fetchFields({ fields: ['addressComponents'] }).then(function () {
        var c = place.addressComponents || [];
        var street = [component(c, 'street_number'), component(c, 'route')].filter(Boolean).join(' ');
        if (street) input.value = street;
        var unit = component(c, 'subpremise');
        if (unit) form.elements.unit.value = unit;
        form.elements.city.value = component(c, 'locality') || component(c, 'sublocality') || component(c, 'postal_town');
        form.elements.province.value = component(c, 'administrative_area_level_1', true);
        var pc = component(c, 'postal_code');
        if (pc) { form.elements.postal_code.value = pc; }
        ['street_address', 'city', 'province', 'postal_code'].forEach(function (n) {
          if (form.elements[n].value) clearFieldError(n);
        });
        token = new lib.AutocompleteSessionToken();
        var next = $('#full_name');
        if (next && !next.value) next.focus();
      }).catch(function () { /* keep what the person typed */ });
    }

    function query() {
      var text = input.value.trim();
      if (text.length < 3 || !lib) { close(); return; }
      var mine = ++seq;
      lib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: text, sessionToken: token, includedRegionCodes: ['ca'], language: 'en-CA'
      }).then(function (res) {
        if (mine !== seq) return;
        items = (res.suggestions || []).filter(function (s) { return s.placePrediction; }).slice(0, 5).map(function (s) {
          return { text: s.placePrediction.text.toString(), prediction: s.placePrediction };
        });
        active = -1;
        render();
      }).catch(close);
    }

    load().then(function (placesLib) {
      lib = placesLib;
      token = new lib.AutocompleteSessionToken();
      input.setAttribute('role', 'combobox');
      input.setAttribute('aria-autocomplete', 'list');
      input.setAttribute('aria-controls', 'address-suggestions');
      input.setAttribute('aria-expanded', 'false');
      input.setAttribute('autocomplete', 'off');
      var hint = $('[data-address-hint]');
      if (hint) hint.textContent = 'Start typing your address and pick it from the list.';

      input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(query, 180); });
      input.addEventListener('keydown', function (e) {
        if (list.hidden) return;
        if (e.key === 'ArrowDown') { e.preventDefault(); highlight(Math.min(active + 1, items.length - 1)); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(Math.max(active - 1, 0)); }
        else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); pick(active); }
        else if (e.key === 'Escape') { close(); }
      });
      input.addEventListener('blur', function () { setTimeout(close, 180); });
      list.addEventListener('mousedown', function (e) {
        var li = e.target.closest('li[role="option"]');
        if (!li) return;
        e.preventDefault();
        pick(Number(li.id.replace('addr-opt-', '')));
      });
    }).catch(function () { /* autocomplete unavailable — plain fields still work */ });
  })();

  /* ---------- Alerts ---------- */
  function showAlert(html) {
    alertText.innerHTML = html;
    alertBox.hidden = false;
    alertBox.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
  }
  function hideAlert() { alertBox.hidden = true; alertText.textContent = ''; }

  /* ---------- Payload ---------- */
  function getAttribution() {
    try { return JSON.parse(sessionStorage.getItem('cbc_attribution') || '{}'); } catch (e) { return {}; }
  }
  function consentText() {
    var label = $('label[for="consent"]');
    return label ? label.textContent.replace(/\s+/g, ' ').trim() : '';
  }

  function buildPayload() {
    var data = {};
    new FormData(form).forEach(function (value, key) {
      if (key === 'company_website') return;
      data[key] = typeof value === 'string' ? value.trim() : value;
    });
    ['age', 'monthly_budget', 'monthly_income', 'housing_payment', 'address_years', 'address_months', 'income_years', 'income_months'].forEach(function (k) {
      if (data[k] !== undefined && data[k] !== '') data[k] = Number(digits(data[k]));
    });
    var nameParts = (data.full_name || '').replace(/\s+/g, ' ').split(' ');
    data.last_name = nameParts.length > 1 ? nameParts.pop() : '';
    data.first_name = nameParts.join(' ');
    data.phone = digits(data.phone).replace(/^1(?=\d{10}$)/, '');
    if (data.postal_code) data.postal_code = data.postal_code.toUpperCase().replace(/\s/g, '').replace(/^(.{3})/, '$1 ');
    var dobParts = parseDob(data.date_of_birth);
    if (dobParts) data.date_of_birth = dobParts.y + '-' + ('0' + dobParts.m).slice(-2) + '-' + ('0' + dobParts.d).slice(-2);
    data.consent = data.consent === 'yes';

    var at = new Date().toISOString();
    return {
      lead: data,
      consent: { granted: data.consent, text: consentText(), at: at },
      meta: {
        source: 'carsbycj-website',
        form: 'pre-approval-v2',
        submitted_at: at,
        page: location.origin + location.pathname,
        referrer: document.referrer || null,
        attribution: getAttribution(),
        language: document.documentElement.lang || navigator.language || null
      }
    };
  }

  /* ---------- Submit ---------- */
  function setLoading(on) {
    submitting = on;
    nextBtn.disabled = on;
    backBtn.disabled = on;
    nextBtn.classList.toggle('is-loading', on);
    form.setAttribute('aria-busy', String(on));
    nextLabel.textContent = on ? 'Submitting securely…' : LAST_LABEL;
  }

  function showSuccess(firstName, accepted) {
    form.hidden = true;
    successBox.hidden = false;
    var title = $('[data-success-title]', successBox);
    title.textContent = firstName ? 'Thanks, ' + firstName + '! We got your details.' : 'Thanks! We got your details.';
    formCard.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    title.focus({ preventScroll: true });
    if (!accepted) return;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: 'lead_submitted', form: 'pre-approval-v2' });
  }

  function phoneFallback() {
    return CFG.phoneDisplay && CFG.phoneHref ? ' or call us at <a href="' + CFG.phoneHref + '">' + CFG.phoneDisplay + '</a>' : '';
  }

  // Netlify Forms: flatten the payload into the fields of the hidden "pre-approval" form in apply.html
  function toNetlifyForm(payload) {
    var flat = { 'form-name': 'pre-approval' };
    Object.keys(payload.lead).forEach(function (k) {
      var v = payload.lead[k];
      flat[k] = v === true ? 'yes' : v === false ? 'no' : (v == null ? '' : String(v));
    });
    flat.consent_text = payload.consent.text;
    flat.consent_at = payload.consent.at;
    flat.form = payload.meta.form;
    flat.page = payload.meta.page;
    flat.referrer_url = payload.meta.referrer || '';
    flat.language = payload.meta.language || '';
    var attr = payload.meta.attribution || {};
    Object.keys(attr).forEach(function (k) { flat[k] = String(attr[k]); });
    return new URLSearchParams(flat).toString();
  }

  function send(payload) {
    if (CFG.endpoint === 'netlify') {
      var c = 'AbortController' in window ? new AbortController() : null;
      var t = c ? setTimeout(function () { c.abort(); }, CFG.timeoutMs || 15000) : null;
      return fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: toNetlifyForm(payload),
        signal: c ? c.signal : undefined
      }).then(function (res) {
        if (t) clearTimeout(t);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res;
      }, function (err) { if (t) clearTimeout(t); throw err; });
    }
    if (!CFG.endpoint) {
      console.info('[Cars by CJ] Demo mode: no CRM endpoint set in assets/js/config.js. Payload that would be sent:', payload);
      return new Promise(function (resolve) { setTimeout(resolve, 900); });
    }
    var controller = 'AbortController' in window ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, CFG.timeoutMs || 15000) : null;
    return fetch(CFG.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'omit',
      referrerPolicy: 'strict-origin-when-cross-origin',
      signal: controller ? controller.signal : undefined
    }).then(function (res) {
      if (timer) clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res;
    }, function (err) {
      if (timer) clearTimeout(timer);
      throw err;
    });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (submitting) return;
    if (!validateStep(steps[current])) return;
    if (current < steps.length - 1) { showStep(current + 1, true); return; }

    var payload = buildPayload();
    var bot = $('#company_website').value !== '' || (startedAt && Date.now() - startedAt < 5000);
    if (bot) { showSuccess(payload.lead.first_name); return; }

    hideAlert();
    setLoading(true);
    send(payload).then(function () {
      setLoading(false);
      showSuccess(payload.lead.first_name, !!CFG.endpoint);
    }).catch(function (err) {
      setLoading(false);
      var timedOut = err && err.name === 'AbortError';
      showAlert((timedOut ? 'The connection timed out. ' : 'We couldn’t send your application. ') +
        'Your answers are still here — please check your connection and try again' + phoneFallback() + '.');
    });
  });

  /* ---------- "Start my application" buttons further down the page ---------- */
  $$('[data-scroll-to-form]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      formCard.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      var t = $('.step-title', steps[current]);
      if (t) t.focus({ preventScroll: true });
    });
  });

  /* ---------- Prefill from links ---------- */
  try {
    var params = new URLSearchParams(location.search);
    var credit = params.get('credit');
    if (credit && /^[a-z_]{2,20}$/.test(credit)) {
      var target = $('input[name="credit_rating"][value="' + credit + '"]', form);
      if (target) target.checked = true;
    }
    var vehicle = params.get('vehicle');
    if (vehicle && /^[a-z]{2,10}$/.test(vehicle)) {
      var vt = $('input[name="vehicle_type"][value="' + vehicle + '"]', form);
      if (vt) vt.checked = true;
    }
  } catch (e) { /* ignore */ }

  showStep(0, false);
})();
