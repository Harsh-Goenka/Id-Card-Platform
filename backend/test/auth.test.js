import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it, mock } from "node:test";

Object.assign(process.env, {
  NODE_ENV: "test",
  PORT: "0",
  MONGO_URI: "mongodb://unused",
  JWT_ACCESS_SECRET: "test-access-secret",
  JWT_REFRESH_SECRET: "test-refresh-secret",
  CLIENT_URL: "http://localhost:5173,https://cards.example.com",
  GOOGLE_CLIENT_ID: "test-client",
  RESEND_API_KEY: "test-key",
  EMAIL_FROM: "Card Engine <hello@example.com>",
});

const { OAuth2Client } = await import("google-auth-library");
const { User } = await import("../src/modules/auth/auth.model.js");
const { Project } = await import("../src/modules/projects/project.model.js");
const { useMemoryCollection, uniqueEmail } = await import("./memoryUsers.js");
const { default: app } = await import("../src/app.js");

const users = useMemoryCollection(User);
const projects = useMemoryCollection(Project);
const PASSWORD = "Wakanda#2026";
const realFetch = globalThis.fetch;
const inbox = [];
let server;
let visitor = 0;
let emailWorks = true;

before(() => {
  server = app.listen(0);
  // Emails land in `inbox`; every other request goes out as usual.
  globalThis.fetch = async (url, options) => {
    if (!String(url).startsWith("https://api.resend.com")) return realFetch(url, options);
    if (!emailWorks) return new Response("{}", { status: 500 });
    inbox.push(JSON.parse(options.body));
    return new Response("{}");
  };
  mock.method(console, "warn", () => {});
  mock.method(console, "error", () => {});
});

after(() => {
  globalThis.fetch = realFetch;
  server.close();
});

// A new address per test, so rate limits don't leak between them.
beforeEach(() => {
  visitor += 1;
  emailWorks = true;
});

const call = async (path, { body, token, cookie, method = "POST" } = {}) => {
  const response = await realFetch(`http://127.0.0.1:${server.address().port}/api/auth${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-Forwarded-For": `10.0.0.${visitor}, 10.1.1.1, 10.1.1.2`,
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(cookie && { Cookie: cookie }),
    },
    body: body && JSON.stringify(body),
  });
  const json = await response.json();
  return {
    status: response.status,
    json,
    token: json.data?.accessToken,
    cookie: response.headers.get("set-cookie")?.split(";")[0],
  };
};

const me = (token) => call("/me", { method: "GET", token });
const refresh = (cookie) => call("/refresh", { cookie });
const login = (email, password = PASSWORD) => call("/login", { body: { email, password } });
const register = (email, password = PASSWORD) => call("/register", { body: { name: "Shuri", email, password } });
const used = async (watch) => (await call("/link-status", { body: { watch } })).json.data?.used;
const settle = () => new Promise((resolve) => setTimeout(resolve, 60));
const lastEmail = (email) => inbox.filter((item) => item.to[0] === email).at(-1);
const emailCount = (email) => inbox.filter((item) => item.to[0] === email).length;
const linkToken = (email) => /#token=([\w-]+)/.exec(lastEmail(email).text)[1];
const stored = (email) => users.find((user) => user.email === email);

const signUp = async (email = uniqueEmail()) => {
  await register(email);
  await call("/verify-email", { body: { token: linkToken(email) } });
  return { email, ...(await login(email)) };
};

const googleSays = (email, sub = email) =>
  mock.method(OAuth2Client.prototype, "verifyIdToken", async () => ({
    getPayload: () => ({ sub, email, email_verified: true, name: "Tony Stark" }),
  }));

describe("email verification", () => {
  it("refuses a log-in until the link is used, and the link works once", async () => {
    const email = uniqueEmail();
    assert.equal((await register(email)).status, 202);

    const early = await login(email);
    assert.equal(early.status, 403);
    assert.equal(early.json.code, "EMAIL_NOT_VERIFIED");

    const token = linkToken(email);
    assert.equal((await call("/verify-email", { body: { token } })).status, 200);
    assert.equal((await call("/verify-email", { body: { token } })).status, 400);
    assert.equal((await login(email)).status, 200);
  });

  it("links to the public site and stores only a hash of the token", async () => {
    const email = uniqueEmail();
    await register(email);
    assert.match(lastEmail(email).text, /https:\/\/cards\.example\.com\/verify-email#token=/);
    assert.ok(!JSON.stringify(stored(email)).includes(linkToken(email)));
  });

  it("refuses an expired link", async () => {
    const email = uniqueEmail();
    await register(email);
    stored(email).emailVerification.expiresAt = new Date(Date.now() - 1);
    assert.equal((await call("/verify-email", { body: { token: linkToken(email) } })).status, 400);
  });

  it("refuses an address that already has an account, and leaves it alone", async () => {
    const { email } = await signUp();
    const sent = emailCount(email);
    const again = await register(email.toUpperCase(), "Different#2026");
    assert.deepEqual([again.status, again.json.code], [409, "EMAIL_TAKEN"]);
    assert.equal(emailCount(email), sent);
    assert.equal((await login(email)).status, 200);
  });

  it("refuses an address that signed up with Google", async () => {
    const email = uniqueEmail();
    const google = googleSays(email);
    await call("/google", { body: { credential: "x" } });
    google.mock.restore();
    assert.equal((await register(email)).json.code, "EMAIL_TAKEN");
  });

  it("cancels the earlier link when someone signs up again", async () => {
    const email = uniqueEmail();
    await register(email, "Attacker#2026");
    const first = linkToken(email);
    await register(email);
    assert.equal((await call("/verify-email", { body: { token: first } })).status, 400);
  });

  it("waits a minute before sending a second link", async () => {
    const email = uniqueEmail();
    await register(email);
    await call("/resend-verification", { body: { email } });
    await settle();
    assert.equal(emailCount(email), 1);

    stored(email).emailVerification.sentAt = new Date(Date.now() - 61_000);
    await call("/resend-verification", { body: { email } });
    await settle();
    assert.equal(emailCount(email), 2);
  });

  it("says so when the email can't be sent", async () => {
    emailWorks = false;
    assert.equal((await register(uniqueEmail())).status, 503);
  });
});

describe("password reset", () => {
  it("changes the password, works once and signs out every device", async () => {
    const user = await signUp();
    await call("/forgot-password", { body: { email: user.email } });
    await settle();

    const body = { token: linkToken(user.email), password: "NewPass#2026" };
    assert.equal((await call("/reset-password", { body })).status, 200);
    assert.equal((await call("/reset-password", { body })).status, 400);

    assert.equal((await me(user.token)).status, 401);
    assert.equal((await refresh(user.cookie)).status, 401);
    assert.equal((await login(user.email)).status, 401);
    assert.equal((await login(user.email, "NewPass#2026")).status, 200);
  });

  it("refuses the current password without using up the link, then tells the owner", async () => {
    const { email } = await signUp();
    await call("/forgot-password", { body: { email } });
    await settle();
    const token = linkToken(email);

    assert.equal((await call("/reset-password", { body: { token, password: PASSWORD } })).status, 400);
    const changed = await call("/reset-password", { body: { token, password: "NewPass#2026" } });
    await settle();
    assert.deepEqual([changed.status, changed.json.data.email], [200, email]);
    assert.match(lastEmail(email).subject, /was changed/);
  });

  it("answers the same for an unknown address, and sends nothing", async () => {
    const { email } = await signUp();
    const unknown = uniqueEmail();
    const known = await call("/forgot-password", { body: { email } });
    const other = await call("/forgot-password", { body: { email: unknown } });
    await settle();
    assert.deepEqual([known.status, known.json.message], [other.status, other.json.message]);
    assert.equal(await used(other.json.data.watch), false);
    assert.equal(emailCount(unknown), 0);
  });

  it("refuses an expired link, a weak password and an injected operator", async () => {
    const { email } = await signUp();
    await call("/forgot-password", { body: { email } });
    await settle();
    const token = linkToken(email);

    assert.equal((await call("/reset-password", { body: { token, password: "weak" } })).status, 400);
    assert.equal((await call("/reset-password", { body: { token: { $ne: null }, password: PASSWORD } })).status, 400);
    stored(email).passwordReset.expiresAt = new Date(Date.now() - 1);
    assert.equal((await call("/reset-password", { body: { token, password: PASSWORD } })).status, 400);
  });

  it("can't use a confirmation link to reset a password", async () => {
    const email = uniqueEmail();
    await register(email);
    assert.equal((await call("/reset-password", { body: { token: linkToken(email), password: PASSWORD } })).status, 400);
  });

  it("stops after five emails an hour for one address", async () => {
    const email = uniqueEmail();
    const statuses = [];
    for (let i = 0; i < 6; i += 1) {
      statuses.push((await call("/forgot-password", { body: { email } })).status);
    }
    assert.deepEqual(statuses, [202, 202, 202, 202, 202, 429]);
  });
});

describe("waiting for a link opened on another device", () => {
  it("notices a confirmed email, after sign-up and after a refused log-in", async () => {
    const email = uniqueEmail();
    const { watch } = (await register(email)).json.data;
    const early = (await login(email)).json.data.watch;
    assert.equal(await used(watch), false);

    await call("/verify-email", { body: { token: linkToken(email) } });
    assert.equal(await used(watch), true);
    assert.equal(await used(early), true);
  });

  it("notices a changed password, but not an earlier one", async () => {
    const { email } = await signUp();
    const { watch } = (await call("/forgot-password", { body: { email } })).json.data;
    await settle();
    assert.equal(await used(watch), false);

    await call("/reset-password", { body: { token: linkToken(email), password: "NewPass#2026" } });
    assert.equal(await used(watch), true);

    stored(email).passwordResetAt = new Date(Date.now() - 5000);
    const later = (await call("/forgot-password", { body: { email } })).json.data.watch;
    assert.equal(await used(later), false);
  });

  it("can't be used to sign in, and refuses other tokens", async () => {
    const user = await signUp();
    const { watch } = (await call("/forgot-password", { body: { email: user.email } })).json.data;
    assert.equal((await me(watch)).status, 401);
    assert.equal((await refresh(`refreshToken=${watch}`)).status, 401);
    assert.equal((await call("/link-status", { body: { watch: user.token } })).status, 400);
  });
});

describe("refresh token rotation", () => {
  it("gives a new refresh token every time", async () => {
    const user = await signUp();
    const first = await refresh(user.cookie);
    const second = await refresh(first.cookie);
    assert.equal(second.status, 200);
    assert.equal(new Set([user.cookie, first.cookie, second.cookie]).size, 3);
    assert.equal((await me(second.token)).status, 200);
  });

  it("ends the session for both sides when an old token comes back", async () => {
    const user = await signUp();
    const thief = await refresh(user.cookie);
    const thiefAgain = await refresh(thief.cookie);

    assert.equal((await refresh(user.cookie)).status, 401);
    assert.equal((await refresh(thiefAgain.cookie)).status, 401);
    assert.equal((await me(thiefAgain.token)).status, 401);
  });

  it("notices the token that was just replaced, after a minute", async () => {
    const user = await signUp();
    const next = await refresh(user.cookie);
    stored(user.email).sessions[0].rotatedAt = new Date(Date.now() - 61_000);
    assert.equal((await refresh(user.cookie)).status, 401);
    assert.equal((await refresh(next.cookie)).status, 401);
  });

  it("lets several tabs refresh at the same moment", async () => {
    const user = await signUp();
    const tabs = await Promise.all([1, 2, 3, 4].map(() => refresh(user.cookie)));
    assert.deepEqual(tabs.map((tab) => tab.status), [200, 200, 200, 200]);

    const winners = tabs.filter((tab) => tab.cookie);
    assert.equal(winners.length, 1);
    assert.equal((await refresh(winners[0].cookie)).status, 200);
  });

  it("leaves other devices signed in", async () => {
    const laptop = await signUp();
    const phone = await login(laptop.email);
    const thief = await refresh(phone.cookie);
    await refresh(thief.cookie);
    await refresh(phone.cookie);

    assert.equal((await me(phone.token)).status, 401);
    assert.equal((await me(laptop.token)).status, 200);
    assert.equal((await refresh(laptop.cookie)).status, 200);
  });

  it("logging out stops the access token at once, on that device only", async () => {
    const laptop = await signUp();
    const phone = await login(laptop.email);
    assert.equal((await call("/logout", { token: phone.token })).status, 200);
    assert.equal((await me(phone.token)).status, 401);
    assert.equal((await refresh(phone.cookie)).status, 401);
    assert.equal((await me(laptop.token)).status, 200);
  });

  it("keeps the ten newest devices", async () => {
    const first = await signUp();
    for (let i = 0; i < 10; i += 1) await login(first.email);
    assert.equal(stored(first.email).sessions.length, 10);
    assert.equal((await me(first.token)).status, 401);
  });
});

describe("Google sign-in", () => {
  it("removes a password that was set before anyone proved the address", async () => {
    const email = uniqueEmail();
    await register(email, "Attacker#2026");
    googleSays(email);
    const owner = await call("/google", { body: { credential: "x" } });
    assert.equal((await me(owner.token)).status, 200);
    assert.equal((await login(email, "Attacker#2026")).status, 401);
  });

  it("keeps the password and other devices of a verified account", async () => {
    const user = await signUp();
    googleSays(user.email);
    assert.equal((await call("/google", { body: { credential: "x" } })).status, 200);
    assert.equal((await me(user.token)).status, 200);
    assert.equal((await login(user.email)).status, 200);
  });
});

describe("account page", () => {
  const NEXT = "NewPass#2026";
  const remove = (token, confirmation) => call("/me", { method: "DELETE", token, body: { confirmation } });

  it("changes the name", async () => {
    const { token } = await signUp();
    assert.equal((await call("/me", { method: "PATCH", token, body: { name: " " } })).status, 400);
    await call("/me", { method: "PATCH", token, body: { name: " Peter Parker " } });
    assert.equal((await me(token)).json.data.name, "Peter Parker");
  });

  it("changes the password with the current one, and keeps only this device", async () => {
    const here = await signUp();
    const other = await login(here.email);
    const change = (currentPassword, password) =>
      call("/change-password", { token: here.token, body: { currentPassword, password } });

    assert.equal((await change("Wrong#2026", NEXT)).status, 400);
    assert.equal((await change(PASSWORD, PASSWORD)).status, 400);
    assert.equal((await change(PASSWORD, NEXT)).status, 200);
    assert.equal((await me(here.token)).status, 200);
    assert.equal((await refresh(here.cookie)).status, 200);
    assert.equal((await me(other.token)).status, 401);
    assert.equal((await login(here.email, NEXT)).status, 200);
  });

  it("logs out every device", async () => {
    const here = await signUp();
    const other = await login(here.email);
    assert.equal((await call("/logout-all", { token: here.token })).status, 200);
    assert.deepEqual([(await me(here.token)).status, (await me(other.token)).status], [401, 401]);
  });

  it("deletes the account and only its own projects, after the right password", async () => {
    const user = await signUp();
    const owner = stored(user.email)._id;
    projects.push({ _id: "a", owner }, { _id: "b", owner: "someone-else" });

    assert.equal((await remove(user.token, "Wrong#2026")).status, 400);
    assert.equal(projects.length, 2);
    assert.equal((await remove(user.token, PASSWORD)).status, 200);
    assert.deepEqual(projects.map((project) => project._id), ["b"]);
    assert.equal(stored(user.email), undefined);
    assert.equal((await me(user.token)).status, 401);
  });

  it("asks a Google account for its email instead", async () => {
    const email = uniqueEmail();
    googleSays(email);
    const { token } = await call("/google", { body: { credential: "x" } });
    assert.equal((await me(token)).json.data.hasPassword, false);
    assert.equal((await remove(token, "no@example.com")).status, 400);
    assert.equal((await remove(token, email)).status, 200);
  });
});

describe("private fields", () => {
  it("never sends hashes or sessions to the browser", async () => {
    const user = await signUp();
    const { json } = await me(user.token);
    for (const field of ["password", "sessions", "emailVerification", "passwordReset"]) {
      assert.ok(!(field in json.data), field);
    }
  });
});
