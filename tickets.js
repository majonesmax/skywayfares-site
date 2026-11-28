// The souvenir ticket: the coupon on the page and the PDF, made from a booked trip (the one just paid for, or one
// kept by the Skyway Club). In the manner of a 1985 ticket and itinerary: red-ink rules and boxes, typed entries,
// the agency's stripes across the top.
(function () {
  function parts(s) {
    const K = Skyway;
    const legs = [...s.out.legs, ...(s.ret?.legs || [])];
    const MEAL = { Breakfast: 'B', Lunch: 'L', Dinner: 'D', Snack: 'S', 'Beverage service': 'BEV' };
    const mon = (d) => { const t = new Date(d * 86400000); return `${String(t.getUTCDate()).padStart(2, '0')}${K.MONTHS[t.getUTCMonth()].slice(0, 3).toUpperCase()}`; };
    const seatsOf = (l) => (s.seats?.[l.key] || []);
    const clsOf = (l) => seatsOf(l).some((id) => K.cabin(l.kind).find((r) => r.row === parseInt(id, 10))?.cls === 'first') ? 'F' : 'Y';
    const extras = K.ADDONS.filter((a) => s.addons?.[a.id]);
    const issued = K.longDate(s.trip.depart).split(', ').slice(1).join(' ');
    return { K, legs, MEAL, mon, seatsOf, clsOf, extras, issued };
  }
  function coupon(s) {
    const { K, legs, mon, seatsOf, clsOf, extras, issued } = parts(s);
    return `<div class="tkt-band"></div><div class="tkt-in">
    <div class="tkt-top"><b>Skyway Fares</b><span>${K.TAGLINES[3].toUpperCase()}</span></div>
    <div class="tkt-grid">
      <div class="wide"><span>Name of passenger</span>${s.names.join(' / ').toUpperCase()}</div>
      <div><span>Record locator</span>${s.booking.ref}</div><div><span>Issued</span>${issued}</div>
      ${legs.map((l) => `<div class="wide"><span>From / To</span>${l.from} ${K.town(l.from).toUpperCase()}<br>${l.to} ${K.town(l.to).toUpperCase()}</div>
        <div><span>Carrier · Flight · Class</span>${K.AL[l.al].code} ${l.n} · ${clsOf(l)}</div>
        <div><span>Date · Time · Seat</span>${mon(l.d)} · ${K.clock(l.depL).toUpperCase()} · ${seatsOf(l).join(' ') || 'GATE'}</div>`).join('')}
      <div class="wide"><span>Fare paid</span>${s.booking.paid} WINGS</div><div class="wide"><span>Form of payment</span>WINGS · NONREFUNDABLE</div>
      ${extras.length ? `<div class="full"><span>Ground arrangements</span>${extras.map((a) => a.name.toUpperCase()).join(' · ')}</div>` : ''}
    </div>
    <div class="tkt-foot">This is a souvenir from Skyway Fares. It isn't a ticket and it isn't valid for travel.</div>
    </div><div class="tkt-stamp">SOUVENIR<br>NOT GOOD FOR PASSAGE</div>`;
  }
  function pdf(s) {
    const { K, legs, MEAL, mon, seatsOf, clsOf, extras, issued } = parts(s);

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    const W = 612, M = 40, RED = [179, 58, 43], INK = [45, 42, 46], PLUM = [143, 70, 114];
    const bands = [[242, 194, 91], [240, 149, 77], [229, 105, 74], [214, 83, 122], [143, 70, 114]];
    bands.forEach((c, i) => { doc.setFillColor(...c); doc.rect(0, i * 7, W, 7, 'F'); });
    doc.setFillColor(255, 253, 246); doc.rect(0, 35, W, 757, 'F');

    // Big pale watermark.
    doc.saveGraphicsState();
    doc.setGState(new doc.GState({ opacity: 0.08 }));
    doc.setTextColor(...PLUM); doc.setFont('helvetica', 'bold'); doc.setFontSize(110);
    doc.text('SOUVENIR', 120, 620, { angle: 32 });
    doc.restoreGraphicsState();

    doc.setTextColor(...PLUM); doc.setFont('helvetica', 'bolditalic'); doc.setFontSize(30);
    doc.text('SKYWAY FARES', M, 78);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...RED);
    doc.text('PASSENGER ITINERARY AND SOUVENIR TICKET', M, 94);
    doc.setFont('courier', 'normal'); doc.setFontSize(9);
    doc.text(K.TAGLINES[3].toUpperCase(), M, 106);

    // The plain notice, boxed like the auditor's coupon.
    doc.setDrawColor(...RED); doc.setLineWidth(2); doc.rect(372, 56, 200, 52);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text('SOUVENIR', 472, 76, { align: 'center' });
    doc.setFontSize(11); doc.text('NOT GOOD FOR PASSAGE', 472, 96, { align: 'center' });

    // A grid of boxes: label in small red caps, entry typed.
    doc.setLineWidth(0.7);
    const box = (x, y, w, h, label, value, big) => {
      doc.setDrawColor(...RED); doc.rect(x, y, w, h);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor(...RED); doc.text(label.toUpperCase(), x + 4, y + 9);
      doc.setFont('courier', 'bold'); doc.setFontSize(big ? 14 : 10.5); doc.setTextColor(...INK);
      doc.text(String(value), x + 4, y + h - 7, { maxWidth: w - 8 });
    };
    let y = 128;
    box(M, y, 300, 34, 'Name of passenger', s.names.join(' / ').toUpperCase().slice(0, 44));
    box(M + 300, y, 112, 34, 'Record locator', s.booking.ref, true);
    box(M + 412, y, 120, 34, 'Date of issue', issued.toUpperCase());
    y += 50;

    // The itinerary, like the flight coupons' rows.
    const cols = [['From', 82], ['To', 82], ['Carrier', 104], ['Flight', 44], ['Cl', 24], ['Date', 50], ['Leaves', 50], ['Arrives', 50], ['Seat', 46]];
    let x = M;
    doc.setFillColor(251, 230, 180); doc.rect(M, y, 532, 16, 'F');
    doc.setDrawColor(...RED); doc.rect(M, y, 532, 16);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(...RED);
    for (const [label, w] of cols) { doc.text(label.toUpperCase(), x + 4, y + 11); x += w; }
    y += 16;
    for (const l of legs) {
      const meal = K.mealFor(l);
      const row = [`${l.from} ${K.town(l.from).toUpperCase()}`, `${l.to} ${K.town(l.to).toUpperCase()}`, K.AL[l.al].short.toUpperCase(), String(l.n), clsOf(l), mon(l.d),
        K.clock(l.depL).toUpperCase(), K.clock(l.arrL).toUpperCase() + (K.dayMark(l.arrL) ? K.dayMark(l.arrL) : ''), seatsOf(l).join(' ') || 'GATE'];
      x = M;
      doc.setDrawColor(...RED); doc.rect(M, y, 532, 30);
      doc.setFont('courier', 'bold'); doc.setFontSize(9); doc.setTextColor(...INK);
      row.forEach((v, i) => { doc.text(doc.splitTextToSize(v, cols[i][1] - 6).slice(0, 2), x + 4, y + 12); x += cols[i][1]; });
      doc.setFont('courier', 'normal'); doc.setFontSize(7); doc.setTextColor(...RED);
      doc.text(`${K.typeName(l.al, l.kind).toUpperCase()}  ·  MEAL ${MEAL[meal.name] || 'S'}  ·  ${clsOf(l) === 'F' ? 'FIRST' : 'COACH'}  ·  STATUS OK`, M + 168, y + 26);
      y += 30;
    }
    y += 14;

    // Fare and payment.
    box(M, y, 176, 34, 'Fare paid', `${s.booking.paid} WINGS`, true);
    box(M + 176, y, 176, 34, 'Form of payment', 'WINGS');
    box(M + 352, y, 180, 34, 'Endorsements', 'NONREF  ·  SOUVENIR');
    y += 48;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(...RED);
    doc.text('CHARGES', M, y);
    y += 6;
    doc.setFont('courier', 'normal'); doc.setFontSize(9); doc.setTextColor(...INK);
    for (const line of s.booking.lines) {
      y += 12;
      doc.text(doc.splitTextToSize(line.what.toUpperCase(), 440)[0], M, y);
      doc.text(`${line.wings}`, M + 532, y, { align: 'right' });
    }
    y += 24;

    // The plain words, as a ticket's conditions of contract would sit.
    doc.setDrawColor(...PLUM); doc.setLineWidth(1.2); doc.rect(M, y, 532, 70);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...PLUM);
    doc.text('THIS IS A SOUVENIR. IT IS NOT VALID FOR TRAVEL.', M + 266, y + 20, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...INK);
    doc.text('This keepsake from Skyway Fares is not a ticket. No airline will honor it.', M + 266, y + 40, { align: 'center' });

    // A tear line and a passenger receipt stub.
    y += 96;
    doc.setLineDashPattern([4, 3], 0); doc.setDrawColor(...RED); doc.line(M, y, M + 532, y); doc.setLineDashPattern([], 0);
    y += 16;
    bands.forEach((c, i) => { doc.setFillColor(...c); doc.rect(M, y + i * 3, 70, 3, 'F'); });
    doc.setFont('helvetica', 'bolditalic'); doc.setFontSize(12); doc.setTextColor(...PLUM); doc.text('PASSENGER RECEIPT', M + 82, y + 12);
    doc.setFont('courier', 'normal'); doc.setFontSize(9); doc.setTextColor(...INK);
    doc.text(`${s.booking.ref}  ·  ${legs[0].from} TO ${s.out.to}${s.ret ? ' AND BACK' : ''}  ·  ${s.booking.paid} WINGS  ·  SOUVENIR ONLY`, M + 82, y + 26);
    if (extras.length) doc.text(`GROUND: ${extras.map((a) => a.name.toUpperCase()).join(' / ')}`.slice(0, 96), M + 82, y + 38);

    doc.save(`skyway-souvenir-${s.booking.ref}.pdf`);
  }
  window.SkywayTicket = { coupon, pdf };
})();
