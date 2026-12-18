const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const bcrypt = require("bcryptjs");

process.env.NODE_ENV = "test";

const { initializeDatabase } = require("../utils/initDatabase");
const { createApp } = require("../app");
const { hashToken } = require("../utils/crypto");

function createTempDbPath(label) {
  const unique = `${Date.now()}-${process.pid}-${Math.random().toString(16).slice(2, 8)}`;
  return path.join(os.tmpdir(), `stm-${label}-${unique}.sqlite`);
}

function cleanupDbFiles(dbPath) {
  for (const suffix of ["", "-wal", "-shm"]) {
    const filePath = `${dbPath}${suffix}`;
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch {
        // Best-effort cleanup on Windows
      }
    }
  }
}

function parseSetCookieHeaders(response) {
  const rawCookies = response.headers.getSetCookie
    ? response.headers.getSetCookie()
    : [];
  const parsed = {};

  for (const header of rawCookies) {
    const parts = header.split(";").map((p) => p.trim());
    const [nameValue, ...attrs] = parts;
    const eqIndex = nameValue.indexOf("=");
    if (eqIndex === -1) continue;
    const name = nameValue.slice(0, eqIndex);
    const value = nameValue.slice(eqIndex + 1);
    parsed[name] = {
      value,
      raw: header,
      attributes: attrs.map((a) => a.toLowerCase())
    };
  }

  return parsed;
}

async function startTestServer(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${port}`,
        port
      });
    });
  });
}

async function stopTestServer(server) {
  return new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
}

describe("PKG-02 Authentication System Integration Tests", () => {
  let dbPath;
  let db;
  let server;
  let baseUrl;
  let port;

  before(async () => {
    dbPath = createTempDbPath("main");
    db = initializeDatabase(dbPath);
    const app = createApp({
      db,
      configOverrides: {
        bcryptRounds: 10,
        loginRateLimitMax: 20,
        registerRateLimitMax: 50
      },
      registerRoutes(expressApp, auth) {
        // Test-only protected routes verifying middleware reuse for future tasks module
        expressApp.get("/api/test-protected", auth.requireAuth, (req, res) => {
          res.json({
            success: true,
            userId: req.user.id,
            email: req.user.email
          });
        });

        expressApp.post(
          "/api/test-protected-mutation",
          auth.verifyOrigin,
          auth.requireAuth,
          auth.verifyCsrfToken,
          (req, res) => {
            res.status(201).json({
              success: true,
              userId: req.user.id
            });
          }
        );
      }
    });

    const started = await startTestServer(app);
    server = started.server;
    baseUrl = started.baseUrl;
    port = started.port;
    assert.notEqual(port, 3000, "Test server must run on a separate port");
  });

  after(async () => {
    await stopTestServer(server);
    db.close();
    cleanupDbFiles(dbPath);
  });

  describe("Existing Endpoints & CORS", () => {
    it("GET /api/health continues to work and allows localhost:5173 with credentials", async () => {
      const res = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: "http://localhost:5173" }
      });
      const body = await res.json();

      assert.equal(res.status, 200);
      assert.equal(body.success, true);
      assert.equal(body.message, "Backend is working successfully");
      assert.equal(
        res.headers.get("access-control-allow-origin"),
        "http://localhost:5173"
      );
      assert.equal(
        res.headers.get("access-control-allow-credentials"),
        "true"
      );
    });

    it("GET /api/database returns users, tasks, and sessions tables", async () => {
      const res = await fetch(`${baseUrl}/api/database`);
      const body = await res.json();

      assert.equal(res.status, 200);
      assert.equal(body.success, true);
      const tableNames = body.tables.map((t) => t.name);
      assert.ok(tableNames.includes("users"));
      assert.ok(tableNames.includes("tasks"));
      assert.ok(tableNames.includes("sessions"));
    });
  });

  describe("Registration, Validation & Duplicate Prevention", () => {
    it("registers a new user, hashes password with bcryptjs, and never returns password/hash", async () => {
      const res = await fetch(`${baseUrl}/api/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:5173"
        },
        body: JSON.stringify({
          name: "  Sara Ahmed  ",
          email: "Sara.Ahmed@University.EDU",
          password: "StrongPassword123"
        })
      });

      const body = await res.json();
      assert.equal(res.status, 201);
      assert.equal(body.success, true);
      assert.equal(body.user.name, "Sara Ahmed");
      assert.equal(body.user.email, "sara.ahmed@university.edu");
      assert.equal("password" in body.user, false);
      assert.equal("password_hash" in body.user, false);
      assert.equal(res.headers.get("cache-control"), "no-store");

      const row = db
        .prepare("SELECT password_hash FROM users WHERE email = ?")
        .get("sara.ahmed@university.edu");
      assert.ok(row);
      assert.notEqual(row.password_hash, "StrongPassword123");
      assert.match(row.password_hash, /^\$2[ab]\$/);
      assert.equal(await bcrypt.compare("StrongPassword123", row.password_hash), true);
    });

    it("prevents duplicate registration (including case-insensitive email)", async () => {
      const res = await fetch(`${baseUrl}/api/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:5173"
        },
        body: JSON.stringify({
          name: "Sara Duplicate",
          email: "SARA.AHMED@university.edu",
          password: "AnotherPassword123"
        })
      });

      const body = await res.json();
      assert.equal(res.status, 409);
      assert.equal(body.success, false);
    });

    it("rejects invalid registration data and malformed JSON", async () => {
      const invalidCases = [
        { name: "A", email: "bad-email", password: "short" },
        { name: "Valid Name", email: "valid@example.com", password: "onlyletters" },
        { name: "Valid Name", email: "valid@example.com", password: "12345678" },
        { name: 12345, email: null, password: {} }
      ];

      for (const payload of invalidCases) {
        const res = await fetch(`${baseUrl}/api/auth/register`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://localhost:5173"
          },
          body: JSON.stringify(payload)
        });
        const body = await res.json();
        assert.equal(res.status, 400);
        assert.equal(body.success, false);
        assert.ok(Array.isArray(body.errors) && body.errors.length > 0);
      }

      const malformedRes = await fetch(`${baseUrl}/api/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:5173"
        },
        body: "{bad json"
      });
      const malformedBody = await malformedRes.json();
      assert.equal(malformedRes.status, 400);
      assert.equal(malformedBody.success, false);
      assert.equal(malformedBody.message, "Invalid JSON payload");
      assert.equal("stack" in malformedBody, false);
    });
  });

  describe("Login, Session Storage, Auth Middleware, CSRF & Logout", () => {
    let sessionCookie;
    let csrfToken;

    it("rejects wrong password, unknown email, and SQL injection payload", async () => {
      const wrongPassRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:5173"
        },
        body: JSON.stringify({
          email: "sara.ahmed@university.edu",
          password: "WrongPassword999"
        })
      });
      const wrongPassBody = await wrongPassRes.json();
      assert.equal(wrongPassRes.status, 401);
      assert.equal(wrongPassBody.success, false);
      assert.equal(wrongPassBody.message, "Invalid email or password");

      const unknownRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:5173"
        },
        body: JSON.stringify({
          email: "nobody@university.edu",
          password: "StrongPassword123"
        })
      });
      const unknownBody = await unknownRes.json();
      assert.equal(unknownRes.status, 401);
      assert.equal(unknownBody.message, "Invalid email or password");

      const sqliRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:5173"
        },
        body: JSON.stringify({
          email: "' OR '1'='1",
          password: "' OR '1'='1"
        })
      });
      assert.equal(sqliRes.status, 400);

      const missingRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:5173"
        },
        body: JSON.stringify({ email: "", password: "" })
      });
      const missingBody = await missingRes.json();
      assert.equal(missingRes.status, 400);
      assert.equal(missingBody.success, false);

      const notFoundRes = await fetch(`${baseUrl}/api/does-not-exist`);
      const notFoundBody = await notFoundRes.json();
      assert.equal(notFoundRes.status, 404);
      assert.equal(notFoundBody.success, false);
      assert.equal("stack" in notFoundBody, false);
    });

    it("logs in with valid credentials, sets HttpOnly SameSite cookie, and stores only token hash", async () => {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:5173"
        },
        body: JSON.stringify({
          email: "sara.ahmed@university.edu",
          password: "StrongPassword123"
        })
      });

      const body = await res.json();
      assert.equal(res.status, 200);
      assert.equal(body.success, true);
      assert.equal(body.user.email, "sara.ahmed@university.edu");
      assert.equal("password" in body.user, false);
      assert.equal("password_hash" in body.user, false);
      assert.match(body.csrfToken, /^[a-f0-9]{64}$/);

      const cookies = parseSetCookieHeaders(res);
      assert.ok(cookies.stm_session, "stm_session cookie must be set");
      assert.ok(cookies.stm_csrf_token, "stm_csrf_token cookie must be set");
      assert.ok(cookies.stm_session.attributes.includes("httponly"));
      assert.ok(cookies.stm_session.attributes.includes("samesite=lax"));
      assert.ok(cookies.stm_session.attributes.includes("path=/"));
      assert.match(cookies.stm_session.value, /^[a-f0-9]{64}$/);
      assert.equal(cookies.stm_csrf_token.value, body.csrfToken);

      sessionCookie = cookies.stm_session.value;
      csrfToken = body.csrfToken;

      const rawLookup = db
        .prepare("SELECT * FROM sessions WHERE token_hash = ?")
        .get(sessionCookie);
      assert.equal(rawLookup, undefined);

      const hashedLookup = db
        .prepare("SELECT * FROM sessions WHERE token_hash = ?")
        .get(hashToken(sessionCookie));
      assert.ok(hashedLookup);
      assert.equal(hashedLookup.csrf_token_hash, hashToken(csrfToken));
      assert.ok(hashedLookup.expires_at > Date.now());
    });

    it("rejects access to protected routes without a valid session", async () => {
      const noCookieRes = await fetch(`${baseUrl}/api/auth/me`);
      assert.equal(noCookieRes.status, 401);

      const forgedRes = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: `stm_session=${"a".repeat(64)}` }
      });
      assert.equal(forgedRes.status, 401);

      const protectedNoAuth = await fetch(`${baseUrl}/api/test-protected`);
      assert.equal(protectedNoAuth.status, 401);
    });

    it("allows access to GET /api/auth/me and reusable middleware with valid session", async () => {
      const meRes = await fetch(`${baseUrl}/api/auth/me`, {
        headers: {
          Cookie: `stm_session=${sessionCookie}; stm_csrf_token=${csrfToken}`,
          Origin: "http://localhost:5173"
        }
      });
      const meBody = await meRes.json();
      assert.equal(meRes.status, 200);
      assert.equal(meBody.success, true);
      assert.equal(meBody.user.email, "sara.ahmed@university.edu");
      assert.equal("password_hash" in meBody.user, false);
      assert.equal(meBody.csrfToken, csrfToken);

      const reusableRes = await fetch(`${baseUrl}/api/test-protected`, {
        headers: {
          Cookie: `stm_session=${sessionCookie}`
        }
      });
      const reusableBody = await reusableRes.json();
      assert.equal(reusableRes.status, 200);
      assert.equal(reusableBody.success, true);
      assert.equal(reusableBody.email, "sara.ahmed@university.edu");

      const mutationMissingCsrf = await fetch(
        `${baseUrl}/api/test-protected-mutation`,
        {
          method: "POST",
          headers: {
            Origin: "http://localhost:5173",
            Cookie: `stm_session=${sessionCookie}`
          }
        }
      );
      assert.equal(mutationMissingCsrf.status, 403);

      const mutationWithCsrf = await fetch(
        `${baseUrl}/api/test-protected-mutation`,
        {
          method: "POST",
          headers: {
            Origin: "http://localhost:5173",
            Cookie: `stm_session=${sessionCookie}`,
            "X-CSRF-Token": csrfToken
          }
        }
      );
      const mutationBody = await mutationWithCsrf.json();
      assert.equal(mutationWithCsrf.status, 201);
      assert.equal(mutationBody.success, true);
      assert.equal(mutationBody.userId, reusableBody.userId);
    });

    it("blocks CSRF attacks (untrusted Origin, cross-site fetch, missing/wrong CSRF token, form POST)", async () => {
      const badOriginRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://evil.example"
        },
        body: JSON.stringify({
          email: "sara.ahmed@university.edu",
          password: "StrongPassword123"
        })
      });
      assert.equal(badOriginRes.status, 403);

      const formRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Origin: "http://localhost:5173"
        },
        body: "email=sara.ahmed@university.edu&password=StrongPassword123"
      });
      assert.equal(formRes.status, 415);

      const noCsrfRes = await fetch(`${baseUrl}/api/auth/logout`, {
        method: "POST",
        headers: {
          Origin: "http://localhost:5173",
          Cookie: `stm_session=${sessionCookie}; stm_csrf_token=${csrfToken}`
        }
      });
      assert.equal(noCsrfRes.status, 403);

      const wrongCsrfRes = await fetch(`${baseUrl}/api/auth/logout`, {
        method: "POST",
        headers: {
          Origin: "http://localhost:5173",
          Cookie: `stm_session=${sessionCookie}; stm_csrf_token=${csrfToken}`,
          "X-CSRF-Token": "0".repeat(64)
        }
      });
      assert.equal(wrongCsrfRes.status, 403);

      const crossSiteRes = await fetch(`${baseUrl}/api/auth/logout`, {
        method: "POST",
        headers: {
          "Sec-Fetch-Site": "cross-site",
          Cookie: `stm_session=${sessionCookie}; stm_csrf_token=${csrfToken}`,
          "X-CSRF-Token": csrfToken
        }
      });
      assert.equal(crossSiteRes.status, 403);

      const badRefererRes = await fetch(`${baseUrl}/api/auth/logout`, {
        method: "POST",
        headers: {
          Referer: "http://evil.example/form",
          Cookie: `stm_session=${sessionCookie}; stm_csrf_token=${csrfToken}`,
          "X-CSRF-Token": csrfToken
        }
      });
      assert.equal(badRefererRes.status, 403);
    });

    it("rotates session on re-login (prevents session fixation)", async () => {
      const previousSessionCookie = sessionCookie;
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:5173",
          Cookie: `stm_session=${previousSessionCookie}`
        },
        body: JSON.stringify({
          email: "sara.ahmed@university.edu",
          password: "StrongPassword123"
        })
      });

      const body = await res.json();
      assert.equal(res.status, 200);
      const cookies = parseSetCookieHeaders(res);
      assert.notEqual(cookies.stm_session.value, previousSessionCookie);

      const oldRow = db
        .prepare("SELECT * FROM sessions WHERE token_hash = ?")
        .get(hashToken(previousSessionCookie));
      assert.equal(oldRow, undefined);

      sessionCookie = cookies.stm_session.value;
      csrfToken = body.csrfToken;
    });

    it("logs out, deletes session from DB, clears cookies, and invalidates subsequent requests", async () => {
      const unauthLogoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
        method: "POST",
        headers: { Origin: "http://localhost:5173" }
      });
      assert.equal(unauthLogoutRes.status, 401);
      const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
        method: "POST",
        headers: {
          Origin: "http://localhost:5173",
          Cookie: `stm_session=${sessionCookie}; stm_csrf_token=${csrfToken}`,
          "X-CSRF-Token": csrfToken
        }
      });

      const logoutBody = await logoutRes.json();
      assert.equal(logoutRes.status, 200);
      assert.equal(logoutBody.success, true);

      const cookies = parseSetCookieHeaders(logoutRes);
      assert.ok(cookies.stm_session);
      assert.equal(cookies.stm_session.value, "");
      assert.ok(cookies.stm_csrf_token);
      assert.equal(cookies.stm_csrf_token.value, "");

      const dbRow = db
        .prepare("SELECT * FROM sessions WHERE token_hash = ?")
        .get(hashToken(sessionCookie));
      assert.equal(dbRow, undefined);

      const afterLogoutMe = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: `stm_session=${sessionCookie}` }
      });
      assert.equal(afterLogoutMe.status, 401);
    });
  });

  describe("Session Expiration, Production Secure Cookies & Login Rate Limiting", () => {
    it("expires sessions after TTL and purges them from SQLite", async () => {
      const ttlDbPath = createTempDbPath("ttl");
      const ttlDb = initializeDatabase(ttlDbPath);
      const ttlApp = createApp({
        db: ttlDb,
        configOverrides: {
          bcryptRounds: 10,
          sessionTtlMs: 120
        }
      });
      const started = await startTestServer(ttlApp);

      try {
        await fetch(`${started.baseUrl}/api/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "TTL User",
            email: "ttl@university.edu",
            password: "Password123"
          })
        });

        const loginRes = await fetch(`${started.baseUrl}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: "ttl@university.edu",
            password: "Password123"
          })
        });
        const cookies = parseSetCookieHeaders(loginRes);
        const token = cookies.stm_session.value;

        await new Promise((r) => setTimeout(r, 180));

        const meRes = await fetch(`${started.baseUrl}/api/auth/me`, {
          headers: { Cookie: `stm_session=${token}` }
        });
        assert.equal(meRes.status, 401);

        const remaining = ttlDb
          .prepare("SELECT COUNT(*) AS c FROM sessions")
          .get();
        assert.equal(remaining.c, 0);
      } finally {
        await stopTestServer(started.server);
        ttlDb.close();
        cleanupDbFiles(ttlDbPath);
      }
    });

    it("sets Secure attribute on auth cookies in production mode", async () => {
      const prodDbPath = createTempDbPath("prod");
      const prodDb = initializeDatabase(prodDbPath);
      const prodApp = createApp({
        db: prodDb,
        configOverrides: {
          bcryptRounds: 10,
          isProduction: true
        }
      });
      const started = await startTestServer(prodApp);

      try {
        await fetch(`${started.baseUrl}/api/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "Prod User",
            email: "prod@university.edu",
            password: "Password123"
          })
        });

        const loginRes = await fetch(`${started.baseUrl}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: "prod@university.edu",
            password: "Password123"
          })
        });

        assert.equal(loginRes.status, 200);
        const cookies = parseSetCookieHeaders(loginRes);
        assert.ok(cookies.stm_session.attributes.includes("secure"));
        assert.ok(cookies.stm_session.attributes.includes("httponly"));
        assert.ok(cookies.stm_session.attributes.includes("samesite=lax"));
        assert.ok(cookies.stm_csrf_token.attributes.includes("secure"));
      } finally {
        await stopTestServer(started.server);
        prodDb.close();
        cleanupDbFiles(prodDbPath);
      }
    });

    it("rate limits repeated failed login attempts with 429 Too Many Requests", async () => {
      const rlDbPath = createTempDbPath("ratelimit");
      const rlDb = initializeDatabase(rlDbPath);
      const rlApp = createApp({
        db: rlDb,
        configOverrides: {
          bcryptRounds: 10,
          loginRateLimitWindowMs: 60_000,
          loginRateLimitMax: 3
        }
      });
      const started = await startTestServer(rlApp);

      try {
        await fetch(`${started.baseUrl}/api/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "RateLimit User",
            email: "rl@university.edu",
            password: "Password123"
          })
        });

        for (let i = 0; i < 3; i += 1) {
          const res = await fetch(`${started.baseUrl}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: "rl@university.edu",
              password: "WrongPassword999"
            })
          });
          assert.equal(res.status, 401);
        }

        const blockedRes = await fetch(`${started.baseUrl}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: "rl@university.edu",
            password: "WrongPassword999"
          })
        });
        const blockedBody = await blockedRes.json();
        assert.equal(blockedRes.status, 429);
        assert.equal(blockedBody.success, false);
      } finally {
        await stopTestServer(started.server);
        rlDb.close();
        cleanupDbFiles(rlDbPath);
      }
    });
  });
});
