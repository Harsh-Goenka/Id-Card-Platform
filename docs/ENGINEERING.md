<img src="images/cover.jpg" alt="Card Engine engineering design document, shown beside four generated student ID cards">

# Card Engine: engineering design document

This is the document I would want to find if I joined this project tomorrow: what it has to do, how it is built,
why it is built that way, and what is still missing. It takes about eight minutes to read.

| | |
|---|---|
| **Live product** | [www.cardengine.site](https://www.cardengine.site), free to try with a ready-made sample project |
| **Author** | [Harsh Goenka](https://github.com/Harsh-Goenka) |
| **Status** | In production, second architecture |
| **Last updated** | 14 December 2026 |

**Short on time?** Read [the problem](#1-the-problem), [the decision that shaped it](#4-the-decision-that-shaped-it)
and [what broke](#10-what-broke-and-what-it-taught-me).

**Contents:**
[Problem](#1-the-problem) ·
[Requirements](#2-requirements) ·
[Architecture](#3-architecture) ·
[Key decision](#4-the-decision-that-shaped-it) ·
[Generation](#5-generating-thousands-of-cards) ·
[Trade-offs](#6-choices-and-what-they-cost) ·
[Data](#7-data-model) ·
[Security](#8-security) ·
[Delivery](#9-from-git-push-to-live) ·
[Lessons](#10-what-broke-and-what-it-taught-me) ·
[Next](#11-limits-and-what-comes-next)

---

## 1. The problem

A school needs 800 ID cards by Monday. It has an Excel sheet, a folder of photos named after roll numbers, and one
person with a design tool who will now copy a name, paste a name, drag a photo, export, and repeat that 800 times.

It is slow, and it goes wrong quietly. Nobody notices that row 412 has the wrong photo until the card is laminated.

Card Engine turns the job around: **design one card, link its boxes to spreadsheet columns, and get every card at once**,
as print-ready images and as sheets with cut lines.

<img src="images/editor.jpg" alt="The Card Engine editor with the sample project open: tools and files on the left, the card in the middle, its properties on the right">

<p align="center"><em>The editor, with the sample project open. The card shows real data from row 1 of the spreadsheet.</em></p>

## 2. Requirements

### What it must do

| # | Requirement | How it is met |
|---|---|---|
| F1 | Read the files people already have | `.xlsx` with one or many sheets, `.csv`, photos as a ZIP or loose images |
| F2 | Design a card without training | Drag, resize and rotate boxes. Auto layout can place a first draft |
| F3 | Fill any box from the spreadsheet | Link a box to a column, or mix text and data: `Valid till {Valid Till}` |
| F4 | Match photos to people automatically | By file name: `CE23007.jpg` belongs to the row with `CE23007` |
| F5 | Add scannable codes | QR, Code 128, Code 39, Data Matrix, PDF417, EAN-13, UPC-A |
| F6 | Print without measuring | Paper size, margins, gaps, cut lines, and backs aligned for duplex printers |
| F7 | Report problems instead of hiding them | Cards with no photo or an invalid barcode are counted and shown at the end |

### How well it must do it

| # | Quality | What it means here | Where it stands |
|---|---|---|---|
| Q1 | Privacy | Photos and rows never reach a server | Met by design: there is no upload endpoint |
| Q2 | Speed | A batch of 1,000 finishes while you wait | [4.4 s measured on a laptop](#how-fast-is-it) |
| Q3 | Accuracy | Print matches the screen, at true physical size | One renderer for both, and the DPI is written into each file |
| Q4 | Cost | Generating cards costs nothing to run | The user's device does the work |
| Q5 | Resilience | A sleeping server or bad network never signs anyone out | Only a real `401` ends a session |

### What it deliberately does not do

It is not a general design tool like Canva, it does not drive card printers directly, and it has no team workspaces.
Saying no to these kept the product small enough to finish.

## 3. Architecture

Most of Card Engine runs on the user's own machine. The cloud holds only what has to follow a person between devices:
their account and their card layout.

<img src="images/architecture.svg" alt="Architecture diagram: files, rendering and output stay on the user's device; only sign-in and the card layout travel to the API and MongoDB">

| Part | Built with | Responsible for |
|---|---|---|
| **Website** | React 19, Vite, Tailwind CSS 4 | Pages, sign-in, dashboard, account |
| **Editor** | Konva and react-konva | Selecting, dragging and resizing boxes on a canvas |
| **Renderer** | Canvas 2D, bwip-js | Drawing one card. Used by the preview *and* the workers |
| **Generator** | Web Workers, OffscreenCanvas, fflate | Parallel drawing, streaming ZIP and PDF |
| **Local store** | IndexedDB | Spreadsheet rows, photos and templates, on this device |
| **API** | Node, Express 5, Zod, Mongoose | Accounts, projects, layouts |

**One renderer is the rule I protect most.** The preview and the exported card come from the same file,
[`cardRenderer.js`](../frontend/src/lib/render/cardRenderer.js). With two implementations they would slowly drift
apart, and "it looked right on screen" is the worst bug a print product can have.

## 4. The decision that shaped it

The first version did the obvious thing: upload everything, render on the server, download a ZIP. It worked. It was
also the wrong design, for three reasons:

- **Privacy.** Students' photos had to sit on a server, only to be deleted later.
- **Cost.** Rendering needs CPU, and a small server had to cap itself at two threads per job.
- **Waiting.** Every photo had to be uploaded first, often to a weaker computer than the one it came from.

<img src="images/before-after.svg" alt="Version 1 uploads files to a small server and downloads a ZIP. Version 2 reads from IndexedDB, draws in Web Workers and streams to disk">

Version 2 moved rendering into the browser. The upload routes, storage service, PDF builder and server workers were all
deleted: about 3,300 lines of backend code. The biggest improvement to this backend was removing most of it.

**What it cost:** files do not follow you to another device, so there you add them again. I chose that over
holding other people's photos.

## 5. Generating thousands of cards

Drawing one card is easy. Drawing thousands without freezing the page or filling the memory is the interesting part.

<img src="images/pipeline.svg" alt="Rows go to a scheduler and then to workers. Cards that finish early wait in a reorder buffer, then are written in order to a ZIP and PDF. Backpressure limits how far ahead workers can run">

1. **Schedule.** Each row goes to the least busy worker, and no worker holds more than two.
2. **Draw.** A worker reads the photo straight from IndexedDB, draws the card on its own `OffscreenCanvas` and
   hands the JPEG back as a transfer, not a copy.
3. **Reorder.** Workers finish in any order, but card 7 must be written before card 8. Early cards wait in a buffer.
4. **Hold back.** If too many finished cards are waiting, no new rows are sent. This keeps memory flat.
5. **Stream.** Each card goes into the ZIP and the PDF at once. Chrome and Edge on desktop write directly to disk.

The PDF comes from a [337-line writer](../frontend/src/lib/generator/pdfWriter.js) made for this job. Print sheets only
need JPEGs at exact positions plus cut lines, so it embeds the JPEG bytes as they are, with no second compression.

### How fast is it?

<img src="images/benchmark.svg" alt="24 cards take 0.6 seconds, 1,000 take 4.4 seconds and 3,000 take 11.6 seconds. Throughput rises up to four workers and then stays flat">

<sub>Measured 14 December 2026 on a 6-core, 12-thread Ryzen 5 laptop with headless Chrome. Sample project design, one side,
638 × 1016 px at 300 DPI, with its 24 photos reused across rows. Real photos are larger and will be slower.</sub>

The right-hand chart is the useful one. More workers do not always mean more speed: beyond four there was no gain on
this machine. Something shared is now the limit, most likely photo reads and the single thread that writes the ZIP. The
pool still allows eight, and finding that bottleneck is the next performance task.

## 6. Choices, and what they cost

Every option below was reasonable. The last column is the price of the one I picked.

| Decision | Instead of | Why | The price |
|---|---|---|---|
| **Render in the browser** | Server workers and a queue | Private, free to run, no upload | Files stay on one device |
| **IndexedDB** | `localStorage`, or keeping files in memory | Holds large binary files, works inside workers | Awkward API, and the browser may clear it |
| **Own PDF writer** | jsPDF or pdf-lib | Streams, tiny, no recompression | I maintain the PDF format details |
| **Konva** | Fabric.js, or plain DOM elements | Good React bindings, easy custom drawing | Canvas is not accessible by default |
| **MongoDB** | PostgreSQL | A layout is one nested document, always read and saved whole | No joins, and the schema lives in the app |
| **JWT + refresh cookie** | Server sessions | Short-lived access, a stolen refresh token is noticed, and each device can be signed out | Two tokens to handle correctly |
| **React Context** | Redux | State belongs to one screen | Every change re-renders all consumers |

## 7. Data model

Two collections. A project embeds its layout, because the boxes are never needed without it.

<img src="images/data-model.svg" alt="A user owns many projects. Each project embeds up to 300 layout objects. Photos and spreadsheet rows are not stored">

What is *missing* here matters most. For a spreadsheet the server keeps the file name, the column names and the number of
rows, which is enough to show the design on another device. The rows themselves are never sent.

## 8. Security

The strongest protection is not holding the data. A leak of this database would contain accounts and card designs, but no
cardholder photos and no spreadsheet rows. The rest is defence in layers.

<img src="images/request-path.svg" alt="Ten checks every project request passes: request ID, Helmet, CORS, rate limit, size limit, sanitiser, login limit, JWT check, Zod schema and owner check">

| Threat | Defence |
|---|---|
| **Password guessing** | bcrypt at cost 12. Every 15 minutes, a network gets 10 failed tries per account and 100 in total |
| **Finding out who has an account** | Log-in and password reset answer the same whether or not the email exists, and a dummy hash check evens out log-in timing. Sign-up does say "this email already has an account", because hiding it confused real people; a limit of 60 sign-ups an hour per network slows down bulk checking |
| **Claiming someone else's email first** | A new account stays locked until the emailed link is used. If Google proves who owns the address first, the unproven password is removed |
| **Stolen or guessed email links** | Links are random, work once, and expire after 24 hours (confirm) or 1 hour (reset). Only their hashes are stored |
| **Stolen refresh token** | Each one works once. If a used one comes back, two people have it, so that session ends for both |
| **Someone at an unlocked computer** | Changing the password or deleting the account asks for the current password, with 10 wrong tries allowed per 15 minutes. Google-only accounts type their email to delete, and set a password through an emailed link. Every password change is reported by email |
| **Stolen database** | Passwords are hashed, and refresh tokens are stored only as SHA-256 hashes |
| **Cross-site scripting (XSS)** | React escapes output. A strict Content Security Policy allows scripts from this site and Google sign-in only |
| **Cross-site request forgery (CSRF)** | The refresh cookie is `HttpOnly`, `Secure`, `SameSite=Lax` and limited to `/api/auth` |
| **NoSQL injection** | Keys with `$` or `.` are stripped, query filters are sanitised, and Zod accepts only known fields |
| **Reading someone else's project** | Every query includes the owner. A wrong owner gets `404`, so project IDs cannot be probed |
| **Forged tokens** | The signing algorithm is pinned to HS256, with separate secrets for each token type |
| **Clickjacking** | Framing is refused by both the site and the API |
| **Flooding** | 1,000 requests per 15 minutes per account, or per IP when signed out, and a 300 KB body limit |
| **Leaky errors** | Production hides internal messages. A request ID links each failure to its log line |

The access token lasts 15 minutes. The refresh token lasts 7 days and is replaced on every use. Each device has its own
session, so signing out on a phone leaves the laptop signed in, and a password reset signs out everything at once.
Changing the password from the account page signs out every *other* device, and one button there signs out all of them.

Deleting an account is immediate and complete: its projects go first and the user last, so if it stops halfway the owner
can still log in and try again. The browser then removes the files it kept for those projects on that device.

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API
    participant D as MongoDB
    B->>A: Request with an expired access token
    A-->>B: 401
    B->>A: POST /auth/refresh (cookie sent automatically)
    A->>D: Is this the newest token of this session?
    D-->>A: Yes, swap it for the next one
    A-->>B: New access token and new refresh cookie
    B->>A: Same request again
    A-->>B: 200
    Note over B,A: A used token is refused and ends the session
```

## 9. From `git push` to live

<img src="images/deploy.svg" alt="A push to main makes Vercel build the website and Render build the API">

One push to `main` updates both halves. Vercel builds the site and serves hashed files that browsers may cache for a
year. Render builds the API from a [small Dockerfile](../backend/Dockerfile) that installs production packages only and
runs as a non-root user. The API checks its environment variables at start-up, so a missing secret stops the deploy
instead of failing later in front of a user.

## 10. What broke, and what it taught me

**The sign-in loop.** When a session ended, the refresh call itself returned `401`, and my code answered a `401` by
refreshing. It went round forever. The fix was to never refresh because of a refresh. Later I also made simultaneous
failures share one refresh. *Any automatic retry needs a rule for when to stop.*

**Pages that vanished on reload.** `/dashboard` worked when clicked and gave a 404 when reloaded, because the host looked
for a file with that name. The router lives in the browser, so the server must send `index.html` for every page.
*Test the reload, not only the click.*

**Everyone looked like one visitor.** Behind Cloudflare and Render, rate limits counted the wrong IP address. I deployed
a temporary check, found three proxies in front of the app, set the trust level to match, and removed the check. Signed-in
people are now counted by account, so a whole classroom on one connection does not share a limit. *Security settings have
to be checked where they run.*

**The save that said "Saved" too early.** Autosave sent the layout, then marked everything as saved. If you moved a box
while that request was still travelling, the new position was marked as saved too, but it was never sent. Now every edit
raises a counter, and a save only counts for the number it sent, so it keeps going until the server has the newest
version. *One true-or-false flag cannot describe two things happening at once.*

**Two tabs looked like a thief.** Replacing the refresh token on every use has a trap: open three tabs after lunch and all
three send the same token at once. A strict rule would see a stolen token and sign you out. So only one request can win
the swap, and for one minute the token that was just replaced still gets an access token, but never a new refresh token.
*Security rules have to survive normal use.*

**The tab that logged you out.** After a password reset, the older tab still saying "check your inbox" noticed the change
and cleared the saved log-in, which by then was the new one from the other tab. Now a tab asks the server whether the
session is still valid before clearing anything, and all tabs follow each other when you log in or out. *Tabs share
storage, so no tab may assume that what it finds there is its own.*

## 11. Limits, and what comes next

| Today | Next step |
|---|---|
| Only accounts and sessions have automated tests ([32 of them](../backend/test/auth.test.js)) | Tests for the PDF grid and barcodes, all run by CI on every push |
| If the reply to a token refresh is lost on a bad network, that device may have to log in again | Let the browser ask for the same answer twice |
| Rate limits are kept in one server's memory | A shared Redis store before adding a second server |
| The free API sleeps when idle, so the first request is slow | The site already wakes it early; a paid instance would fix it |
| No undo in the editor | History of layout states |
| Speed stops improving at four workers | Profile, then move ZIP writing to its own worker |

---

<p align="center">
  <a href="https://www.cardengine.site">Try it live</a> ·
  <a href="../README.md">Project README</a> ·
  <a href="https://github.com/Harsh-Goenka">Harsh Goenka on GitHub</a>
</p>
