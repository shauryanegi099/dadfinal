# Presque Isle Hotel — Guest Folio Generator

A single-page tool for the front desk: fill in the guest's details, watch the folio
build itself on the right, then hand over a PDF that matches the hotel's standard
folio exactly.

## Opening it

Double-click **`index.html`**. That's it — no install, no internet connection, no
server. Everything (including the PDF engine) runs locally from this folder.

Works in Chrome, Edge, Safari and Firefox.

## Using it

| Panel | What it does |
|---|---|
| **Guest** | Name, folio / reservation number, email, phone |
| **Stay & reservation** | Check-in, check-out, nights, source, IDs, cancellation fee |
| **Add room charge** | Room type + nights + rate → one priced line per night |
| **Add payment** | Card type, last 4, status, gateway note → adds a credit line |
| **Taxes & fees** | Any number of named taxes/fees — State Tax, CC Processing Fee, … |
| **Charges & payments** | Every line, fully editable, reorderable, with presets |
| **Document header** | Printed timestamp, header titles, balance-due row |

**Every field is optional.** Anything left blank simply doesn't print, and a section
with nothing in it is dropped from the folio entirely.

### Room types

- DOUBLE STANDARD
- STANDARD KING
- STANDARD KING SUIT

Available in the *Add room charge* picker, and as suggestions on each line's ROOM box.

### Taxes & fees

Add as many as you need — **State Tax**, **Lodging Tax**, **City / Occupancy Tax**,
**CC Processing Fee**, **Resort Fee**, **Cleaning Fee**, or a custom one. Each row has
its own name, a **%** or **flat $** mode, and an on/off tick. Every enabled row prints
as its own line on the folio, exactly like a Cloudbeds folio does.

A **%** row is charged on the sum of every **debit** (charge) line — never on another
tax. So if the total reads **$0.00**, it's because there are no charges yet: add a room
charge first and it fills in. The running readout under the list always shows
`Charges → Taxes & fees → Total` so you can see the calculation live.

Two ways to lay them out:

- **Summary lines** (default) — one line per tax at the bottom, charged on the whole stay.
- **Per night** — tick *Repeat taxes & fees under each night* in **Add room charge**, and
  each night gets its own Room rate + State Tax + CC Processing Fee lines. Ticking this
  turns the summary lines off automatically so nothing is counted twice.

### Output

- **Download PDF** — saves straight to your Downloads folder as
  `Folio-<Guest>-<ReservationNo>.pdf`. Paper size follows the selector in the toolbar
  (Letter/A4, landscape/portrait — Letter Landscape matches the standard folio).
  Long folios split across pages automatically.
- **Print** — opens the normal print dialog if you'd rather print or use the system
  "Save as PDF".

### Saving

The folio you're working on is kept in the browser automatically, so closing the tab
by accident loses nothing. **New folio** clears it and starts a blank one.

## What's fixed vs. what changes

Fixed on every folio — the hotel block, exactly as on the reference document:

```
Presque Isle Hotel
116 Main St
Presque Isle Maine 04769
1-207-764-6504
welcome@presqueislehotel.com
```

Everything else is per-guest.

## Files

```
index.html    the app
styles.css    app styling + the folio document layout
app.js        state, folio rendering, PDF generation
vendor/       html2canvas + jsPDF (bundled, so it works offline)
```

To change the hotel details, edit the `HOTEL` constant at the top of `app.js`.
The room types live in `ROOM_TYPES` on the line below.
