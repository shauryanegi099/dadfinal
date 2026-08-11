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
    tax  : { enabled:false, label:'Tax', rate:'' },
    lines: []
  };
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

function save () {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  flashSaved();
}
function load () {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw), b = emptyState();
    return {
      doc  : Object.assign(b.doc,   p.doc   || {}),
      guest: Object.assign(b.guest, p.guest || {}),
      stay : Object.assign(b.stay,  p.stay  || {}),
      tax  : Object.assign(b.tax,   p.tax   || {}),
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

function taxAmount () {
  const rate = Math.min(100, Math.max(0, num(state.tax.rate) || 0));
  const base = state.lines.reduce((s, l) => s + (num(l.debit) || 0), 0);
  return { rate, base, amount: base * rate / 100 };
}

/* User lines plus the auto-generated tax line, in print order. */
function effectiveLines () {
  const lines = state.lines.slice();
  const t = taxAmount();
  if (state.tax.enabled && t.rate > 0 && state.lines.length) {
    lines.push({
      resId : state.guest.folio,
      dt    : state.stay.checkOut || state.stay.checkIn,
      name  : state.guest.name,
      room  : '',
      type  : `${state.tax.label || 'Tax'} (${t.rate}%)`,
      qty   : '',
      debit : t.amount.toFixed(2),
      credit: '',
      _tax  : true
    });
  }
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
           <col style="width:10%"><col style="width:12.5%"><col style="width:11%"><col style="width:13%">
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

  const avail = scroll.clientWidth - 44;
  const scale = Math.min(1, avail / cfg.w);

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
    renderFolio();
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

    renderLines(); renderFolio(); save();
  });
}

function addLine (line) {
  state.lines.push(Object.assign(blankLine(), line));
  renderLines(); renderFolio(); save();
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

  t_label:['tax','label'], t_rate:['tax','rate'],

  d_printed:['doc','printedAt'], d_dashtitle:['doc','dashTitle'], d_doctitle:['doc','docTitle']
};
const CHECKS = { t_enabled:['tax','enabled'], d_showheader:['doc','showHeader'], d_showbalance:['doc','showBalance'] };

function fillForm () {
  for (const id in FIELDS) { const [sec, k] = FIELDS[id]; $(id).value = state[sec][k] ?? ''; }
  for (const id in CHECKS) { const [sec, k] = CHECKS[id]; $(id).checked = !!state[sec][k]; }
  $('t_range').value  = Math.min(100, Math.max(0, num(state.tax.rate) || 0));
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
      if (id === 't_rate') {
        const r = Math.min(100, Math.max(0, num(e.target.value) || 0));
        if (num(e.target.value) != null && num(e.target.value) !== r) {
          state.tax.rate = String(r); e.target.value = r;      /* clamp to 0–100 */
        }
        $('t_range').value = r;
      }
      renderFolio(); save();
    });
  }

  for (const id in CHECKS) {
    const [sec, k] = CHECKS[id];
    $(id).addEventListener('change', e => { state[sec][k] = e.target.checked; renderFolio(); save(); });
  }

  $('t_range').addEventListener('input', e => {
    state.tax.rate = e.target.value;
    $('t_rate').value = e.target.value;
    renderFolio(); save();
  });

  $('pageSize').addEventListener('change', e => {
    state.doc.pageSize = e.target.value;
    applyPageSize(); renderFolio(); save();
  });

  /* ---- quick add: room charge ---- */
  $('btnAddRoom').addEventListener('click', () => {
    const type   = $('q_roomtype').value;
    const nights = num($('q_nights').value);
    const rate   = num($('q_rate').value);
    const n      = nights == null ? (num(state.stay.nights) || 1) : nights;
    const total  = rate == null ? null : rate * n;

    addLine({
      resId : state.guest.folio,
      dt    : $('q_date').value || state.stay.checkIn,
      name  : state.guest.name,
      room  : $('q_roomno').value,
      type  : `Room Charge - ${type}` + (rate != null ? ` - ${n} night(s) @ $${fixed2(rate)}` : ''),
      qty   : String(n),
      debit : total == null ? '' : total.toFixed(2),
      credit: ''
    });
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

  $('btnAddLine').addEventListener('click', () => addLine({
    resId: state.guest.folio, name: state.guest.name
  }));

  $('btnReset').addEventListener('click', () => {
    if (!confirm('Start a new blank folio? The current one will be cleared.')) return;
    const size = state.doc.pageSize;
    state = emptyState();
    state.doc.pageSize = size;
    fillForm(); applyPageSize(); renderLines(); renderFolio(); save();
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

  fillForm();
  wireForm();
  wireLineList();
  applyPageSize();
  renderLines();
  renderFolio();
}

document.addEventListener('DOMContentLoaded', init);
})();
