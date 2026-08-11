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
| **Add room charge** | Pick a room type + nights + rate → adds a priced line |
| **Add payment** | Card type, last 4, status, gateway note → adds a credit line |
| **Tax** | Optional auto tax line, any rate from 0 to 100 % |
| **Charges & payments** | Every line, fully editable, reorderable |
| **Document header** | Printed timestamp, header titles, balance-due row |

**Every field is optional.** Anything left blank simply doesn't print, and a section
with nothing in it is dropped from the folio entirely.

### Room types

- DOUBLE STANDARD
- STANDARD KING
- STANDARD KING SUIT

Available in the *Add room charge* picker, and as suggestions on each line's ROOM box.

### Tax

Tick **Add a tax line automatically** and set a rate between **0 and 100 %** (the box
and the slider stay in sync; out-of-range numbers are clamped). The tax is calculated
on the sum of every **debit** line and appears as its own row just above the totals.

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
