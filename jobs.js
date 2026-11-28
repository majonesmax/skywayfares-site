// Jobs: 30-second shifts that pay Wings, 2 for each thing done right. Each one is about a real flight on your trip (or
// one flying that day). Play by click, tap or keyboard. Checkout offers a different one after each shift.
(function () {
  const K = window.Skyway;
  const ORDER = ['bags', 'passports', 'scale', 'galley'];
  const KEY = 'skyway.jobs.v1';
  const PAY = 2;
  const rand = (n) => Math.floor(Math.random() * n);
  const pick = (list, k) => { const a = list.slice(), out = []; while (a.length && out.length < k) out.push(a.splice(rand(a.length), 1)[0]); return out; };
  const domestic = (c) => /^[A-Z]{2}$/.test(K.AP[c][2]) || ['Puerto Rico', 'U.S. Virgin Islands', 'Guam'].includes(K.AP[c][2]);

  // Which job checkout offers next: the one after the last you played, round and round.
  function offer() { try { return ORDER[(+localStorage.getItem(KEY) || 0) % ORDER.length]; } catch { return ORDER[memo % ORDER.length]; } }
  let memo = 0;
  function played(kind) { memo = ORDER.indexOf(kind) + 1; try { localStorage.setItem(KEY, String(memo)); } catch {} }

  // What the jobs know: your trip and the day's flights.
  function context() {
    const s = K.load();
    const iso = s.trip?.depart || K.today1985();
    const d0 = K.dayOf(iso);
    const day = K.legsOn(d0).map((l) => ({ ...l, depL: Math.round((l.dep - d0 * 86400000) / 60000 - K.AP[l.from][5]) }));
    const legs = [...(s.out?.legs || []), ...(s.ret?.legs || [])];
    const spokes = (a) => new Set(day.filter((l) => l.from === a).map((l) => l.to));
    return { s, iso, day, legs, spokes };
  }

  const JOBS = {
    // The bag room: a bag comes down the belt. Send it to the cart for its tag.
    bags: {
      ad: ['HELP WANTED', 'Sort bags for 30 seconds.', 'Get paid in Wings.', 'Start a shift'],
      setup(ctx) {
        const mine = ctx.legs.filter((l) => ctx.spokes(l.from).size >= 3).sort((a, b) => ctx.spokes(b.from).size - ctx.spokes(a.from).size);
        const f = mine[0] || ctx.day.find((l) => l.from === 'MSP');
        const carts = [f.to, ...pick([...ctx.spokes(f.from)].filter((c) => c !== f.to), 2)].sort();
        let want;
        return {
          tag: 'BAG ROOM', unit: 'Sorted',
          title: `<b>Sort the bags for ${K.flightName(f)}</b> at ${K.town(f.from)}. Send every bag to the cart for its tag. Click a cart or press 1, 2 or 3.`,
          stage: '<div class="belt"><div class="bag"><div class="tag"><b></b><small></small></div></div></div>',
          controls: `<div class="carts">${carts.map((c, i) => `<button class="cart" data-in="${c}"><kbd>${i + 1}</kbd><b>${c}</b><small>${K.city(c)}</small></button>`).join('')}</div>`,
          key: (k) => carts[+k - 1],
          next(stage) {
            want = carts[rand(carts.length)];
            const bag = stage.querySelector('.bag');
            bag.querySelector('b').textContent = want; bag.querySelector('small').textContent = K.city(want);
            bag.classList.remove('in'); void bag.offsetWidth; bag.classList.add('in');
            bag.style.setProperty('--tilt', `${rand(11) - 5}deg`);
            bag.style.setProperty('--hue', [350, 200, 140, 40, 280][rand(5)]);
          },
          check: (v) => v === want,
          wrong: (stage) => { const b = stage.querySelector('.bag'); b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 300); },
        };
      },
    },

    // Customs: stamp each passport inside the entry box as the stamp swings past.
    passports: {
      ad: ['NOW HIRING', 'Stamp passports at customs.', 'We need steady hands.', 'Apply'],
      setup(ctx) {
        const trip = new Set(ctx.legs.flatMap((l) => [l.from, l.to]));
        const intl = ctx.day.filter((l) => !domestic(l.from) && domestic(l.to));
        const f = intl.find((l) => trip.has(l.to)) || intl.find((l) => ['MIA', 'JFK'].includes(l.to)) || intl[0];
        const lands = [K.AP[f.from][2], 'United States'];
        let x = 0, dir = 1, box = 0.5, raf = 0, last = 0, locked = false, stageEl = null;
        const speed = 0.9; // page widths a second
        const tick = (t) => {
          const dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
          if (!locked) { x += dir * speed * dt; if (x > 1) { x = 1; dir = -1; } if (x < 0) { x = 0; dir = 1; } }
          const head = stageEl.querySelector('.stamp-head'); if (head) head.style.left = `${x * 100}%`;
          raf = requestAnimationFrame(tick);
        };
        return {
          tag: 'CUSTOMS', unit: 'Stamped',
          title: `<b>Stamp passports off ${K.flightName(f)}</b> from ${K.city(f.from)} at ${K.town(f.to)}. Stamp when the stamp is over the empty entry box. Click Stamp, tap or press the space bar.`,
          stage: `<div class="desk"><div class="passport"><div class="pp-cover"><small>PASSPORT</small><b></b></div>
            <div class="pp-page"><div class="pp-track"><div class="pp-box"><span>ENTRY</span></div><div class="stamp-head"></div></div>
            <div class="pp-line">${K.flightName(f).toUpperCase()} · ${f.from}–${f.to}</div></div></div></div>`,
          controls: '<div class="carts one"><button class="cart" data-in="stamp"><kbd>Space</kbd><b>STAMP</b></button></div>',
          key: (k) => (k === ' ' || k === 'Enter' || k === '1' ? 'stamp' : null),
          start(stage) { stageEl = stage; raf = requestAnimationFrame(tick); },
          stop() { cancelAnimationFrame(raf); },
          next(stage) {
            locked = false; box = 0.15 + Math.random() * 0.7;
            const b = stage.querySelector('.pp-box'); b.style.left = `${box * 100}%`; b.classList.remove('done', 'smudge');
            const land = lands[rand(lands.length)];
            stage.querySelector('.pp-cover b').textContent = land.toUpperCase();
            stage.querySelector('.passport').style.setProperty('--cover', land === 'United States' ? '#3b4a7a' : ['#7a2f3f', '#2f5e4e', '#5a3b6e'][rand(3)]);
          },
          check: () => Math.abs(x - box) < 0.075,
          right(stage, next) {
            locked = true;
            const b = stage.querySelector('.pp-box'); b.classList.add('done');
            b.querySelector('span').textContent = `ADMITTED ${K.shortDate(ctx.iso).toUpperCase()} ${f.to}`;
            setTimeout(next, 350);
            return true;
          },
          wrong(stage) { stage.querySelector('.pp-box').classList.add('smudge'); setTimeout(() => stage.querySelector('.pp-box')?.classList.remove('smudge'), 300); },
        };
      },
    },

    // Check-in: a bag on the scale. Up to 70 pounds gets a tag. Anything over goes back to the passenger.
    scale: {
      ad: ['HELP WANTED', 'Work the scale at check-in.', 'Over 70 pounds goes back.', 'Start a shift'],
      setup(ctx) {
        const f = ctx.legs[0] || ctx.day.find((l) => l.from === 'MSP');
        let lb = 0;
        return {
          tag: 'TICKET COUNTER', unit: 'Weighed',
          title: `<b>Weigh the bags for ${K.flightName(f)}</b> at ${K.town(f.from)}. A bag up to 70 pounds gets a tag. A heavier one goes back. Press 1 or 2.`,
          stage: `<div class="counter"><div class="dial"><div class="needle"></div><div class="dial-n"><b>0</b> lb</div></div>
            <div class="scale-bag"><div class="bag in"><div class="tag"><b>${f.to}</b><small>${K.city(f.to)}</small></div></div></div></div>`,
          controls: '<div class="carts two"><button class="cart" data-in="ok"><kbd>1</kbd><b>TAG IT</b><small>70 lb or less</small></button><button class="cart" data-in="heavy"><kbd>2</kbd><b>TOO HEAVY</b><small>Over 70 lb</small></button></div>',
          key: (k) => ({ 1: 'ok', 2: 'heavy', ArrowLeft: 'ok', ArrowRight: 'heavy' })[k],
          next(stage) {
            lb = Math.random() < 0.55 ? 24 + rand(47) : 71 + rand(22);
            stage.querySelector('.dial-n b').textContent = lb;
            stage.querySelector('.needle').style.transform = `rotate(${-120 + (lb / 100) * 240}deg)`;
            const bag = stage.querySelector('.scale-bag .bag');
            bag.style.setProperty('--hue', [350, 200, 140, 40, 280][rand(5)]);
            bag.style.transform = `scale(${0.75 + lb / 300})`;
          },
          check: (v) => (v === 'ok') === (lb <= 70),
          wrong: (stage) => { const d = stage.querySelector('.dial'); d.classList.add('shake'); setTimeout(() => d.classList.remove('shake'), 300); },
        };
      },
    },

    // The galley: load each row's tray from the order slip.
    galley: {
      ad: ['NOW HIRING', 'Load the galley cart.', 'The cooks need a hand.', 'Apply'],
      setup(ctx) {
        const meal = (l) => K.mealFor(l);
        const f = ctx.legs.find((l) => !meal(l).short && meal(l).choices.length > 2)
          || ctx.day.find((l) => l.from === 'MSP' && l.block >= 120 && meal(l).name === 'Dinner')
          || ctx.day.find((l) => !meal(l).short && meal(l).choices.length > 2);
        const m = meal(f);
        const dishes = m.choices.filter((c) => !['kosher', 'veg', 'lowsalt'].includes(c.id)).slice(0, 3);
        const short = (c) => c.name.split(/ with | over | carved | and a | from /)[0];
        const rows = K.cabin(f.kind);
        let want;
        return {
          tag: 'GALLEY', unit: 'Loaded',
          title: `<b>Load the ${m.name.toLowerCase()} cart for ${K.flightName(f)}</b> to ${K.town(f.to)}. Put the tray on the slip in the cart. Click a tray or press ${dishes.map((_, i) => i + 1).join(', ').replace(/, (\d)$/, ' or $1')}.`,
          stage: '<div class="galley"><div class="slip"><small>ORDER</small><b class="slip-row"></b><span class="slip-dish"></span></div><div class="cart-drawer"></div></div>',
          controls: `<div class="carts">${dishes.map((c, i) => `<button class="cart" data-in="${c.id}"><kbd>${i + 1}</kbd><b class="dish-b">${short(c)}</b></button>`).join('')}</div>`,
          key: (k) => dishes[+k - 1]?.id,
          next(stage) {
            want = dishes[rand(dishes.length)];
            const r = rows[rand(rows.length)];
            stage.querySelector('.slip-row').textContent = `ROW ${r.row}${r.groups.join('')[rand(r.groups.join('').length)]}`;
            stage.querySelector('.slip-dish').textContent = short(want);
            const slip = stage.querySelector('.slip'); slip.classList.remove('in'); void slip.offsetWidth; slip.classList.add('in');
          },
          check: (v) => v === want.id,
          right(stage, next) {
            const d = stage.querySelector('.cart-drawer');
            d.insertAdjacentHTML('beforeend', '<i></i>');
            if (d.children.length > 12) d.firstElementChild.remove();
            next();
            return true;
          },
          wrong: (stage) => { const s = stage.querySelector('.slip'); s.classList.add('shake'); setTimeout(() => s.classList.remove('shake'), 300); },
        };
      },
    },
  };

  // The shift: 30 seconds on the clock, 2 Wings for each one right.
  function play(kind, onDone) {
    const job = JOBS[kind].setup(context());
    const box = K.modal(`
      <div class="job-head"><div class="b-tag">${job.tag}</div><div>${job.title}</div></div>
      <div class="job-bar"><span>Time <b data-time>30</b></span><span>${job.unit} <b data-n>0</b></span><span>Earned <b data-w>0</b> Wings</span></div>
      <div class="job-stage">${job.stage}</div>
      ${job.controls}
      <div class="job-foot"><button class="btn" data-start>Clock in</button><button class="btn ghost" data-close>Not now</button></div>`, `job job-${kind}`);
    const stage = box.querySelector('.job-stage');
    let left = 30, n = 0, earned = 0, timer = null, running = false;
    const next = () => job.next(stage);
    job.next(stage);
    const send = (v) => {
      if (!running || v == null) return;
      const btn = box.querySelector(`[data-in="${v}"]`);
      if (job.check(v)) {
        n++; earned += PAY;
        box.querySelector('[data-n]').textContent = n; box.querySelector('[data-w]').textContent = earned;
        btn?.classList.add('hit'); setTimeout(() => btn?.classList.remove('hit'), 180);
        if (!(job.right && job.right(stage, next))) next();
      } else {
        btn?.classList.add('miss'); setTimeout(() => btn?.classList.remove('miss'), 300);
        job.wrong && job.wrong(stage);
      }
    };
    box.querySelectorAll('[data-in]').forEach((b) => b.addEventListener('click', () => send(b.dataset.in)));
    if (kind === 'passports') stage.addEventListener('click', () => send('stamp'));
    const keys = (e) => { const v = job.key(e.key); if (v != null && running) { e.preventDefault(); send(v); } };
    document.addEventListener('keydown', keys);
    box.addEventListener('closed', () => { clearInterval(timer); job.stop && job.stop(); document.removeEventListener('keydown', keys); });
    const start = box.querySelector('[data-start]');
    start.addEventListener('click', () => {
      if (running || timer) return;
      start.disabled = true; running = true; job.start && job.start(stage);
      timer = setInterval(() => {
        left--; box.querySelector('[data-time]').textContent = left;
        if (left > 0) return;
        clearInterval(timer); running = false; job.stop && job.stop();
        K.setWallet(K.wallet() + earned);
        K.noteJob();
        played(kind);
        stage.innerHTML = `<div class="shift-end"><b>Shift's over.</b> ${job.unit} ${n}. You earned ${earned} Wings.</div>`;
        start.textContent = 'Done'; start.disabled = false;
        start.onclick = () => { K.close(box); onDone && onDone(); };
      }, 1000);
    });
    return box;
  }

  window.Jobs = { ORDER, JOBS, offer, play, played };
})();
