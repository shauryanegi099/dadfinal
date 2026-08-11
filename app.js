/* ==========================================================================
   Presque Isle Hotel — Guest Folio Generator
   app.js
   ========================================================================== */
(function () {
'use strict';

/* --------------------------------------------------------------- constants */

/* Fixed for every folio — never editable. */
const HOTEL = {
  name : 'Presque Isle Hotel',
  addr : ['116 Main St', 'Presque Isle Maine 04769', '1-207-764-6504', 'welcome@presqueislehotel.com']
};

const ROOM_TYPES = ['DOUBLE STANDARD', 'STANDARD KING', 'STANDARD KING SUIT'];

/* Ready-made rows for the Taxes & fees list. kind: 'pct' of all charges, or 'flat'. */
const FEE_PRESETS = [
  { label:'State Tax',           kind:'pct',  value:'9'   },
  { label:'Lodging Tax',         kind:'pct',  value:'9'   },
  { label:'City / Occupancy Tax',kind:'pct',  value:'0'   },
  { label:'CC Processing Fee',   kind:'pct',  value:'3'   },
  { label:'Resort Fee',          kind:'flat', value:'0'   },
  { label:'Cleaning Fee',        kind:'flat', value:'0'   },
  { label:'Custom…',             kind:'pct',  value:'0'   }
];

/* One-click line types for the charges list. */
const CHARGE_PRESETS = [
  'Room rate', 'State Tax', 'CC Processing Fee', 'Resort Fee', 'Parking',
  'Pet Fee', 'Cleaning Fee', 'Early Check-in', 'Late Check-out',
  'Miscellaneous', 'Adjustment', 'Refund'
];

/* 100px === 1 inch */
const SIZES = {
  'letter-landscape': { w:1100, h:850,  fmt:'letter', ori:'landscape', wIn:11,    hIn:8.5  },
  'letter-portrait' : { w:850,  h:1100, fmt:'letter', ori:'portrait',  wIn:8.5,   hIn:11   },
  'a4-landscape'    : { w:1169, h:827,  fmt:'a4',     ori:'landscape', wIn:11.69, hIn:8.27 },
  'a4-portrait'     : { w:827,  h:1169, fmt:'a4',     ori:'portrait',  wIn:8.27,  hIn:11.69}
};

const STORE_KEY = 'pih-folio-v1';

/* A few px of overflow must not spill into an almost-blank extra page. */
const PAGE_SLACK = 10;

/* ------------------------------------------------------------------- state */

function blankLine () {
  return { resId:'', dt:'', name:'', room:'', type:'', qty:'', debit:'', credit:'' };
}

function emptyState () {
  return {
    doc  : { printedAt:nowLocal(), dashTitle:'Presque Isle Hotel - Nextgen dashboard',
             docTitle:'Guest Folio', showHeader:true, showBalance:false, pageSize:'letter-landscape' },
    guest: { name:'', folio:'', email:'', phone:'' },
    stay : { checkIn:'', checkOut:'', nights:'', resDate:'', source:'', origin:'', srcId:'', cancelFee:'' },
    fees : [],                 /* {label, kind:'pct'|'flat', value, on} */
    feesAuto: true,            /* print each enabled fee as a summary line */
    lines: []
  };
}

function blankFee (p) {
  return Object.assign({ label:'Tax', kind:'pct', value:'0', on:true }, p || {});
}

/* Shown the very first time the app is opened, so the receptionist can see an
   exact match of the reference folio before clearing it with “New folio”. */
function sampleState () {
  const s = emptyState();
  s.doc.printedAt = '2026-08-05T11:21';
  /* Fictional placeholder guest — never put real guest details in here. */
  s.guest = { name:'Jordan Avery', folio:'9600000000001',
              email:'jordan.avery@example.com', phone:'+1 207 555 0142' };
  s.stay  = { checkIn:'2026-08-05', checkOut:'2026-08-06', nights:'1', resDate:'2026-03-30',
              source:'Booking.com', origin:'', srcId:'5900000001', cancelFee:'0' };
  s.lines = [{
    resId:'9600000000001', dt:'2026-07-20', name:'Jordan Avery', room:'N/A',
    type:'Credit Card - master x4242 - Payment Processed (Gateway Connection - Cloudbeds Payments)',
    qty:'', debit:'', credit:'145.60'
  }];
  return s;
}

let state = load() || sampleState();

/* ------------------------------------------------------------------ helpers */

const $ = id => document.getElementById(id);

function esc (v) {
  return String(v == null ? '' : v)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
const escBr = v => esc(v).replace(/\n/g, '<br>');

function nowLocal () {
  const d = new Date(), p = n => String(n).padStart(2,'0');
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/* "2026-08-05" -> "08/05/2026" */
function fmtDate (iso) {
  if (!iso) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[2]}/${m[3]}/${m[1]}` : iso;
}

/* "2026-08-05T11:21" -> "8/5/26, 11:21 AM" */
function fmtPrinted (v) {
  if (!v) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v);
  if (!m) return v;
  const yy = m[1].slice(2), mo = +m[2], da = +m[3];
  let h = +m[4];
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${mo}/${da}/${yy}, ${h}:${m[5]} ${ap}`;
}

function num (v) {
  if (v == null || v === '') return null;
  const n = parseFloat(String(v).replace(/[^0-9.\-]/g, ''));
  return isFinite(n) ? n : null;
}
const fixed2 = n => n.toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });
function money (v) { const n = num(v); return n == null ? '' : '$' + fixed2(n); }
function usd  (n) { return 'USD ' + fixed2(n || 0); }

function daysBetween (a, b) {
  if (!a || !b) return null;
  const d1 = new Date(a + 'T00:00'), d2 = new Date(b + 'T00:00');
  if (isNaN(d1) || isNaN(d2)) return null;
  const n = Math.round((d2 - d1) / 86400000);
  return n >= 0 ? n : null;
}

/* "2026-08-05" + 2 -> "2026-08-07" */
function addDays (iso, n) {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00');
  if (isNaN(d)) return iso;
  d.setDate(d.getDate() + n);
  const p = v => String(v).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function save () {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  flashSaved();
}
function load () {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw), b = emptyState();

    /* migrate the old single-tax shape into the fees list */
    let fees = Array.isArray(p.fees) ? p.fees.map(f => blankFee(f)) : null;
    if (!fees) {
      fees = [];
      if (p.tax && (p.tax.enabled || num(p.tax.rate))) {
        fees.push(blankFee({ label:p.tax.label || 'Tax', kind:'pct',
                             value:String(p.tax.rate || '0'), on:!!p.tax.enabled }));
      }
    }

    return {
      doc  : Object.assign(b.doc,   p.doc   || {}),
      guest: Object.assign(b.guest, p.guest || {}),
      stay : Object.assign(b.stay,  p.stay  || {}),
      fees : fees,
      feesAuto: p.feesAuto !== false,
      lines: Array.isArray(p.lines) ? p.lines.map(l => Object.assign(blankLine(), l)) : []
    };
  } catch (e) { return null; }
}

let flashT;
function flashSaved () {
  const el = $('saveState');
  el.textContent = 'Saved';
  el.classList.add('flash');
  clearTimeout(flashT);
  flashT = setTimeout(() => el.classList.remove('flash'), 700);
}

/* ---------------------------------------------------------------- tax logic */

/* Percentages are charged on real charge lines only, never on other taxes. */
function chargeBase () {
  return state.lines.reduce((s, l) => s + (l.fee ? 0 : (num(l.debit) || 0)), 0);
}

function feeValue (fee, base) {
  const v = num(fee.value) || 0;
  return fee.kind === 'flat' ? v : base * Math.min(100, Math.max(0, v)) / 100;
}

function feeLabel (fee) {
  const v = num(fee.value) || 0;
  return fee.kind === 'flat' ? (fee.label || 'Fee')
                             : `${fee.label || 'Tax'} (${Math.min(100, Math.max(0, v))}%)`;
}

/* User lines plus the auto-generated tax/fee summary lines, in print order. */
function effectiveLines () {
  const lines = state.lines.slice();
  if (!state.feesAuto) return lines;

  const base = chargeBase();
  state.fees.filter(f => f.on).forEach(f => {
    lines.push({
      resId : state.guest.folio,
      dt    : state.stay.checkOut || state.stay.checkIn,
      name  : state.guest.name,
      room  : '',
      type  : feeLabel(f),
      qty   : '',
      debit : feeValue(f, base).toFixed(2),
      credit: '',
      fee   : true
    });
  });
  return lines;
}

/* =========================================================================
   FOLIO RENDERING  —  a faithful reproduction of the reference document
   ========================================================================= */

function renderFolio () {
  const d = state.doc, g = state.guest, s = state.stay;
  const lines = effectiveLines();
  const out = [];

  /* --- browser-print style header line ------------------------------- */
  if (d.showHeader) {
    out.push(
      `<div class="f-printhead">
         <div class="ph-left">${esc(fmtPrinted(d.printedAt))}</div>
         <div class="ph-mid">${esc(d.dashTitle)}</div>
         <div class="ph-right"></div>
       </div>`
    );
  }
  if (d.docTitle) out.push(`<div class="f-doctitle">${esc(d.docTitle)}</div>`);

  /* --- masthead: guest on the left, fixed hotel block on the right ---- */
  out.push(
    `<div class="f-masthead">
       <div class="f-guest">
         ${g.name  ? `<h1 class="f-guest-name">${esc(g.name)}</h1>` : ''}
         ${g.folio ? `<div class="f-guest-folio">${esc(g.folio)}</div>` : ''}
       </div>
       <div class="f-hotel">
         <div class="f-hotel-name">${esc(HOTEL.name)}</div>
         ${HOTEL.addr.map(l => `<div>${esc(l)}</div>`).join('')}
       </div>
     </div>`
  );
  out.push('<hr class="f-rule">');

  /* --- contact block -------------------------------------------------- */
  if (g.email || g.phone) {
    out.push('<div class="f-contact">');
    if (g.email) out.push(`<div><b>Email</b> ${esc(g.email)}</div>`);
    if (g.phone) out.push(`<div><b>Phone</b> ${esc(g.phone)}</div>`);
    out.push('</div>');
    out.push('<hr class="f-rule">');
  }

  /* --- reservation table ---------------------------------------------- */
  const stayVals = [
    fmtDate(s.checkIn), fmtDate(s.checkOut), s.nights, fmtDate(s.resDate),
    s.source, s.origin, s.srcId, money(s.cancelFee)
  ];
  if (stayVals.some(v => String(v || '').trim() !== '')) {
    out.push(
      `<table class="f-table">
         <colgroup>
           <col style="width:9%"><col style="width:10%"><col style="width:7%"><col style="width:15.5%">
           <col style="width:10.5%"><col style="width:8%"><col style="width:17%"><col style="width:23%">
         </colgroup>
         <thead><tr>
           <th>CHECK-IN</th><th>CHECK-OUT</th><th>NIGHTS</th><th>RESERVATION DATE:</th>
           <th>SOURCE</th><th>ORIGIN</th><th>SOURCE RESERVATION ID</th><th>CANCELLATION FEE</th>
         </tr></thead>
         <tbody><tr>${stayVals.map(v => `<td>${esc(v)}</td>`).join('')}</tr></tbody>
       </table>`
    );
    out.push('<hr class="f-rule">');
  }

  /* --- charges & payments table ---------------------------------------- */
  if (lines.length) {
    let totDebit = 0, totCredit = 0;
    const rows = lines.map(l => {
      totDebit  += num(l.debit)  || 0;
      totCredit += num(l.credit) || 0;
      return `<tr>
        <td>${esc(l.resId)}</td>
        <td>${esc(fmtDate(l.dt) || l.dt)}</td>
        <td>${esc(l.name)}</td>
        <td>${esc(l.room)}</td>
        <td>${escBr(l.type)}</td>
        <td>${esc(l.qty)}</td>
        <td class="num">${money(l.debit)}</td>
        <td class="num">${money(l.credit)}</td>
      </tr>`;
    }).join('');

    const balRow = d.showBalance
      ? `<tr class="f-balrow">
           <td colspan="5"></td><td class="f-totlabel">Balance due</td>
           <td class="num">${usd(totDebit - totCredit)}</td><td></td>
         </tr>`
      : '';

    out.push(
      `<table class="f-table">
         <colgroup>
           <col style="width:12.5%"><col style="width:9.5%"><col style="width:17%"><col style="width:14.5%">
           <col style="width:10%"><col style="width:10.5%"><col style="width:12.5%"><col style="width:13.5%">
         </colgroup>
         <thead><tr>
           <th>RES ID</th><th>DATE/TIME</th><th>NAME</th><th>ROOM</th>
           <th>TYPE</th><th>QUANTITY</th><th>DEBIT</th><th>CREDIT</th>
         </tr></thead>
         <tbody>
           ${rows}
           <tr class="f-totrow">
             <td colspan="5"></td><td class="f-totlabel">Total</td>
             <td class="num">${usd(totDebit)}</td><td class="num">${usd(totCredit)}</td>
           </tr>
           ${balRow}
         </tbody>
       </table>`
    );
  }

  $('page').innerHTML = out.join('');
  fitPreview();
}

/* ------------------------------------------------------------ preview fit */

function fitPreview () {
  const cfg    = SIZES[state.doc.pageSize] || SIZES['letter-landscape'];
  const scroll = $('previewScroll'), stage = $('previewStage'), page = $('page');

  /* clamp: a narrow/hidden pane gives a negative width, and a negative scale
     renders the whole folio mirrored and microscopic */
  const avail = scroll.clientWidth - 44;
  const scale = Math.min(1, Math.max(0.2, avail / cfg.w));

  stage.style.transform = `scale(${scale})`;
  stage.style.height    = (page.offsetHeight * scale) + 'px';

  const pages = Math.max(1, Math.ceil((page.offsetHeight - PAGE_SLACK) / cfg.h));
  $('pageCount').textContent =
    `${cfg.wIn}in × ${cfg.hIn}in · ${pages} page${pages > 1 ? 's' : ''} · ${Math.round(scale * 100)}%`;
}

function applyPageSize () {
  const cfg = SIZES[state.doc.pageSize] || SIZES['letter-landscape'];
  document.documentElement.style.setProperty('--page-w', cfg.w + 'px');
  document.documentElement.style.setProperty('--page-h', cfg.h + 'px');
  fitPreview();
}

/* =========================================================================
   LINE ITEM EDITOR
   ========================================================================= */

/* =========================================================================
   TAXES & FEES EDITOR
   ========================================================================= */

function renderFees () {
  const host = $('feeList');

  const rows = state.fees.map((f, i) => `
    <div class="fee-card" data-i="${i}">
      <label class="fee-on" title="Include this row">
        <input type="checkbox" data-k="on" ${f.on ? 'checked' : ''}>
      </label>
      <input class="fee-label" type="text" data-k="label" value="${esc(f.label)}"
             placeholder="State Tax" autocomplete="off">
      <select class="fee-kind" data-k="kind">
        <option value="pct"  ${f.kind === 'pct'  ? 'selected' : ''}>%</option>
        <option value="flat" ${f.kind === 'flat' ? 'selected' : ''}>$</option>
      </select>
      <input class="fee-val" type="text" inputmode="decimal" data-k="value"
             value="${esc(f.value)}" placeholder="0" autocomplete="off">
      <button class="icon-btn del" data-act="del" type="button" title="Remove">&times;</button>
    </div>`).join('');

  host.innerHTML = rows || '<div class="line-empty">No taxes or fees yet — add one below.</div>';
  renderFeeSummary();
}

function renderFeeSummary () {
  const base   = chargeBase();
  const on     = state.fees.filter(f => f.on);
  const total  = on.reduce((s, f) => s + feeValue(f, base), 0);
  const perNight = state.lines.some(l => l.fee);

  const parts = [
    `<label class="fee-auto"><input type="checkbox" id="feesAuto" ${state.feesAuto ? 'checked' : ''}>
       <span>Print each row as a summary line at the bottom</span></label>`,
    `<div class="fee-nums">
       <span>Charges <b>${money(base) || '$0.00'}</b></span>
       <span>Taxes &amp; fees <b>${money(total) || '$0.00'}</b></span>
       <span>Total <b>${money(base + total) || '$0.00'}</b></span>
     </div>`
  ];

  if (on.some(f => f.kind === 'pct') && base === 0) {
    parts.push(`<div class="fee-warn">No charge lines yet, so every % row works out to
      $0.00. Add a room charge above and the tax fills in automatically.</div>`);
  }
  if (perNight && state.feesAuto && on.length) {
    parts.push(`<div class="fee-warn">Taxes are already written under each night
      <em>and</em> summarised at the bottom — that double-counts them. Untick the box above.</div>`);
  }

  $('feeSummary').innerHTML = parts.join('');
  $('feesAuto').addEventListener('change', e => {
    state.feesAuto = e.target.checked;
    renderFolio(); renderFeeSummary(); save();
  });
}

function wireFeeList () {
  const host = $('feeList');

  host.addEventListener('input', e => {
    const k = e.target.dataset.k;
    if (!k || k === 'on') return;
    const i = +e.target.closest('.fee-card').dataset.i;
    state.fees[i][k] = e.target.value;
    renderFolio(); renderFeeSummary(); save();
  });

  host.addEventListener('change', e => {
    const k = e.target.dataset.k;
    if (k !== 'on' && k !== 'kind') return;
    const i = +e.target.closest('.fee-card').dataset.i;
    state.fees[i][k] = k === 'on' ? e.target.checked : e.target.value;
    renderFolio(); renderFeeSummary(); save();
  });

  host.addEventListener('click', e => {
    const btn = e.target.closest('[data-act="del"]');
    if (!btn) return;
    state.fees.splice(+btn.closest('.fee-card').dataset.i, 1);
    renderFees(); renderFolio(); save();
  });
}

function renderLines () {
  const host = $('lineList');

  if (!state.lines.length) {
    host.innerHTML = '<div class="line-empty">No charges yet — use “Add room charge”, ' +
                     '“Add payment”, or add a blank line.</div>';
    return;
  }

  host.innerHTML = state.lines.map((l, i) => `
    <div class="line-card" data-i="${i}">
      <div class="line-head">
        <span class="line-title">LINE ${i + 1}</span>
        <span class="line-tools">
          <button class="icon-btn" data-act="up"  type="button" title="Move up">&uarr;</button>
          <button class="icon-btn" data-act="dn"  type="button" title="Move down">&darr;</button>
          <button class="icon-btn" data-act="dup" type="button" title="Duplicate">&#10697;</button>
          <button class="icon-btn del" data-act="del" type="button" title="Delete">&times;</button>
        </span>
      </div>
      <div class="line-grid">
        <label class="field"><span>RES ID</span>
          <input type="text" data-k="resId" value="${esc(l.resId)}" autocomplete="off"></label>
        <label class="field"><span>DATE/TIME</span>
          <input type="date" data-k="dt" value="${esc(l.dt)}"></label>
        <label class="field"><span>NAME</span>
          <input type="text" data-k="name" value="${esc(l.name)}" autocomplete="off"></label>
        <label class="field"><span>ROOM</span>
          <input type="text" data-k="room" value="${esc(l.room)}" list="roomList" autocomplete="off"></label>
        <label class="field wide"><span>TYPE / DESCRIPTION</span>
          <textarea data-k="type" rows="2">${esc(l.type)}</textarea></label>
        <label class="field"><span>QUANTITY</span>
          <input type="text" data-k="qty" value="${esc(l.qty)}" autocomplete="off"></label>
        <label class="field"><span>DEBIT</span>
          <input type="text" data-k="debit" inputmode="decimal" value="${esc(l.debit)}" autocomplete="off"></label>
        <label class="field"><span>CREDIT</span>
          <input type="text" data-k="credit" inputmode="decimal" value="${esc(l.credit)}" autocomplete="off"></label>
      </div>
    </div>`).join('');
}

function wireLineList () {
  const host = $('lineList');

  /* typing inside a line — update state + preview only, so focus is kept */
  host.addEventListener('input', e => {
    const k = e.target.dataset.k;
    if (!k) return;
    const i = +e.target.closest('.line-card').dataset.i;
    state.lines[i][k] = e.target.value;
    renderFolio(); renderFeeSummary();
    save();
  });

  /* row tools — these change structure, so the editor is rebuilt */
  host.addEventListener('click', e => {
    const btn = e.target.closest('.icon-btn');
    if (!btn) return;
    const i = +btn.closest('.line-card').dataset.i;
    const act = btn.dataset.act;

    if (act === 'del') state.lines.splice(i, 1);
    if (act === 'dup') state.lines.splice(i + 1, 0, Object.assign({}, state.lines[i]));
    if (act === 'up' && i > 0) state.lines.splice(i - 1, 0, state.lines.splice(i, 1)[0]);
    if (act === 'dn' && i < state.lines.length - 1) state.lines.splice(i + 1, 0, state.lines.splice(i, 1)[0]);

    renderLines(); renderFolio(); renderFeeSummary(); save();
  });
}

function addLine (line) {
  state.lines.push(Object.assign(blankLine(), line));
  renderLines(); renderFolio(); renderFeeSummary(); save();
  const cards = $('lineList').querySelectorAll('.line-card');
  if (cards.length) cards[cards.length - 1].scrollIntoView({ behavior:'smooth', block:'nearest' });
}

/* =========================================================================
   FORM BINDING
   ========================================================================= */

/* id -> [section, key] */
const FIELDS = {
  g_name:['guest','name'], g_folio:['guest','folio'], g_email:['guest','email'], g_phone:['guest','phone'],

  s_checkin:['stay','checkIn'], s_checkout:['stay','checkOut'], s_nights:['stay','nights'],
  s_resdate:['stay','resDate'], s_source:['stay','source'], s_origin:['stay','origin'],
  s_srcid:['stay','srcId'], s_cancelfee:['stay','cancelFee'],

  d_printed:['doc','printedAt'], d_dashtitle:['doc','dashTitle'], d_doctitle:['doc','docTitle']
};
const CHECKS = { d_showheader:['doc','showHeader'], d_showbalance:['doc','showBalance'] };

function fillForm () {
  for (const id in FIELDS) { const [sec, k] = FIELDS[id]; $(id).value = state[sec][k] ?? ''; }
  for (const id in CHECKS) { const [sec, k] = CHECKS[id]; $(id).checked = !!state[sec][k]; }
  $('pageSize').value = state.doc.pageSize;
}

function wireForm () {
  for (const id in FIELDS) {
    const [sec, k] = FIELDS[id];
    $(id).addEventListener('input', e => {
      state[sec][k] = e.target.value;

      /* nights follow the dates unless the receptionist overrides them */
      if (id === 's_checkin' || id === 's_checkout') {
        const n = daysBetween(state.stay.checkIn, state.stay.checkOut);
        if (n != null) { state.stay.nights = String(n); $('s_nights').value = n; }
      }
      renderFolio(); renderFeeSummary(); save();
    });
  }

  for (const id in CHECKS) {
    const [sec, k] = CHECKS[id];
    $(id).addEventListener('change', e => { state[sec][k] = e.target.checked; renderFolio(); save(); });
  }

  /* ---- taxes & fees ---- */
  $('btnAddFee').addEventListener('click', () => {
    const p = FEE_PRESETS[+$('feePreset').value] || FEE_PRESETS[0];
    state.fees.push(blankFee({ label:p.label === 'Custom…' ? '' : p.label,
                               kind:p.kind, value:p.value, on:true }));
    renderFees(); renderFolio(); save();
    const cards = $('feeList').querySelectorAll('.fee-card');
    if (cards.length) cards[cards.length - 1].querySelector('.fee-label').focus();
  });

  $('pageSize').addEventListener('change', e => {
    state.doc.pageSize = e.target.value;
    applyPageSize(); renderFolio(); save();
  });

  /* ---- quick add: room charge ---- */
  $('btnAddRoom').addEventListener('click', () => {
    const type     = $('q_roomtype').value;
    const room     = $('q_roomno').value;
    const nights   = num($('q_nights').value);
    const rate     = num($('q_rate').value);
    const n        = Math.max(1, nights == null ? (num(state.stay.nights) || 1) : nights);
    const start    = $('q_date').value || state.stay.checkIn;
    const perNight = $('q_pernight').checked;
    const withFees = $('q_withfees').checked;

    const common = { resId:state.guest.folio, name:state.guest.name, room:room };
    const batch  = [];

    if (perNight) {
      for (let i = 0; i < n; i++) {
        const d = addDays(start, i);
        batch.push(Object.assign({}, common, {
          dt:d, type:`Room rate - ${type}`, qty:'1',
          debit: rate == null ? '' : rate.toFixed(2), credit:''
        }));
        if (withFees) {
          state.fees.filter(f => f.on).forEach(f => batch.push(Object.assign({}, common, {
            dt:d, type:feeLabel(f), qty:'',
            debit: feeValue(f, rate || 0).toFixed(2), credit:'', fee:true
          })));
        }
      }
    } else {
      batch.push(Object.assign({}, common, {
        dt:start, type:`Room rate - ${type}`, qty:String(n),
        debit: rate == null ? '' : (rate * n).toFixed(2), credit:''
      }));
    }

    batch.forEach(l => state.lines.push(Object.assign(blankLine(), l)));
    if (withFees) state.feesAuto = false;      /* they're already on each night */

    renderLines(); renderFolio(); renderFeeSummary(); save();
    $('q_rate').value = ''; $('q_nights').value = '';
  });

  /* ---- quick add: payment ---- */
  $('btnAddPayment').addEventListener('click', () => {
    const method  = $('p_method').value;
    const last4   = $('p_last4').value.trim();
    const status  = $('p_status').value;
    const gateway = $('p_gateway').value.trim();

    let type = method;
    if (last4)   type += ` x${last4}`;
    if (status)  type += ` - ${status}`;
    if (gateway) type += ` (${gateway})`;

    const amt = num($('p_amount').value);
    addLine({
      resId : state.guest.folio,
      dt    : $('p_date').value,
      name  : state.guest.name,
      room  : 'N/A',
      type  : type,
      qty   : '',
      debit : '',
      credit: amt == null ? '' : amt.toFixed(2)
    });
    $('p_amount').value = '';
  });

  $('btnAddPreset').addEventListener('click', () => {
    const label = $('chargePreset').value;
    addLine({
      resId: state.guest.folio, name: state.guest.name,
      dt: state.stay.checkIn, type: label === '(blank line)' ? '' : label
    });
  });

  $('btnReset').addEventListener('click', () => {
    if (!confirm('Start a new blank folio? The current one will be cleared.')) return;
    const size = state.doc.pageSize;
    state = emptyState();
    state.doc.pageSize = size;
    fillForm(); applyPageSize(); renderFees(); renderLines(); renderFolio(); save();
  });

  $('btnPrint').addEventListener('click', doPrint);
  $('btnPdf').addEventListener('click', doPdf);

  window.addEventListener('resize', fitPreview);
}

/* =========================================================================
   OUTPUT — PDF + print
   ========================================================================= */

function fileName () {
  const g = state.guest.name.trim().replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-');
  const id = state.guest.folio.trim().replace(/[^\w\-]+/g, '');
  return ['Folio', g || 'Guest', id || fmtDate(state.stay.checkIn).replace(/\//g, '-')]
    .filter(Boolean).join('-') + '.pdf';
}

function busy (on, text) {
  $('busyText').textContent = text || 'Building PDF…';
  $('busy').hidden = !on;
}

async function doPdf () {
  const cfg   = SIZES[state.doc.pageSize] || SIZES['letter-landscape'];
  const page  = $('page');
  const stage = $('previewStage');

  if (!window.html2canvas || !window.jspdf) {
    alert('PDF libraries did not load. Use the Print button and choose “Save as PDF” instead.');
    return;
  }

  busy(true);
  const prevTransform = stage.style.transform;
  const prevHeight    = stage.style.height;

  try {
    /* capture at natural size — html2canvas does not handle CSS transforms well */
    stage.style.transform = 'none';
    stage.style.height    = 'auto';
    /* setTimeout, not rAF — rAF never fires in a backgrounded tab */
    await new Promise(r => setTimeout(r, 40));

    const scale  = 2.5;
    const canvas = await html2canvas(page, {
      scale, backgroundColor:'#ffffff', logging:false,
      windowWidth: cfg.w, width: cfg.w, height: page.offsetHeight
    });

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: cfg.ori, unit:'in', format: cfg.fmt });

    const pxPerPage = Math.round(cfg.h * scale);
    const stopAt    = canvas.height - PAGE_SLACK * scale;
    let y = 0, first = true;

    while (y === 0 || y < stopAt) {
      const sliceH = Math.min(pxPerPage, canvas.height - y);

      /* pad the final slice with white so every PDF page is a full page */
      const c = document.createElement('canvas');
      c.width = canvas.width; c.height = pxPerPage;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(canvas, 0, y, canvas.width, sliceH, 0, 0, canvas.width, sliceH);

      if (!first) pdf.addPage(cfg.fmt, cfg.ori);
      pdf.addImage(c.toDataURL('image/jpeg', 0.96), 'JPEG', 0, 0, cfg.wIn, cfg.hIn);

      first = false;
      y += pxPerPage;
    }

    pdf.save(fileName());
  } catch (err) {
    console.error(err);
    alert('Could not build the PDF. Use the Print button and choose “Save as PDF” instead.');
  } finally {
    stage.style.transform = prevTransform;
    stage.style.height    = prevHeight;
    fitPreview();
    busy(false);
  }
}

function doPrint () {
  const cfg = SIZES[state.doc.pageSize] || SIZES['letter-landscape'];
  let el = $('printStyle');
  if (!el) { el = document.createElement('style'); el.id = 'printStyle'; document.head.appendChild(el); }
  el.textContent = `@media print{ @page{ size:${cfg.fmt} ${cfg.ori}; margin:0; } }`;
  window.print();
}

/* =========================================================================
   BOOT
   ========================================================================= */

function init () {
  /* shared datalist for the ROOM column */
  const dl = document.createElement('datalist');
  dl.id = 'roomList';
  dl.innerHTML = ['N/A'].concat(ROOM_TYPES).map(v => `<option value="${esc(v)}">`).join('');
  document.body.appendChild(dl);

  $('feePreset').innerHTML =
    FEE_PRESETS.map((p, i) => `<option value="${i}">${esc(p.label)}</option>`).join('');
  $('chargePreset').innerHTML =
    ['(blank line)'].concat(CHARGE_PRESETS).map(v => `<option>${esc(v)}</option>`).join('');

  fillForm();
  wireForm();
  wireLineList();
  wireFeeList();
  applyPageSize();
  renderFees();
  renderLines();
  renderFolio();
}

document.addEventListener('DOMContentLoaded', init);
})();
