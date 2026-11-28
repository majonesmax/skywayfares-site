// The booking form's pickers: a city index laid out like a timetable's, and a 1985 wall calendar.
(function () {
  const K = window.Skyway;
  let open = null;
  function shut() { if (open) { open.remove(); document.removeEventListener('mousedown', outside, true); document.removeEventListener('keydown', esc); open = null; } }
  function outside(e) { if (open && !open.contains(e.target) && !e.target.closest('.pick')) shut(); }
  function esc(e) { if (e.key === 'Escape') shut(); }
  function place(box, anchor) {
    shut();
    document.body.append(box);
    const r = anchor.getBoundingClientRect();
    const w = box.offsetWidth;
    const left = Math.max(8, Math.min(window.scrollX + r.left, window.scrollX + document.documentElement.clientWidth - w - 8));
    box.style.left = `${left}px`;
    box.style.top = `${window.scrollY + r.bottom + 6}px`;
    open = box;
    setTimeout(() => { document.addEventListener('mousedown', outside, true); document.addEventListener('keydown', esc); });
  }

  // Every airport the timetables serve, A to Z by city, with its state or country and code.
  const all = Object.keys(K.AP).sort((a, b) => K.placeName(a).localeCompare(K.placeName(b)) || a.localeCompare(b));
  function city(anchor, title, current, done) {
    const box = document.createElement('div');
    box.className = 'picker index';
    box.innerHTML = `<div class="index-head"><b>${title}</b><input type="text" placeholder="Type a city or a code" aria-label="Narrow the list"></div>
      <div class="letters"></div><div class="index-list" tabindex="-1"></div>`;
    const list = box.querySelector('.index-list'), input = box.querySelector('input'), letters = box.querySelector('.letters');
    function paint(q = '') {
      const want = q.trim().toLowerCase();
      const re = new RegExp('(^|[^a-z])' + want.replace(/[^a-z0-9 ]/g, ''));
      const shown = all.filter((c) => !want || c.toLowerCase() === want || re.test(K.placeLong(c).toLowerCase()));
      let html = '', last = '';
      for (const c of shown) {
        const L = K.placeName(c)[0].toUpperCase();
        if (L !== last) { html += `<h4 id="ix-${L}">${L}</h4>`; last = L; }
        html += `<button type="button" data-c="${c}" class="${c === current ? 'on' : ''}"><span>${K.placeName(c)} <em>${K.where(c)}</em></span><b>${c}</b></button>`;
      }
      list.innerHTML = html || '<p>No city by that name in the timetables.</p>';
      const have = new Set(shown.map((c) => K.placeName(c)[0].toUpperCase()));
      letters.innerHTML = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((L) => `<button type="button" ${have.has(L) ? '' : 'disabled'}>${L}</button>`).join('');
    }
    paint();
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-c]');
      if (b) { done(b.dataset.c); shut(); return; }
      const L = e.target.closest('.letters button');
      if (L) { const h = box.querySelector(`#ix-${L.textContent}`); if (h) list.scrollTop = h.offsetTop - list.offsetTop - 6; }
    });
    input.addEventListener('input', () => paint(input.value));
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const b = list.querySelector('[data-c]'); if (b) { done(b.dataset.c); shut(); } } });
    place(box, anchor);
    input.focus();
    const on = list.querySelector('.on');
    if (on) list.scrollTop = on.offsetTop - list.offsetTop - 60;
  }

  // A month of 1985, Sundays in red. The site lives in 1985 so the calendar does too.
  function date(anchor, current, earliest, done) {
    const box = document.createElement('div');
    box.className = 'picker cal';
    let m = +current.slice(5, 7) - 1;
    function paint() {
      const first = new Date(Date.UTC(1985, m, 1)).getUTCDay();
      const days = new Date(Date.UTC(1985, m + 1, 0)).getUTCDate();
      let cells = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => `<span class="dow ${i ? '' : 'sun'}">${d}</span>`).join('');
      for (let i = 0; i < first; i++) cells += '<span></span>';
      for (let d = 1; d <= days; d++) {
        const iso = `1985-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const cls = [(first + d - 1) % 7 === 0 ? 'sun' : '', iso === current ? 'on' : '', earliest && iso > earliest && iso < current ? 'range' : ''].join(' ');
        cells += `<button type="button" class="${cls}" data-d="${iso}" ${earliest && iso < earliest ? 'disabled' : ''}>${d}</button>`;
      }
      box.innerHTML = `<div class="cal-head"><button type="button" data-m="-1" aria-label="Previous month" ${m ? '' : 'disabled'}>◂</button>
        <div><b>${K.MONTHS[m]}</b> <span>1985</span></div><button type="button" data-m="1" aria-label="Next month" ${m < 11 ? '' : 'disabled'}>▸</button></div>
        <div class="cal-grid">${cells}</div><div class="cal-note">Pick a day and we'll check every airline flying it.</div>`;
    }
    paint();
    box.addEventListener('click', (e) => {
      const step = e.target.closest('[data-m]');
      if (step) { m = Math.max(0, Math.min(11, m + +step.dataset.m)); paint(); return; }
      const d = e.target.closest('[data-d]');
      if (d && !d.disabled) { done(d.dataset.d); shut(); }
    });
    place(box, anchor);
  }

  window.Pickers = { city, date, shut };
})();
