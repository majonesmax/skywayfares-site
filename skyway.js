// Skyway Fares: the shared parts of every page. The route search over Ghostflights' real timetables, fares in Wings,
// seat maps, menus, the trip kept in localStorage, the header and the banner ads, and the bag-room job.
(function () {
  const DATA = window.SKYWAY_DATA;
  const GF = window.Ghostflights;
  const DAY = 86400000;
  const AP = DATA.airports;
  const AL = DATA.airlines;

  // ---- The trip, kept in this browser. ----
  const KEY = 'skyway.trip.v1';
  const WALLET = 'skyway.wallet.v1';
  const START_WINGS = 120;
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* a private window: the page still works */ } }
  let memWallet = null;
  // A guest's Wings, or the signed-in member's.
  function wallet() {
    const m = member();
    if (m) return m.wings;
    try { const v = localStorage.getItem(WALLET); if (v != null) return +v; } catch {}
    return memWallet ?? START_WINGS;
  }
  function setWallet(v) {
    const n = Math.max(0, Math.round(v));
    if (member()) updateMember((m) => { m.wings = n; });
    else { memWallet = n; try { localStorage.setItem(WALLET, String(n)); } catch {} }
    paintWallet();
  }

  // ---- The Skyway Club: member cards kept in this browser only. A card is its number, a hash of its 5-character
  // code word and what it's earned: Wings, trips, jobs played, miles flown. Nothing else, and nothing leaves here.
  const CLUB = 'skyway.club.v1';
  let memClub = null;
  function club() {
    try { const c = JSON.parse(localStorage.getItem(CLUB)); if (c && c.members) return c; } catch {}
    return memClub || { members: {}, current: null };
  }
  function saveClub(c) { memClub = c; try { localStorage.setItem(CLUB, JSON.stringify(c)); } catch {} }
  function member() { const c = club(); return (c.current && c.members[c.current]) || null; }
  function updateMember(fn) { const c = club(); const m = c.current && c.members[c.current]; if (m) { fn(m); saveClub(c); } }
  const codeOk = (code) => /^[A-Z0-9]{5}$/.test(String(code || '').toUpperCase());
  async function hashCode(number, code) {
    const text = `skyway:${number}:${String(code).toUpperCase()}`;
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      let h = 2166136261;
      for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
      return `f${h.toString(16)}`;
    }
  }
  // Member numbers look like SKY 1985-04217.
  const memberNo = (digits) => `SKY 1985-${digits}`;
  const digitsOf = (text) => (String(text || '').match(/(\d{5})\s*$/) || [])[1] || null;
  async function join(code) {
    if (!codeOk(code)) throw new Error('code');
    const c = club();
    let d;
    do d = String(10000 + Math.floor(Math.random() * 90000)); while (c.members[d]);
    c.members[d] = { number: d, hash: await hashCode(d, code), joined: today1985(), wings: wallet(), trips: [], jobs: 0, miles: 0 };
    c.current = d;
    saveClub(c);
    paintWallet();
    return c.members[d];
  }
  async function signIn(number, code) {
    const d = digitsOf(number), c = club();
    if (!d || !c.members[d] || !codeOk(code)) return false;
    if (c.members[d].hash !== (await hashCode(d, code))) return false;
    c.current = d; saveClub(c); paintWallet();
    return true;
  }
  function signOut() { const c = club(); c.current = null; saveClub(c); paintWallet(); }
  const TIERS = [['Gold', 25000], ['Silver', 10000], ['Blue', 0]];
  const tierOf = (miles) => TIERS.find(([, at]) => miles >= at);
  // A paid trip goes on the member's card with the miles its flights cover (the member's own seat, not the party's).
  function keepTrip(s) {
    updateMember((m) => {
      const legs = [...(s.out?.legs || []), ...(s.ret?.legs || [])];
      const flown = Math.round(legs.reduce((t, l) => t + miles(l.from, l.to), 0));
      m.trips.unshift({ trip: s.trip, out: s.out, ret: s.ret || null, seats: s.seats || {}, meals: s.meals || {}, addons: s.addons || {},
        names: s.names, booking: s.booking, miles: flown });
      m.miles += flown;
    });
  }
  function updateTrip(ref, fn) { updateMember((m) => { const t = m.trips.find((x) => x.booking.ref === ref); if (t) fn(t); }); }
  function noteJob() { updateMember((m) => { m.jobs++; }); }

  // ---- Places and times. ----
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dayOf = (iso) => Math.floor(Date.parse(iso + 'T00:00:00Z') / DAY); // days since 1970
  const isoOf = (d) => new Date(d * DAY).toISOString().slice(0, 10);
  const longDate = (iso) => { const t = new Date(iso + 'T00:00:00Z'); return `${DAYS[t.getUTCDay()]}, ${MONTHS[t.getUTCMonth()]} ${t.getUTCDate()}, ${t.getUTCFullYear()}`; };
  const shortDate = (iso) => { const t = new Date(iso + 'T00:00:00Z'); return `${DAYS[t.getUTCDay()].slice(0, 3)} ${MONTHS[t.getUTCMonth()].slice(0, 3)} ${t.getUTCDate()}`; };
  const city = (c) => AP[c][0];
  const town = (c) => AP[c][0].split('/')[0]; // Minneapolis, Dallas: how people said it
  const where = (c) => AP[c][2];
  const placeName = (c) => (AP[c][1] ? `${AP[c][0]} (${AP[c][1]})` : AP[c][0]);
  const placeLong = (c) => `${placeName(c)}${AP[c][2] ? ', ' + AP[c][2] : ''}`;
  // A clock time as the timetables printed it: 7:05a, 12:40p.
  const clock = (min) => { const m = ((min % 1440) + 1440) % 1440, h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')}${h < 12 ? 'a' : 'p'}`; };
  const span = (min) => `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`;
  const miles = (a, b) => GF.km([AP[a][3], AP[a][4]], [AP[b][3], AP[b][4]]) / 1.609;
  // Full type names, only as exact as the timetables are: their codes say 727 or 737, not which series, and only some
  // say which DC-9.
  const FULL = {
    B722: 'Boeing 727', B733: 'Boeing 737', B752: 'Boeing 757', B747: 'Boeing 747', B74S: 'Boeing 747SP',
    DC91: 'McDonnell Douglas DC-9', DC93: 'McDonnell Douglas DC-9', DC95: 'McDonnell Douglas DC-9-50', MD82: 'McDonnell Douglas MD-80',
    DC10: 'McDonnell Douglas DC-10', L101: 'Lockheed L-1011 TriStar', L15: 'Lockheed L-1011-500 TriStar', A30B: 'Airbus A300',
    B462: 'British Aerospace 146', CV580: 'Convair 580',
  };
  const typeName = (al, kind) => FULL[kind] || (AL[al].types && AL[al].types[kind]) || kind;
  // The plane's side view in its airline's paint (Ghostflights' drawings), or nothing.
  const planeImg = (al, kind, n, cls = 'plane-pic') => {
    const files = DATA.planes?.[al]?.[kind];
    if (!files) return '';
    return `<img class="${cls}" src="planes/${files[n % files.length]}" alt="" loading="lazy" decoding="async">`;
  };
  const flightName = (leg) => `${AL[leg.al].short} ${leg.n}`;

  // ---- The legs that fly on a day, by the timetables (Ghostflights' own flies()). ----
  const legCache = new Map();
  function legsOn(d) {
    if (legCache.has(d)) return legCache.get(d);
    const legs = [];
    for (const [al, a] of Object.entries(AL)) {
      for (const row of a.rows) {
        if (!GF.flies(row, d, a.year)) continue;
        const [n, from, to, leave, offset, block, , , , kind] = row;
        const dep = d * DAY + (offset + leave) * 60000, arr = dep + block * 60000;
        legs.push({ al, n, from, to, kind, block, dep, arr, d, key: `${al}:${n}:${from}-${to}:${d}` });
      }
    }
    legCache.set(d, legs);
    return legs;
  }
  // A leg's local clock at each end: minutes after midnight of the trip's first day at that airport.
  function localMin(t, airport, d0) { return Math.round((t - d0 * DAY) / 60000 - AP[airport][5]); }

  // ---- The route search. ----
  // Itineraries from one airport to another leaving on day d: nonstops, then one- and two-stop connections across any
  // carriers. A connection must be at the same airport, after the minimum connecting time (35 minutes on the same
  // airline, 60 between airlines, 15 when it's the same flight number going on) and within 6 hours. A stop must be
  // roughly on the way. Later legs may fly the next day.
  const MCT_SAME = 35, MCT_INTER = 60, MCT_THRU = 15, MAX_WAIT = 360;
  function connects(a, b) {
    const gap = (b.dep - a.arr) / 60000;
    const thru = a.al === b.al && a.n === b.n;
    const min = thru ? MCT_THRU : a.al === b.al ? MCT_SAME : MCT_INTER;
    return gap >= min && gap <= MAX_WAIT;
  }
  function search(from, to, iso) {
    const d = dayOf(iso);
    const legs = legsOn(d).concat(legsOn(d + 1));
    const byFrom = new Map(), byPair = new Map();
    for (const l of legs) {
      (byFrom.get(l.from) || byFrom.set(l.from, []).get(l.from)).push(l);
      const p = l.from + l.to;
      (byPair.get(p) || byPair.set(p, []).get(p)).push(l);
    }
    const direct = miles(from, to);
    const okVia = (path, next) => path.reduce((s, x) => s + miles(x.from, x.to), 0) + miles(next, to) <= direct * 1.5 + 250;
    const found = [];
    for (const l1 of byFrom.get(from) || []) {
      if (l1.d !== d) continue; // the first flight leaves on the chosen day
      if (l1.to === to) { found.push([l1]); continue; }
      if (!okVia([l1], l1.to)) continue;
      for (const l2 of byFrom.get(l1.to) || []) {
        if (l2.to === from || !connects(l1, l2)) continue;
        if (l2.to === to) { found.push([l1, l2]); continue; }
        if (miles(l2.to, to) >= miles(l1.to, to) || !okVia([l1, l2], l2.to)) continue;
        for (const l3 of byPair.get(l2.to + to) || []) if (connects(l2, l3)) found.push([l1, l2, l3]);
      }
    }
    let its = found.map((legs) => itinerary(legs, d));
    if (!its.length) return its;
    // Keep the sensible ones: nothing much slower than the quickest way there, and none another beats on every count.
    const quickest = Math.min(...its.map((i) => i.elapsed));
    its = its.filter((i) => i.elapsed <= Math.max(quickest * 2, quickest + 300));
    its = its.filter((a) => !its.some((b) => b !== a && b.depT >= a.depT && b.arrT <= a.arrT && b.stops <= a.stops && b.fare <= a.fare
      && (b.depT > a.depT || b.arrT < a.arrT || b.stops < a.stops || b.fare < a.fare)));
    its.sort((a, b) => a.elapsed + a.stops * 45 - (b.elapsed + b.stops * 45));
    return its.slice(0, 60).sort((a, b) => a.depT - b.depT);
  }

  // ---- Fares, in Wings. Invented, the same every time: by the miles flown, less on People Express and on night coach
  // (leaving 9p to 6a), a connection a little cheaper a mile than a nonstop, and 3 Wings for each change of airline.
  function legFare(l, d) {
    const local = localMin(l.dep, l.from, d) % 1440;
    let f = 6 + 0.05 * miles(l.from, l.to);
    if (l.al === 'PE1981') f *= 0.6;
    if (local < 360 || local >= 1260) f *= 0.75;
    return f;
  }
  function itinerary(legs, d) {
    const first = legs[0], last = legs[legs.length - 1];
    let fare = legs.reduce((s, l) => s + legFare(l, d), 0);
    let changes = 0;
    for (let i = 1; i < legs.length; i++) if (legs[i].al !== legs[i - 1].al) changes++;
    if (legs.length > 1) fare = fare * 0.92 + 3 * changes;
    return {
      legs: legs.map((l) => ({ ...l, depL: localMin(l.dep, l.from, d), arrL: localMin(l.arr, l.to, d) })),
      d, from: first.from, to: last.to, depT: first.dep, arrT: last.arr, elapsed: Math.round((last.arr - first.dep) / 60000),
      stops: legs.length - 1, airlines: [...new Set(legs.map((l) => l.al))], fare: Math.max(9, Math.round(fare)),
    };
  }
  // How a stop is made: the same flight number going on (no change of planes), or a change.
  function stopNote(a, b) {
    return a.al === b.al && a.n === b.n ? `Stops in ${town(a.to)}. Same plane` : `Change planes in ${town(a.to)}`;
  }
  const dayMark = (min) => { const k = Math.floor(min / 1440); return k > 0 ? `+${k}` : ''; };

  // ---- Airline marks: our own, a tile in each airline's 1985 color with its two-letter code. ----
  const INK = {
    RC1979: '#2f5fa8', NWA: '#c8102e', WA1926: '#d0202e', EA1926: '#1d4f91', PS1949: '#e6007e', OZ1950: '#00845a',
    TW1930: '#b5121b', PA1927: '#0b5fa5', PI1948: '#13306b', OC1967: '#f26b1d', RW1968: '#e8b100', PE1981: '#7a1f3d',
    MC1981: '#008c95', BI1928: '#ef7d00', CO1934: '#c58b00', ML1979: '#a6192e', AL1979: '#5b2a86',
    HP1981: '#4d6a9e', FL1950: '#d4360c', AQ1946: '#ec6f31',
  };
  const mark = (al) => `<span class="mark" style="--ink:${INK[al] || '#333'}" title="${AL[al].name}">${AL[al].code}</span>`;

  // ---- Seat maps: a sketch of a typical cabin for each type (not the airline's real layout). ----
  // first: rows and letters by aisle ("AC|DF"); coach the same; stretch: the roomier rows; smoking: the last rows.
  const CABINS = {
    B722: { first: [3, 'AC|DF'], coach: [24, 'ABC|DEF'], stretch: [1, 12], smoking: 6 },
    B733: { first: [2, 'AC|DF'], coach: [18, 'ABC|DEF'], stretch: [1, 9], smoking: 5 },
    B752: { first: [4, 'AC|DF'], coach: [26, 'ABC|DEF'], stretch: [1, 14], smoking: 6 },
    DC91: { first: [2, 'AC|DF'], coach: [14, 'AB|CDE'], stretch: [1, 7], smoking: 4 },
    DC93: { first: [2, 'AC|DF'], coach: [18, 'AB|CDE'], stretch: [1, 9], smoking: 5 },
    DC95: { first: [3, 'AC|DF'], coach: [20, 'AB|CDE'], stretch: [1, 10], smoking: 5 },
    MD82: { first: [3, 'AC|DF'], coach: [24, 'AB|CDE'], stretch: [1, 11], smoking: 6 },
    B462: { first: [0, ''], coach: [18, 'ABC|DE'], stretch: [1, 9], smoking: 4 },
    CV580: { first: [0, ''], coach: [12, 'AB|CD'], stretch: [1], smoking: 3 },
    DC10: { first: [5, 'AC|DG|HK'], coach: [30, 'AB|CDEFG|HK'], stretch: [1, 14], smoking: 8 },
    L101: { first: [5, 'AC|DG|HK'], coach: [30, 'AB|CDEFG|HK'], stretch: [1, 14], smoking: 8 },
    L15: { first: [4, 'AC|DG|HK'], coach: [26, 'AB|CDEFG|HK'], stretch: [1, 12], smoking: 7 },
    A30B: { first: [4, 'AC|DG|HK'], coach: [28, 'AB|CDEG|HK'], stretch: [1, 13], smoking: 7 },
    // The 747's upper deck, behind the spiral stair: by 1985 most airlines had turned the old lounge into a small
    // cabin of 2+2 seats sold as first or business (about 12 to 16 on the -100/-200, fewer on the SP). Ours: 4 rows
    // on the 747, 3 on the SP, numbered from 71, priced like first.
    B747: { first: [5, 'AC|DG|HK'], coach: [38, 'ABC|DEFG|HJK'], stretch: [1, 16], smoking: 9, upper: [4, 'AB|DE'] },
    B74S: { first: [4, 'AC|DG|HK'], coach: [30, 'ABC|DEFG|HJK'], stretch: [1, 13], smoking: 8, upper: [3, 'AB|DE'] },
  };
  const SEAT_PRICE = { first: 35, stretch: 8, coach: 0 };
  function cabin(kind) {
    const c = CABINS[kind] || CABINS.B722, rows = [];
    let r = 1;
    for (let i = 0; i < c.first[0]; i++) rows.push({ row: r++, cls: 'first', groups: c.first[1].split('|') });
    const coach0 = r + (c.first[0] ? 2 : 0); // a gap in numbering, as cabins had
    r = coach0;
    for (let i = 0; i < c.coach[0]; i++) {
      const k = i + 1;
      rows.push({ row: r++, cls: c.stretch.includes(k) ? 'stretch' : 'coach', smoking: k > c.coach[0] - c.smoking, groups: c.coach[1].split('|') });
    }
    for (let i = 0; i < (c.upper?.[0] || 0); i++) rows.push({ row: 71 + i, cls: 'first', deck: 'upper', groups: c.upper[1].split('|') });
    return rows;
  }
  // Seats others hold on a flight. A local simulation, the same for everyone who looks at the same moment: each flight
  // (its key carries its date) ends up 55 to 70 percent full, like the load factors of the day. It fills from about a
  // fifth full two months out as the date comes closer on the site's clock (today's date and time, in 1985). Each
  // seat has its own place in the queue, so a seat taken stays taken.
  const seed = (text) => { let h = 2166136261; for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return h; };
  // This moment, moved to 1985: today's date there, the time it is now (as a UTC instant, like each leg's departure).
  function now1985() { const t = new Date(); return dayOf(today1985()) + (t.getHours() * 60 + t.getMinutes() + t.getTimezoneOffset()) / 1440; }
  function loadFactor(leg) {
    const final = 0.55 + (seed(leg.key) % 1000) / 1000 * 0.15;
    const out = leg.dep / DAY - now1985();
    if (out <= 0) return final;
    return final - (final - 0.2) * Math.min(1, out / 60) ** 0.7;
  }
  function taken(leg, seat) { return (seed(leg.key + seat) % 10000) / 10000 < loadFactor(leg); }
  const departed = (leg) => leg.dep / DAY < now1985();

  // ---- Meals: what a period menu offered, by the time of day and the length of the flight. ----
  function mealFor(leg) {
    const local = ((leg.depL % 1440) + 1440) % 1440;
    if (leg.block < 75) return { name: 'Beverage service', short: true, choices: [{ id: 'nuts', name: 'Honey-roasted peanuts with your drink', wings: 0 }] };
    const special = [
      { id: 'kosher', name: 'Kosher meal, sealed', wings: 0 },
      { id: 'veg', name: 'Vegetarian plate', wings: 0 },
      { id: 'lowsalt', name: 'Low-sodium plate', wings: 0 },
    ];
    if (local >= 300 && local < 630) return { name: 'Breakfast', choices: [
      { id: 'omelet', name: 'Cheese omelet with sausage links and a warm croissant', wings: 0 },
      { id: 'pancakes', name: 'Buttermilk pancakes with maple syrup', wings: 0 },
      { id: 'steakeggs', name: 'Steak and eggs with hash browns', wings: 6 }, ...special] };
    if (local >= 630 && local < 900) return { name: 'Lunch', choices: [
      { id: 'chefsalad', name: "Chef's salad with ham and Swiss and a dinner roll", wings: 0 },
      { id: 'reuben', name: 'Hot Reuben sandwich with a pickle spear', wings: 0 },
      { id: 'shrimp', name: 'Shrimp cocktail and a cold lobster salad', wings: 8 }, ...special] };
    if (local >= 960 && local < 1290) return { name: 'Dinner', choices: [
      { id: 'kiev', name: 'Chicken Kiev with rice pilaf and green beans', wings: 0 },
      { id: 'salisbury', name: 'Salisbury steak with mashed potatoes and gravy', wings: 0 },
      { id: 'stroganoff', name: 'Beef stroganoff over egg noodles', wings: 0 },
      { id: 'chateau', name: 'Chateaubriand carved at your seat with a split of red', wings: 12 }, ...special] };
    return { name: 'Snack', choices: [
      { id: 'cheese', name: 'Cheese and crackers with fresh fruit', wings: 0 },
      { id: 'sundae', name: 'Ice cream sundae from the cart', wings: 3 }] };
  }

  // ---- Prices of the whole trip. ----
  function bill(s) {
    const pax = s.trip?.pax || 1, lines = [];
    for (const which of ['out', 'ret']) {
      const it = s[which];
      if (!it) continue;
      lines.push({ what: `${town(it.from)} to ${town(it.to)} (${pax} × ${it.fare})`, wings: it.fare * pax });
    }
    const legs = [...(s.out?.legs || []), ...(s.ret?.legs || [])];
    let seats = 0, meals = 0;
    for (const l of legs) {
      const rows = cabin(l.kind);
      for (const seat of s.seats?.[l.key] || []) {
        const r = rows.find((x) => x.row === parseInt(seat, 10));
        if (r) seats += SEAT_PRICE[r.cls];
      }
      const m = mealFor(l);
      for (const id of s.meals?.[l.key] || []) meals += (m.choices.find((c) => c.id === id) || {}).wings || 0;
    }
    if (seats) lines.push({ what: 'Seat upgrades', wings: seats });
    if (meals) lines.push({ what: 'Meal upgrades', wings: meals });
    for (const a of ADDONS) if (s.addons?.[a.id]) lines.push({ what: a.name, wings: a.wings });
    return { lines, total: lines.reduce((t, l) => t + l.wings, 0) };
  }
  const ADDONS = [
    { id: 'motel', name: 'Three nights at the Sandpiper Motor Lodge', wings: 30,
      about: 'There\'s a pool out front. Every room has a color TV and a phone.' },
    { id: 'wagon', name: 'A station wagon for three days', wings: 18,
      about: 'It has wood-grain sides and air conditioning. The miles are unlimited. Fill it up before you bring it back.' },
    { id: 'camera', name: 'A disposable-flash camera kit for the trip', wings: 6,
      about: 'It takes 24 pictures. Mail it back to us in the envelope and the prints come in a week.' },
  ];

  // ---- Taglines, the owner's set. The hero takes the next one on each visit. ----
  const TAGLINES = ["Prices like it's 1985.", "Fly like it's 1985.", "Every fare is a 1985 fare.", "Book it like it's 1985.",
    'Where the jets still smoke and the meals are hot.'];
  function heroTagline() {
    let n = 0;
    try { n = (+localStorage.getItem('skyway.tagline.v1') + 1) % TAGLINES.length || 0; localStorage.setItem('skyway.tagline.v1', String(n)); } catch {}
    return TAGLINES[n];
  }
  const stillFlying = (al) => `Still flying ${AL[al].short}.`;

  // ---- The page frame: masthead, steps, wallet, footer. ----
  const STEPS = [['results', 'Flights'], ['seats', 'Seats'], ['extras', 'Extras'], ['checkout', 'Pay'], ['ticket', 'Ticket']];
  function frame(step) {
    if (!document.querySelector('.mast')) window.SkyHead(step);
    const foot = document.createElement('footer');
    foot.className = 'foot';
    foot.innerHTML = `
      <div class="foot-in">
        <div><b>Skyway Fares</b>${TAGLINES[4]}</div>
        <div>Call us at 1-800-555-0119. Our agents answer seven days a week.</div>
        <div class="foot-links"><a href="index.html">Book a trip</a><a href="index.html#deals">Fare deals</a><a href="about.html">About</a></div>
      </div>`;
    document.body.append(foot);
  }
  function paintWallet() {
    const el = document.getElementById('wallet-n'); if (el) el.textContent = wallet();
    const link = document.getElementById('club-link'); if (link) { const m = member(); link.textContent = m ? memberNo(m.number) : 'Sign in'; }
  }

  const WING = window.SkyHead.WING;

  // ---- Banner ads, the kind every page ran. ----
  const BANNERS = {
    air: `<a class="banner b-air" href="#" data-ad="air">
      <div class="b-frames"><span>Skyarium Air</span><span>It flies to the sun.</span><span>It starts in 1986.</span></div>
      <div class="b-sun" aria-hidden="true"></div><small>Watch for us in 1986.</small></a>`,
    ghost: `<a class="banner b-ghost" href="https://ghostflights.tv" target="_blank" rel="noopener" data-ad="ghost">
      <div class="b-copy">Tonight's flights are on the air at <b>Ghostflights</b>. Channel 0 is the guide.</div><div class="b-cta">Tune in ▸</div></a>`,
    sky: `<a class="banner b-sky" href="https://skyarium.app" target="_blank" rel="noopener" data-ad="sky">
      <div class="b-copy"><b>Skyarium</b> shows the planes flying over your house. See them in your sky.</div><div class="b-cta">Look up ▸</div></a>`,
  };
  // Our sponsors: made-up businesses of 1985, each with a 555-01xx number.
  const SPONSORS = {
    luggage: ['Sunvista Luggage', 'comes in six colors. It survives any bag room in the country.', '1-800-555-0142', '#f9ded3'],
    film: ['Clearday 200 Film', 'keeps your vacation in color for years. Pick up a three-pack at the gift shop.', '1-800-555-0157', '#fbe6b4'],
    cars: ['Coastway Rent-A-Car', 'has convertibles waiting at Los Angeles and Miami. Weekend rentals get unlimited miles.', '1-800-555-0163', '#cfe6e1'],
    motel: ['Sandhaven Motor Inns', 'has 40 inns across Florida. Kids stay free and every pool is heated.', '1-800-555-0171', '#f6cdd6'],
    checks: ['Globecrest Travelers Checks', 'are replaced fast if they go missing. Ask for them at your bank.', '1-800-555-0128', '#dbe8ef'],
    park: ['Starcoast Adventure Park', 'opens the Comet coaster in Orlando this summer. Kids under six ride free.', '1-800-555-0186', '#fde3b0'],
    tapes: ['The Tunewalker', 'plays your tapes for 20 hours on two AA batteries. Bring your music on board.', '1-800-555-0134', '#e9d6e3'],
    lounge: ['The Gate Nine Club', 'is the place to wait out a connection. Find us in Chicago and Atlanta.', '1-800-555-0195', '#fbd9bf'],
  };
  for (const [k, [name, copy, phone, bg]] of Object.entries(SPONSORS)) {
    BANNERS[k] = `<a class="banner b-sponsor" href="#" data-ad="${k}" style="background:${bg}">
      <div class="b-copy"><b>${name}</b> ${copy}</div><div class="b-phone">${phone}</div></a>`;
  }
  // Fill a page's ad slots: at most one job (the current offer), at most one house ad that links off (Ghostflights or
  // Skyarium, taking turns), sponsors in the rest.
  function fillAds(slots, { job = true, house = true, air = false } = {}) {
    const kinds = [];
    if (air) kinds.push('air');
    if (job && window.Jobs) kinds.push(window.Jobs.offer());
    if (house) {
      let n = 0;
      try { n = (+localStorage.getItem('skyway.house.v1') + 1) % 2 || 0; localStorage.setItem('skyway.house.v1', String(n)); } catch {}
      kinds.push(['ghost', 'sky'][n]);
    }
    const pool = Object.keys(SPONSORS).sort(() => Math.random() - 0.5);
    while (kinds.length < slots.length) kinds.push(pool.shift());
    slots.forEach((el, i) => el && banner(el, kinds[i]));
  }
  // A job's banner, from its own ad copy in jobs.js.
  function jobBanner(kind) {
    const [tag, head, rest, cta] = window.Jobs.JOBS[kind].ad;
    return `<a class="banner b-job b-${kind}" href="#" data-ad="${kind}"><div class="b-tag">${tag}</div>
      <div class="b-copy"><b>${head}</b> ${rest}</div><div class="b-cta">${cta} ▸</div></a>`;
  }
  function banner(el, which, onJob) {
    el.innerHTML = window.Jobs?.JOBS[which] ? jobBanner(which) : BANNERS[which];
    el.querySelector('a').addEventListener('click', (e) => {
      const ad = e.currentTarget.dataset.ad;
      if (ad === 'ghost' || ad === 'sky') return;
      e.preventDefault();
      if (window.Jobs?.JOBS[ad]) window.Jobs.play(ad, onJob);
      else if (ad === 'air') notice('Skyarium Air', 'Our own airline is still on the drawing board. Watch this space in 1986.');
      else if (SPONSORS[ad]) notice(SPONSORS[ad][0], `Call ${SPONSORS[ad][2]} and ask for our free color brochure.`);
    });
  }

  // A small notice box.
  function notice(title, text, action, then) {
    const box = modal(`<h3>${title}</h3><p>${text}</p><div class="row-end">${action ? `<button class="btn" data-go>${action}</button>` : ''}<button class="btn ghost" data-close>Close</button></div>`);
    box.querySelector('[data-go]')?.addEventListener('click', () => { close(box); then(); });
  }
  function modal(html, cls = '') {
    const wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    wrap.innerHTML = `<div class="modal ${cls}" role="dialog" aria-modal="true">${html}</div>`;
    wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-close]')) close(wrap); });
    document.body.append(wrap);
    return wrap;
  }
  function close(w) { w.dispatchEvent(new Event('closed')); w.remove(); }

  // ---- Jobs live in jobs.js. The bag room is the first. ----
  function bagRoom(onDone) { return window.Jobs.play('bags', onDone); }
  function pick(list, k) { const a = list.slice(); const out = []; while (a.length && out.length < k) out.push(a.splice(Math.floor(Math.random() * a.length), 1)[0]); return out; }
  // Today's date in 1985: the site's year.
  function today1985() { const t = new Date(); return `1985-${String(t.getMonth() + 1).padStart(2, '0')}-${String(Math.min(t.getDate(), t.getMonth() === 1 ? 28 : 31)).padStart(2, '0')}`; }

  window.Skyway = {
    DATA, AP, AL, town, load, save, wallet, setWallet, club, member, join, signIn, signOut, codeOk, memberNo, digitsOf, tierOf, TIERS, keepTrip, updateTrip, noteJob, START_WINGS, dayOf, isoOf, longDate, shortDate, city, where, placeName, placeLong,
    clock, span, miles, typeName, planeImg, flightName, legsOn, search, stopNote, dayMark, mark, INK, cabin, taken, loadFactor, departed, now1985, SEAT_PRICE, mealFor, bill, ADDONS,
    TAGLINES, heroTagline, stillFlying, frame, banner, fillAds, notice, modal, close, bagRoom, today1985, MONTHS, DAYS, WING,
  };
})();
