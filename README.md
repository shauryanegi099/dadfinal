# Presque Isle Hotel — Guest Folio Generator

A single-page tool for the front desk. Fill in the boxes from top to bottom, press
**Download PDF**, done. The PDF matches the hotel's standard folio exactly.

## Opening it

Double-click **`index.html`**. That's it — no install, no internet connection, no
server. Everything (including the PDF engine) runs locally from this folder.

Works in Chrome, Edge, Safari and Firefox.

## Using it

One column, six numbered steps, top to bottom:

| Step | What it does |
|---|---|
| **1 · Guest details** | Name, reservation number, email, phone |
| **2 · The stay** | Check-in, check-out, nights, who they booked through, cancellation fee |
| **3 · Room charge** | Room type + nights + price → one priced line per night |
| **4 · Taxes & fees** | Any number of named taxes — State Tax, CC Processing Fee, … |
| **5 · Payment taken** | Card type, last 4, amount → adds a credit line |
| **6 · What's on the bill** | Every line, fully editable and reorderable |

**Extra settings** at the bottom is collapsed and safe to ignore — paper size, the
date printed on top, and the "Clear everything" button live there.

There's no preview cluttering the screen. If you want to check the folio before
printing, press **Look at it first** in the bar at the bottom; **Esc** or **Close**
takes you back to the form.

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

- **Download PDF** — the big green button, always visible at the bottom. Saves to your
  Downloads folder as `Folio-<Guest>-<ReservationNo>.pdf`. Paper size comes from *Extra
  settings* (Letter Landscape is the normal one). Long folios split across pages
  automatically.
- **Print** — inside the preview, if you'd rather print on paper.

### Saving

The folio you're working on is kept in the browser automatically, so closing the tab
by accident loses nothing. To start fresh, open **Extra settings** and press
*Clear everything and start a new folio*.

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
