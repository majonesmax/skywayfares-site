// The masthead, drawn the moment the page starts so nothing jumps when the rest loads. Loaded first in <body>.
(function () {
  const LOGO = `<svg class="logo-sun" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffd23f"/><stop offset=".55" stop-color="#ff6b35"/><stop offset="1" stop-color="#e4007c"/></linearGradient>
    <clipPath id="sc"><circle cx="32" cy="34" r="24"/></clipPath></defs>
    <g clip-path="url(#sc)"><rect x="0" y="8" width="64" height="52" fill="url(#sg)"/>
    <rect x="0" y="38" width="64" height="3" fill="#1b1d4f"/><rect x="0" y="45" width="64" height="4" fill="#1b1d4f"/><rect x="0" y="53" width="64" height="6" fill="#1b1d4f"/></g>
    <path d="M6 30 L58 22 L60 25 L36 31 L28 40 L23 40 L27 32 L8 34 Z" fill="#fff" stroke="#1b1d4f" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
  const WING = `<svg viewBox="0 0 40 16" aria-hidden="true"><path d="M20 4 C14 2 6 2 0 4 C6 6 10 8 14 9 C8 9 4 10 2 11 C8 12 14 12 18 11 L20 13 L22 11 C26 12 32 12 38 11 C36 10 32 9 26 9 C30 8 34 6 40 4 C34 2 26 2 20 4 Z" fill="currentColor"/><circle cx="20" cy="7" r="3" fill="#fff" stroke="currentColor" stroke-width="1.4"/></svg>`;
  const STEPS = [['results', 'Flights'], ['seats', 'Seats'], ['extras', 'Extras'], ['checkout', 'Pay'], ['ticket', 'Ticket']];
  function signedIn() { try { const c = JSON.parse(localStorage.getItem('skyway.club.v1')); return (c && c.current && c.members[c.current]) || null; } catch { return null; } }
  function wings() {
    const m = signedIn();
    if (m) return m.wings;
    try { const v = localStorage.getItem('skyway.wallet.v1'); return v == null ? 120 : +v; } catch { return 120; }
  }
  function SkyHead(step) {
    const head = document.createElement('header');
    head.className = 'mast';
    head.innerHTML = `
      <div class="mast-in">
        <a class="logo" href="index.html">${LOGO}<span class="logo-words"><b>SKYWAY</b><i>Fares</i></span></a>
        <nav class="mast-nav"><a href="index.html">Book a trip</a><a href="index.html#deals">Fare deals</a><a href="club.html">Skyway Club</a><a href="about.html">About</a></nav>
        <a class="club-link" id="club-link" href="club.html">${signedIn() ? `SKY 1985-${signedIn().number}` : 'Sign in'}</a>
        <div class="wallet" title="Your Wings. Spend them here. Earn more with a job."><span class="wing">${WING}</span><b id="wallet-n">${wings()}</b> Wings</div>
      </div>
      <div class="stripes" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>`;
    document.body.prepend(head);
    if (step) {
      const at = STEPS.findIndex((x) => x[0] === step);
      const nav = document.createElement('ol');
      nav.className = 'steps';
      nav.innerHTML = STEPS.map(([, label], i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}"><span>${i + 1}</span>${label}</li>`).join('');
      head.after(nav);
    }
  }
  SkyHead.WING = WING;
  window.SkyHead = SkyHead;
})();
