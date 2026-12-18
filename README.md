# Travel Suite: serviced apartments, car rental and shuttle (proof of concept)

A clickable demo for a business with 58 serviced apartments in five buildings, one rental car and one shuttle.
It is plain HTML, CSS and JavaScript, with no build step and no backend. All data is saved in the browser (localStorage).

## Open it
- Open `index.html` and sign in. The password is filled in.
- Open `demo.html` to see the supervisor's screen and a cleaner's phone side by side. What the cleaner taps shows on the supervisor's screen at once.

| Demo account | Role | Sees |
| --- | --- | --- |
| mohammed | Manager | Everything |
| sarah | Supervisor | Cleaning, units, staff hours. No money or transport. |
| nomsa | Cleaner | Only her own rooms, in a simple phone view |

This is a simulation of signing in, not real security. The live system must check passwords on a server.

## Apartments, Car rental, Shuttle
One switch at the top changes between the three parts. Each has its own menu. Search and guest bills are shared, and a red number shows what waits in a part that is not open.

## Today (Apartments)
One page with three steps. It opens on the first step that is not finished.
1. **Import**: add the two NightsBridge files (in-house, and arrivals and departures). Importing again during the day keeps the work already done. Phone numbers, email addresses and payment notes are not kept.
2. **Allocate**: the rooms are shared between the cleaners who are working, and arrivals and departures between the supervisors. Tap rooms to give them to someone else or mark them as no service, then send the list to the phones.
3. **Clean**: rooms to check, and what each cleaner is doing. Rooms are checked item by item and approved or sent back.

**Cleaner's phone**: one question per screen: electricity units, anything broken, anything left behind. Do not disturb is one tap. Without signal the phone keeps working and sends everything later.

## Units, Staff and Finance
- **Units**: every unit with its guest, electricity, repairs and lost items. Units below 200 are listed for top-up. **Calendar** shows bookings by day for one or two weeks, coloured by where the booking came from.
- **Guest bill** (from a unit): apartment, car rental and shuttle on one bill, with one payment and a PDF.
- **Staff**: attendance, roster, hours and pay. The pay month runs from the 25th to the 24th.
- **Finance, daily**: what is still to pay, payments received and the cash box.
- **Finance, owners**: each owner with their units and the amount due. Once their statements are approved, one PDF per owner is sent by email (simulated in the demo).
- **Finance, reports**: six months of income and occupancy, where bookings come from, each building, and electricity.
- **Finance, month-end**: three steps. Fix: guests who have not paid, or whose payment method is not known. Add: extra costs. Approve: the owner statements, as PDF or Excel with working formulas.

NightsBridge reports only say that a direct booking is paid, not how. The card fee depends on this, so the app asks.

How an owner statement is calculated: nightly charges, less 15% Booking.com commission and 2.4% on card payments, gives net receipts. Then less the management fee (25% or 30%), running costs, extra costs and anything Airbnb already paid to the owner.

## Car rental and shuttle
- **Car rental**: bookings, agreements, handover and return (both with vehicle photos), payments and history.
- **Shuttle**: trips are typed in (from, to, distance and fare), because most trips are around Rosebank.
- A guest staying in an apartment can rent the car or take the shuttle, and it goes on their guest bill.

## Files
- `app.js`: shared parts, sign-in, menu, and transport
- `stay.js`: import, allocation, cleaning, units, electricity, lost and found, maintenance, staff
- `money.js`: daily report, month end, reading and writing Excel files
- `cleaner.js`: the cleaner's phone

## Notes for the demo
- Building and unit numbers are real. Guests, staff, owners, rates and all amounts are made up.
- If real reports are imported, guest names and bookings stay in that browser until **Reset demo data** is used (round initial at the top right).
- The live system needs a server, so phones and computers share the same data.
- Car photos are from Wikimedia Commons and show similar models. Keep the credits in `img/CREDITS.md` and in the app, because the photo licences require them.
