# Library app: frontend

The screens of our library app (React + Vite). The **browsing** screens
(catalog, book detail, dashboard, admin) are in `src/pages/browse/`, and
the **circulation desk** screens (members, checkout, return, overdue,
fines, reservations) are in `src/pages/desk/`.

Everything the app shows comes from the backend
([language-of-computation-week6-assignment-backend](https://github.com/ACRuby/language-of-computation-week6-assignment-backend)),
which runs at `http://localhost:8000`. The frontend never calculates due
dates, fines or who may borrow: it shows what the backend decides.

## Running the app with Docker (recommended)

The whole app runs as **one Docker project, `library-app`**, with three
parts: the database (`db`) and backend (`api`) from the backend repository,
and these screens (`web`). You only need **Docker Desktop** and **Git**; no
Node.js.

1. Put both repositories side by side in the same folder (the backend's
   setup is included from there, unchanged):

   ```
   week6-assignment/
     frontend/                                          <- this repository
     language-of-computation-week6-assignment-backend/
   ```

2. Open Docker Desktop and wait until it says "Engine running".
3. In **this** folder, start everything:

   ```
   docker compose up -d --build
   ```

   The first time takes a few minutes: it builds both parts and loads the
   sample data.
4. Open **http://localhost:5173** (the backend is at http://localhost:8000).

Everyday commands, all run in this folder:

| To... | Run |
|---|---|
| Stop everything | `docker compose down` |
| Start again | `docker compose up -d` |
| After `git pull` in either repository | `docker compose up -d --build` |
| Put the sample data back as it started | `docker compose exec api python -m app.seed --reset` |

In Docker Desktop, the **Containers** tab shows `library-app` with its three
parts. All three start again by themselves when Docker Desktop restarts
(`backend.override.yaml` adds this to the backend's parts). If Docker Desktop
still says "the compose app is no longer running", run `docker compose up -d`
in this folder. If you used to start the backend on its own, run `docker compose down`
once in the backend folder first, so the two don't both use port 8000.

## Running it for development (with Node.js)

While changing the code, use Vite's live-reloading server instead: stop the
Docker version first (`docker compose down`, since both use port 5173),
then run `npm install` once and `npm run dev`, and open
`http://localhost:5173`.

## Lending rules

These are the backend's rules, copied from "The lending rules" in its
README. The backend enforces them on every checkout; the screens only
show them.

| Rule | Value |
|---|---|
| Loan period | 21 days; up to 2 renewals of 21 days each |
| Fee balance under $20 (unpaid fines + unpaid book purchases) | As many books as they like |
| Fee balance $20 to $25 | One book at a time: return it before borrowing another |
| Fee balance over $25 | No checkout until paid down to $25 or less (exactly $25.00 is allowed) |
| A book 90 or more days overdue | No checkout until it is returned and its fines are paid, or it is bought at its replacement cost |
| Overdue fine | $0.25 a day, at most $10, **updated daily**: it grows each day the book is out and counts in the balance straight away |
| Buying a book | Wipes that book's unpaid fines |
| Supervisor override | Only supervisors (staff with `is_supervisor`) may change or waive a fee, and a written reason is required; every override is recorded |
| Membership | Free (a public library): no membership fees |

## Limitations

What this app does **not** do, or has not been tested for. These would
need to be addressed before using it in a real library (a production
environment). Based on the backend's
[LIMITATIONS.md](https://github.com/ACRuby/language-of-computation-week6-assignment-backend/blob/main/LIMITATIONS.md).

1. **Barcode scanning has not been tested with a real scanner.** We assume
   a barcode scanner would work: most USB scanners act like a keyboard,
   "typing" the barcode and pressing Enter, and our barcode boxes (checkout,
   return, charge a fine) are built for that. But we have no physical
   barcode scanner to test with, so it must be tested with the library's
   actual scanner before going live: that it types the whole barcode, sends
   Enter, that the box has the cursor when staff scan, and that the printed
   `LIB` + number labels scan correctly.
2. **No real-time book prices.** Real prices from Amazon would need
   Amazon's Product Advertising API, which requires an approved Amazon
   Associates account (a certification we don't have), so we can't pull
   real-time pricing. Each book has one made-up sample price, stored as the
   copy's replacement cost; it is the price when a member buys a 90+ day
   overdue book and the charge for a lost book. A supervisor can change a
   purchase price, with a reason.
3. **No logins or staff permissions.** Anyone who can open the app can do
   anything. Fee overrides check that the chosen staff member is a
   supervisor, but nobody signs in, so anyone could choose a supervisor's
   name. A real library needs staff accounts with passwords.
4. **Payments are recorded, not taken.** Paying a fine or buying a book
   only records that money was paid; staff take the money separately.
5. **Nobody is notified.** When a reserved book is ready, no email or text
   message is sent.
6. **It runs on one computer, with practice data.** The backend runs on
   each person's laptop (`localhost`) with made-up members, staff, loans,
   fines and prices. Sample dates move to the day the data is loaded, so
   the data drifts (more loans become overdue, fines grow) until it is
   reset.
7. **Fines and fees are simplified.** No refunds, and no way to undo a
   purchase, payment or override. "Today" is the date in one time zone
   (America/Denver) for everyone.
8. **Not tested:** many people using one shared backend at the same time,
   screen readers and other accessibility tools, and phones and tablets.

## Future enhancements

Ideas we have decided **not** to build now, kept here for later.

| Enhancement | Why it would help | Decided |
|---|---|---|
| **Staff sign-in** (each staff member logs in with their own account and password) | Fee overrides are limited to supervisors, but without sign-in anyone can choose a supervisor's name in the form (see Limitations, item 3). With sign-in, the app would know who is really at the desk, record them automatically on checkouts, returns and overrides, and only show supervisor actions to supervisors. Needs work on both the backend (accounts, passwords, sessions) and the frontend (a sign-in screen). | December 5, 2026: not at this time |

## Vite template notes

This project started from the React + Vite template, with some Oxlint
rules. The React Compiler is not enabled; to add it, see
[this documentation](https://react.dev/learn/react-compiler/installation).
