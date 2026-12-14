<div align="center">

# Card Engine

**Design one ID card. Get hundreds, ready to print.**

Upload a spreadsheet and a folder of photos, place a few boxes on your card,
and Card Engine makes a print-ready card for every row: one JPEG each, plus a PDF of printable sheets.

[**Try it live → cardengine.site**](https://www.cardengine.site)
&nbsp;&nbsp;|&nbsp;&nbsp;
[**Read the engineering design document**](docs/ENGINEERING.md)

![React](https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-1F1F1F?style=flat-square&logo=vite&logoColor=FFD62E)
![Konva](https://img.shields.io/badge/Konva_canvas-0D83CD?style=flat-square)
![Tailwind](https://img.shields.io/badge/Tailwind_4-0F172A?style=flat-square&logo=tailwindcss&logoColor=38BDF8)
![Node](https://img.shields.io/badge/Node_+_Express_5-1E1E1E?style=flat-square&logo=nodedotjs&logoColor=5FA04E)
![MongoDB](https://img.shields.io/badge/MongoDB-0B1E13?style=flat-square&logo=mongodb&logoColor=47A248)

</div>

---

## The problem it solves

Every school, college and company makes ID cards. Usually it goes like this: someone has an Excel sheet
of 800 people and a folder of photos named after their roll numbers, and spends two days in Photoshop
or Word copying names and dragging pictures into boxes, one card at a time.

Card Engine turns that into a few minutes of work:

```
students.xlsx  +  photos/  +  card design   ──▶   0001-CE23001-front.jpg
                                                  0002-CE22002-front.jpg
                                                  ...
                                                  print-sheets.pdf  (cut lines included)
```

> **No sign-up mood?** Every account comes with a ready-made sample project: the
> *Card Engine Academy of Heroes*, with 24 students, photos and a finished design. Open it and press **Generate**.

---

## At a glance

| | |
|---|---|
| **Design** | Drag, resize and rotate text, photo and barcode boxes on a live canvas. Keyboard nudges, copy and paste between sides. |
| **Fill** | Link any box to a spreadsheet column. Mix fixed text and data: `Valid till {Valid Till}`. Photos match by file name. |
| **Style** | 10 bundled fonts plus system fonts. Text outline, shadow, glow and reflection. Photo borders and rounded corners, per corner. |
| **Codes** | QR, Code 128, Code 39, Data Matrix, PDF417, EAN-13 and UPC-A, drawn as sharp vectors from any column. |
| **Two-sided** | Front and back templates, each side with its own boxes, both filled from the same row. |
| **Print** | Choose paper, orientation, margins, column and row gaps and cards per page. Backs go beside each card or on the next page for duplex printers. |
| **Output** | One JPEG per card side at true physical size (DPI written into the file), plus a PDF of print sheets, in one ZIP. |
| **Private** | Spreadsheets, photos and templates never leave your device. Only the layout is saved to your account. |
| **Anywhere** | Works on laptops and phones. Google sign-in or email and password. |
| **Your account** | Change your name or password, log out of every device, or delete the account and all its projects yourself. |

---

## How a card gets made

```mermaid
flowchart LR
    A[Spreadsheet<br/>.xlsx / .csv] --> D
    B[Photos<br/>ZIP or folder] --> D
    C[Template image<br/>front / back] --> D
    D[(Browser storage<br/>IndexedDB)] --> E[Editor<br/>Konva canvas]
    E -- layout only --> S[(API + MongoDB)]
    E --> G{Generate}
    G --> W1[Worker 1]
    G --> W2[Worker 2]
    G --> W3[Worker n]
    W1 & W2 & W3 --> Z[Streaming ZIP<br/>JPEGs + PDF]
    Z --> F[Saved straight<br/>to your disk]
```

1. **Import.** Files are read in the browser and kept in IndexedDB on that device, so a 2 GB photo folder never gets uploaded anywhere.
2. **Design.** The editor and the generator share one renderer (`cardRenderer.js`), so what you see on the canvas is exactly what gets printed: same fonts, same effects, same barcode.
3. **Generate.** A pool of Web Workers, sized to the device's cores and memory, renders cards in parallel on `OffscreenCanvas`.
4. **Stream.** Finished cards are written straight into a ZIP (and a hand-written PDF) that streams to disk through the File System Access API, so memory stays flat whether you make 20 cards or 2,000.

---

## Barcodes and QR codes, in plain words

| Type | Holds | Good for |
|---|---|---|
| **QR code** | Any text or link, up to a few thousand characters | Profile links, contact cards (vCard), verification URLs. Every phone camera reads it. |
| **Code 128** | Letters, digits, symbols | Roll numbers, employee IDs, library and attendance scanners. |
| **Code 39** | Capitals, digits, `- . $ / + %` | Older handheld scanners. |
| **Data Matrix** | Text in a tiny square | Small badges and labels. |
| **PDF417** | Long text in a wide stack | Government and transit-style IDs. |
| **EAN-13 / UPC-A** | 12 or 13 digits | Retail-style numbers. |

Codes can be filled from one column (`Student ID`) or a pattern (`https://school.edu/verify/{Student ID}`).
QR codes have ready-made content for a website link, a block of details or a full contact card, and a choice of
damage tolerance (7% to 30%). Values that can't be encoded are flagged in the editor and counted after generating.

---

## What lives where

| Data | Stored | Why |
|---|---|---|
| Spreadsheet, photos, templates | Your browser (IndexedDB), on that device only | Student photos and personal details are sensitive. They don't need a server. |
| Card layout, bindings, print settings | MongoDB, linked to your account | So your design follows you to another device. |
| Account | MongoDB (bcrypt-hashed password or Google ID) | Sign-in. |
| Generated cards | Wherever you save the ZIP | The server never sees them. |

Opening a project on a new device brings the design back and asks you to add the files again on that device.

---

## Built with

**Frontend:** React 19, Vite, React Router, Tailwind CSS 4, Konva / react-konva, Framer Motion,
bwip-js (barcodes), fflate (streaming ZIP), read-excel-file, Fontsource fonts, sonner.

**Backend:** Node.js 20+, Express 5, MongoDB with Mongoose, Zod validation, short-lived JWT access tokens, refresh tokens in HTTP-only
cookies that are replaced on every use, email confirmation and password reset through Resend, Google Identity sign-in, Helmet, CORS, express-rate-limit (per account and per real visitor IP).

**Hosting:** Vercel (frontend), Render (API), MongoDB Atlas (database).

---

## Decisions worth explaining

> The [engineering design document](docs/ENGINEERING.md) covers these in depth: architecture diagrams, trade-offs,
> security, benchmarks and what broke along the way.

**Rendering in the browser, not on the server.** The first version rendered cards with worker threads on the server.
It meant uploading every photo, paying for CPU, and waiting on the server. Moving rendering into the browser made it faster
(the user's own cores do the work), free to run, and private by default.

**One renderer for editor and output.** Text layout, effects, photo fitting and barcodes all live in one module used by the
Konva canvas, the Web Workers and a main-thread fallback. If it looks right in the editor, it prints right.

**A small PDF writer instead of a PDF library.** Print sheets only need JPEG images placed at exact millimetre
positions, plus cut lines. A focused streaming writer keeps the bundle small and never holds the whole PDF in memory.

**Real sizes.** Cards are rendered at `size in mm ÷ 25.4 × DPI` pixels, and the DPI is written into every JPEG, so an
85.6 × 54 mm card opens and prints at 85.6 × 54 mm.

---

## Run it locally

You need Node.js 20+ and a MongoDB database (local or a free Atlas cluster).

```bash
git clone https://github.com/Harsh-Goenka/Id-Card-Platform.git
cd Id-Card-Platform

# API
cd backend
npm install
npm run dev          # http://localhost:5000

# Website (new terminal)
cd frontend
npm install
npm run dev          # http://localhost:5173
```

**`backend/.env`**

| Variable | What it is |
|---|---|
| `PORT` | API port, e.g. `5000` |
| `MONGO_URI` | MongoDB connection string |
| `JWT_ACCESS_SECRET` | Long random string for access tokens |
| `JWT_REFRESH_SECRET` | A different long random string for refresh tokens |
| `CLIENT_URL` | Website address allowed by CORS, e.g. `http://localhost:5173` |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID (for "Sign in with Google") |
| `RESEND_API_KEY` | [Resend](https://resend.com) key that sends the confirm, reset and password-changed emails. Required in production. Without it in development, the link is printed in the terminal |
| `EMAIL_FROM` | Sender on a domain verified in Resend, e.g. `Card Engine <hello@yourdomain.com>`. Required in production |
| `TRUST_PROXY` | Optional. Number of proxies in front of the API (default `3`, for Render behind Cloudflare) |

**`frontend/.env.development`**

| Variable | What it is |
|---|---|
| `VITE_API_URL` | API address, e.g. `http://localhost:5000` |
| `VITE_GOOGLE_CLIENT_ID` | Same Google OAuth client ID |

To run the account and session tests: `cd backend && npm test`.

To rebuild the sample project's spreadsheet, photos and background: `cd backend && node scripts/generate-demo-assets.js`.

---

## API

All project routes need a signed-in user.

| Method | Route | Does |
|---|---|---|
| `POST` | `/api/auth/register` | Create an account and send the confirmation email. `409` if the email already has one |
| `POST` | `/api/auth/verify-email` | Confirm an address with the emailed token |
| `POST` | `/api/auth/resend-verification` | Send a new confirmation link |
| `POST` | `/api/auth/link-status` | Tell the waiting page that an emailed link was used, on any device |
| `POST` | `/api/auth/forgot-password` | Send a password reset link |
| `POST` | `/api/auth/reset-password` | Set a new password and sign out everywhere |
| `POST` | `/api/auth/login` | Sign in with email and password |
| `POST` | `/api/auth/google` | Sign in with Google |
| `POST` | `/api/auth/refresh` | Get a new access token and replace the refresh token |
| `POST` | `/api/auth/logout` | Sign out |
| `POST` | `/api/auth/logout-all` | Sign out on every device |
| `POST` | `/api/auth/change-password` | Change the password (needs the current one) and sign out other devices |
| `GET` `PATCH` `DELETE` | `/api/auth/me` | Read the account, change its name, or delete it with all its projects |
| `GET` `POST` | `/api/projects` | List or create projects |
| `POST` | `/api/projects/sample` | Open (or create) the sample project |
| `GET` `DELETE` | `/api/projects/:id` | Read or delete a project |
| `PUT` | `/api/projects/:id/layout` | Save the card layout |
| `PATCH` | `/api/projects/:id/assets` | Save file names, headers and counts (not the files) |
| `PATCH` | `/api/projects/:id/settings` | Front-only / front-and-back, print settings |
| `GET` | `/api/health` | Health check |

---

## Finding your way around

```text
backend/
  scripts/generate-demo-assets.js   sample spreadsheet, avatars and background
  src/
    app.js, server.js               Express setup, security, routes
    middleware/                     auth, rate limits, errors, request IDs
    modules/
      auth/                         accounts, sessions, JWT, Google sign-in
      projects/                     projects, layouts, settings (model, validation, service)
      demo/                         the sample project's design

frontend/
  public/demo/                      sample files served to every account
  src/
    pages/                          landing, sign-in, dashboard, account, editor
    components/editor/              canvas, side panels, print and progress dialogs
    context/                        editor state and on-device files
    lib/
      render/                       the shared card renderer and fonts
      generator/                    worker pool, card worker, ZIP and PDF writers
      storage/                      IndexedDB file store
      assets/                       spreadsheet, photo and template import
```

---

## What's next

- [ ] Undo and redo in the editor
- [ ] Shapes and lines as card elements
- [ ] Saved templates to start new projects from
- [ ] Shared projects for teams

---

<div align="center">

Made by **[Harsh Goenka](https://github.com/Harsh-Goenka)**

If Card Engine saved you an afternoon of copy and paste, a ⭐ on the repo means a lot.

</div>
