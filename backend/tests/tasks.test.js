const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

process.env.NODE_ENV = "test";

const { initializeDatabase } = require("../utils/initDatabase");
const { createApp } = require("../app");

const ORIGIN = "http://localhost:5173";
const FIXED_TODAY = "2026-12-08";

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
    const [nameValue] = parts;
    const eqIndex = nameValue.indexOf("=");
    if (eqIndex === -1) continue;
    const name = nameValue.slice(0, eqIndex);
    const value = nameValue.slice(eqIndex + 1);
    parsed[name] = value;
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

async function registerAndLogin(baseUrl, { name, email, password }) {
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: ORIGIN
    },
    body: JSON.stringify({ name, email, password })
  });
  assert.equal(regRes.status, 201);

  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: ORIGIN
    },
    body: JSON.stringify({ email, password })
  });
  assert.equal(loginRes.status, 200);
  const loginBody = await loginRes.json();
  const cookies = parseSetCookieHeaders(loginRes);

  return {
    user: loginBody.user,
    sessionCookie: cookies.stm_session,
    csrfToken: loginBody.csrfToken,
    cookieHeader: `stm_session=${cookies.stm_session}; stm_csrf_token=${cookies.stm_csrf_token}`
  };
}

function authJsonHeaders(session) {
  return {
    "Content-Type": "application/json",
    Origin: ORIGIN,
    Cookie: session.cookieHeader,
    "X-CSRF-Token": session.csrfToken
  };
}

describe("PKG-03 Task Management, Search, Filters & Dashboard API Tests", () => {
  let dbPath;
  let db;
  let server;
  let baseUrl;
  let userA;
  let userB;

  before(async () => {
    dbPath = createTempDbPath("tasks");
    db = initializeDatabase(dbPath);
    const app = createApp({
      db,
      getCurrentDate: () => FIXED_TODAY,
      configOverrides: {
        bcryptRounds: 10,
        loginRateLimitMax: 50,
        registerRateLimitMax: 50
      }
    });

    const started = await startTestServer(app);
    server = started.server;
    baseUrl = started.baseUrl;
    assert.notEqual(started.port, 3000, "Test server must run on a separate port");

    userA = await registerAndLogin(baseUrl, {
      name: "Student Alpha",
      email: "alpha@university.edu",
      password: "Password123"
    });

    userB = await registerAndLogin(baseUrl, {
      name: "Student Beta",
      email: "beta@university.edu",
      password: "Password123"
    });
  });

  after(async () => {
    await stopTestServer(server);
    db.close();
    cleanupDbFiles(dbPath);
  });

  describe("Health & Auth Continuity + Unauthenticated Access Protection", () => {
    it("keeps GET /api/health and GET /api/auth/me working properly", async () => {
      const healthRes = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: ORIGIN }
      });
      const healthBody = await healthRes.json();
      assert.equal(healthRes.status, 200);
      assert.equal(healthBody.success, true);

      const meRes = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: userA.cookieHeader, Origin: ORIGIN }
      });
      const meBody = await meRes.json();
      assert.equal(meRes.status, 200);
      assert.equal(meBody.user.id, userA.user.id);
    });

    it("rejects unauthenticated access to all tasks and dashboard endpoints with 401", async () => {
      const checks = [
        { method: "GET", path: "/api/tasks" },
        { method: "GET", path: "/api/tasks/1" },
        { method: "POST", path: "/api/tasks", body: { title: "T", course: "C", due_date: "2026-12-10" } },
        { method: "PUT", path: "/api/tasks/1", body: { title: "T2" } },
        { method: "PATCH", path: "/api/tasks/1/status", body: { status: "completed" } },
        { method: "DELETE", path: "/api/tasks/1" },
        { method: "GET", path: "/api/dashboard" }
      ];

      for (const item of checks) {
        const res = await fetch(`${baseUrl}${item.path}`, {
          method: item.method,
          headers: {
            Origin: ORIGIN,
            ...(item.body ? { "Content-Type": "application/json" } : {})
          },
          body: item.body ? JSON.stringify(item.body) : undefined
        });
        assert.equal(res.status, 401, `${item.method} ${item.path} must return 401 without session`);
      }
    });
  });

  describe("Empty State Handling (No Tasks)", () => {
    it("handles empty task list and zero-task dashboard cleanly without division by zero", async () => {
      const listRes = await fetch(`${baseUrl}/api/tasks`, {
        headers: { Cookie: userA.cookieHeader, Origin: ORIGIN }
      });
      const listBody = await listRes.json();
      assert.equal(listRes.status, 200);
      assert.equal(listRes.headers.get("cache-control"), "no-store");
      assert.equal(listBody.success, true);
      assert.deepEqual(listBody.tasks, []);
      assert.equal(listBody.count, 0);

      const dashRes = await fetch(`${baseUrl}/api/dashboard`, {
        headers: { Cookie: userA.cookieHeader, Origin: ORIGIN }
      });
      const dashBody = await dashRes.json();
      assert.equal(dashRes.status, 200);
      assert.equal(dashRes.headers.get("cache-control"), "no-store");
      assert.equal(dashBody.success, true);
      assert.deepEqual(dashBody.summary, {
        totalTasks: 0,
        pendingTasks: 0,
        completedTasks: 0,
        completionRate: 0
      });
      assert.equal(dashBody.referenceDate, FIXED_TODAY);
      assert.deepEqual(dashBody.upcomingTasks, []);
    });
  });

  describe("Task Creation, Validation & Mass Assignment Prevention", () => {
    it("creates a valid task persisted in SQLite and defaults status to pending", async () => {
      const res = await fetch(`${baseUrl}/api/tasks`, {
        method: "POST",
        headers: authJsonHeaders(userA),
        body: JSON.stringify({
          title: "  Database ER Diagram  ",
          course: "  CS301  ",
          description: "Normalize tables to 3NF",
          due_date: "2026-12-15",
          ignoredExtraField: "should-not-cause-mass-assignment"
        })
      });

      const body = await res.json();
      assert.equal(res.status, 201);
      assert.equal(res.headers.get("cache-control"), "no-store");
      assert.equal(body.success, true);
      assert.equal(body.task.user_id, userA.user.id);
      assert.equal(body.task.title, "Database ER Diagram");
      assert.equal(body.task.course, "CS301");
      assert.equal(body.task.description, "Normalize tables to 3NF");
      assert.equal(body.task.due_date, "2026-12-15");
      assert.equal(body.task.status, "pending");
      assert.equal("ignoredExtraField" in body.task, false);

      const dbRow = db
        .prepare("SELECT * FROM tasks WHERE id = ?")
        .get(body.task.id);
      assert.ok(dbRow);
      assert.equal(dbRow.user_id, userA.user.id);
      assert.equal(dbRow.title, "Database ER Diagram");
    });

    it("rejects missing required fields and excessive lengths with 400", async () => {
      const invalidPayloads = [
        { course: "CS301", due_date: "2026-12-15" },
        { title: "No Course", due_date: "2026-12-15" },
        { title: "No Date", course: "CS301" },
        { title: "   ", course: "CS301", due_date: "2026-12-15" },
        { title: "A".repeat(151), course: "CS301", due_date: "2026-12-15" },
        { title: "Valid", course: "C".repeat(101), due_date: "2026-12-15" },
        { title: "Valid", course: "CS301", description: "D".repeat(2001), due_date: "2026-12-15" },
        { title: "Valid", course: "CS301", due_date: "2026-12-15", status: "in_progress" }
      ];

      for (const payload of invalidPayloads) {
        const res = await fetch(`${baseUrl}/api/tasks`, {
          method: "POST",
          headers: authJsonHeaders(userA),
          body: JSON.stringify(payload)
        });
        const body = await res.json();
        assert.equal(res.status, 400);
        assert.equal(body.success, false);
        assert.ok(Array.isArray(body.errors) && body.errors.length > 0);
      }
    });

    it("rejects invalid calendar dates and non-YYYY-MM-DD formats while accepting valid leap dates", async () => {
      const invalidDates = [
        "2026-02-30",
        "2025-02-29",
        "2026-13-01",
        "2026-00-10",
        "2026-04-31",
        "15-12-2026",
        "2026/12/15",
        "2026-12-5",
        "2026-12-15T10:00:00Z",
        "not-a-date"
      ];

      for (const badDate of invalidDates) {
        const res = await fetch(`${baseUrl}/api/tasks`, {
          method: "POST",
          headers: authJsonHeaders(userA),
          body: JSON.stringify({
            title: "Date Validation Test",
            course: "CS101",
            due_date: badDate
          })
        });
        assert.equal(res.status, 400, `Date '${badDate}' must be rejected`);
      }

      const leapRes = await fetch(`${baseUrl}/api/tasks`, {
        method: "POST",
        headers: authJsonHeaders(userA),
        body: JSON.stringify({
          title: "Leap Year Milestone",
          course: "CS101",
          due_date: "2028-02-29"
        })
      });
      const leapBody = await leapRes.json();
      assert.equal(leapRes.status, 201);
      assert.equal(leapBody.task.due_date, "2028-02-29");
      assert.equal(leapBody.task.description, null);

      const delLeap = await fetch(`${baseUrl}/api/tasks/${leapBody.task.id}`, {
        method: "DELETE",
        headers: {
          Origin: ORIGIN,
          Cookie: userA.cookieHeader,
          "X-CSRF-Token": userA.csrfToken
        }
      });
      assert.equal(delLeap.status, 200);
    });

    it("rejects client-supplied user_id and ownership/metadata fields on create, update, and status patch", async () => {
      const createWithOwner = await fetch(`${baseUrl}/api/tasks`, {
        method: "POST",
        headers: authJsonHeaders(userA),
        body: JSON.stringify({
          user_id: userB.user.id,
          title: "Forged Ownership Task",
          course: "SEC401",
          due_date: "2026-12-20"
        })
      });
      const createBody = await createWithOwner.json();
      assert.equal(createWithOwner.status, 400);
      assert.equal(createBody.success, false);

      const existingList = await (
        await fetch(`${baseUrl}/api/tasks`, {
          headers: { Cookie: userA.cookieHeader, Origin: ORIGIN }
        })
      ).json();
      const taskId = existingList.tasks[0].id;

      const updateWithOwner = await fetch(`${baseUrl}/api/tasks/${taskId}`, {
        method: "PUT",
        headers: authJsonHeaders(userA),
        body: JSON.stringify({
          user_id: userB.user.id,
          title: "Attempt Ownership Hijack"
        })
      });
      assert.equal(updateWithOwner.status, 400);

      const patchWithOwner = await fetch(`${baseUrl}/api/tasks/${taskId}/status`, {
        method: "PATCH",
        headers: authJsonHeaders(userA),
        body: JSON.stringify({
          user_id: userB.user.id,
          status: "completed"
        })
      });
      assert.equal(patchWithOwner.status, 400);

      const dbRow = db.prepare("SELECT user_id, title FROM tasks WHERE id = ?").get(taskId);
      assert.equal(dbRow.user_id, userA.user.id);
      assert.equal(dbRow.title, "Database ER Diagram");
    });
  });

  describe("CRUD Operations, Status Tracking, Search & Filters", () => {
    let taskIds = {};

    before(async () => {
      const tasksToCreate = [
        {
          key: "overdue",
          title: "Overdue Database Homework",
          course: "CS301",
          description: "Submitted late",
          due_date: "2026-12-05",
          status: "pending"
        },
        {
          key: "today",
          title: "Database Indexing Lab",
          course: "CS301",
          description: "Finish B-tree lab",
          due_date: "2026-12-08",
          status: "pending"
        },
        {
          key: "completedDb",
          title: "Database Normalization Quiz",
          course: "CS301",
          description: "Completed quiz",
          due_date: "2026-12-09",
          status: "completed"
        },
        {
          key: "upcoming2",
          title: "Algorithms Sheet 100% Ready",
          course: "CS205",
          description: "Greedy algorithms",
          due_date: "2026-12-10",
          status: "pending"
        },
        {
          key: "upcoming3",
          title: "OS_Project_Part1",
          course: "CS310",
          description: "Process scheduling",
          due_date: "2026-12-12",
          status: "pending"
        },
        {
          key: "upcoming4",
          title: "Networks Packet Lab",
          course: "CS320",
          description: "Wireshark trace",
          due_date: "2026-12-14",
          status: "pending"
        },
        {
          key: "upcoming6",
          title: "Software Engineering Final Report",
          course: "CS401",
          description: "Final deliverable",
          due_date: "2026-12-20",
          status: "pending"
        }
      ];

      for (const t of tasksToCreate) {
        const res = await fetch(`${baseUrl}/api/tasks`, {
          method: "POST",
          headers: authJsonHeaders(userA),
          body: JSON.stringify({
            title: t.title,
            course: t.course,
            description: t.description,
            due_date: t.due_date,
            status: t.status
          })
        });
        assert.equal(res.status, 201);
        const body = await res.json();
        taskIds[t.key] = body.task.id;
      }

      const userBRes = await fetch(`${baseUrl}/api/tasks`, {
        method: "POST",
        headers: authJsonHeaders(userB),
        body: JSON.stringify({
          title: "User B Secret Database Task",
          course: "CS999",
          description: "Private to User B",
          due_date: "2026-12-09"
        })
      });
      assert.equal(userBRes.status, 201);
      taskIds.userBTask = (await userBRes.json()).task.id;
    });

    it("lists tasks sorted by due_date ASC, id ASC and fetches single task details", async () => {
      const listRes = await fetch(`${baseUrl}/api/tasks`, {
        headers: { Cookie: userA.cookieHeader, Origin: ORIGIN }
      });
      const listBody = await listRes.json();
      assert.equal(listRes.status, 200);
      assert.equal(listBody.count, 8);
      assert.equal(listBody.tasks.length, 8);

      for (let i = 1; i < listBody.tasks.length; i += 1) {
        const prev = listBody.tasks[i - 1];
        const curr = listBody.tasks[i];
        assert.ok(
          prev.due_date < curr.due_date ||
            (prev.due_date === curr.due_date && prev.id < curr.id)
        );
      }
      assert.ok(listBody.tasks.every((t) => t.user_id === userA.user.id));

      const detailRes = await fetch(`${baseUrl}/api/tasks/${taskIds.today}`, {
        headers: { Cookie: userA.cookieHeader, Origin: ORIGIN }
      });
      const detailBody = await detailRes.json();
      assert.equal(detailRes.status, 200);
      assert.equal(detailBody.task.id, taskIds.today);
      assert.equal(detailBody.task.title, "Database Indexing Lab");

      const badIdRes = await fetch(`${baseUrl}/api/tasks/not-a-number`, {
        headers: { Cookie: userA.cookieHeader, Origin: ORIGIN }
      });
      assert.equal(badIdRes.status, 400);

      const missingIdRes = await fetch(`${baseUrl}/api/tasks/999999`, {
        headers: { Cookie: userA.cookieHeader, Origin: ORIGIN }
      });
      assert.equal(missingIdRes.status, 404);
    });

    it("supports search by title, LIKE wildcard escaping, status filters, and combined search + filter", async () => {
      const searchRes = await fetch(`${baseUrl}/api/tasks?search=database`, {
        headers: { Cookie: userA.cookieHeader, Origin: ORIGIN }
      });
      const searchBody = await searchRes.json();
      assert.equal(searchRes.status, 200);
      assert.equal(searchBody.count, 4);
      assert.ok(
        searchBody.tasks.every((t) => t.title.toLowerCase().includes("database"))
      );

      const percentRes = await fetch(
        `${baseUrl}/api/tasks?search=${encodeURIComponent("100%")}`,
        { headers: { Cookie: userA.cookieHeader, Origin: ORIGIN } }
      );
      const percentBody = await percentRes.json();
      assert.equal(percentRes.status, 200);
      assert.equal(percentBody.count, 1);
      assert.equal(percentBody.tasks[0].id, taskIds.upcoming2);

      const underscoreRes = await fetch(
        `${baseUrl}/api/tasks?search=${encodeURIComponent("OS_Project")}`,
        { headers: { Cookie: userA.cookieHeader, Origin: ORIGIN } }
      );
      const underscoreBody = await underscoreRes.json();
      assert.equal(underscoreRes.status, 200);
      assert.equal(underscoreBody.count, 1);
      assert.equal(underscoreBody.tasks[0].id, taskIds.upcoming3);

      const pendingRes = await fetch(`${baseUrl}/api/tasks?status=pending`, {
        headers: { Cookie: userA.cookieHeader, Origin: ORIGIN }
      });
      const pendingBody = await pendingRes.json();
      assert.equal(pendingRes.status, 200);
      assert.equal(pendingBody.count, 7);
      assert.ok(pendingBody.tasks.every((t) => t.status === "pending"));

      const completedRes = await fetch(`${baseUrl}/api/tasks?status=completed`, {
        headers: { Cookie: userA.cookieHeader, Origin: ORIGIN }
      });
      const completedBody = await completedRes.json();
      assert.equal(completedRes.status, 200);
      assert.equal(completedBody.count, 1);
      assert.equal(completedBody.tasks[0].id, taskIds.completedDb);

      const allRes = await fetch(`${baseUrl}/api/tasks?status=all`, {
        headers: { Cookie: userA.cookieHeader, Origin: ORIGIN }
      });
      const allBody = await allRes.json();
      assert.equal(allRes.status, 200);
      assert.equal(allBody.count, 8);

      const combinedRes = await fetch(
        `${baseUrl}/api/tasks?search=database&status=pending`,
        { headers: { Cookie: userA.cookieHeader, Origin: ORIGIN } }
      );
      const combinedBody = await combinedRes.json();
      assert.equal(combinedRes.status, 200);
      assert.equal(combinedBody.count, 3);
      assert.ok(
        combinedBody.tasks.every(
          (t) =>
            t.status === "pending" && t.title.toLowerCase().includes("database")
        )
      );

      const invalidFilterRes = await fetch(`${baseUrl}/api/tasks?status=archived`, {
        headers: { Cookie: userA.cookieHeader, Origin: ORIGIN }
      });
      assert.equal(invalidFilterRes.status, 400);
    });

    it("computes accurate Dashboard statistics and top-5 upcoming pending deadlines excluding overdue & completed", async () => {
      const dashRes = await fetch(`${baseUrl}/api/dashboard`, {
        headers: { Cookie: userA.cookieHeader, Origin: ORIGIN }
      });
      const dashBody = await dashRes.json();
      assert.equal(dashRes.status, 200);
      assert.equal(dashBody.success, true);
      assert.equal(dashBody.referenceDate, FIXED_TODAY);

      assert.deepEqual(dashBody.summary, {
        totalTasks: 8,
        pendingTasks: 7,
        completedTasks: 1,
        completionRate: 12.5
      });

      assert.equal(dashBody.upcomingTasks.length, 5);
      assert.deepEqual(
        dashBody.upcomingTasks.map((t) => t.due_date),
        ["2026-12-08", "2026-12-10", "2026-12-12", "2026-12-14", "2026-12-15"]
      );
      assert.ok(
        dashBody.upcomingTasks.every(
          (t) =>
            t.user_id === userA.user.id &&
            t.status === "pending" &&
            t.due_date >= FIXED_TODAY
        )
      );
      assert.ok(
        !dashBody.upcomingTasks.some((t) => t.id === taskIds.overdue),
        "Overdue tasks must be excluded from upcomingTasks"
      );
      assert.ok(
        !dashBody.upcomingTasks.some((t) => t.id === taskIds.completedDb),
        "Completed tasks must be excluded from upcomingTasks"
      );
      assert.ok(
        !dashBody.upcomingTasks.some((t) => t.id === taskIds.upcoming6),
        "Only the closest 5 upcoming tasks must be returned"
      );
    });

    it("updates task fields and updated_at timestamp via PUT /api/tasks/:id", async () => {
      db.prepare("UPDATE tasks SET updated_at = '2020-01-01 00:00:00' WHERE id = ?").run(
        taskIds.upcoming4
      );

      const updateRes = await fetch(`${baseUrl}/api/tasks/${taskIds.upcoming4}`, {
        method: "PUT",
        headers: authJsonHeaders(userA),
        body: JSON.stringify({
          title: "Networks Packet Analysis Updated",
          course: "CS321",
          description: "Analyze TCP handshake and DNS queries",
          due_date: "2026-12-16",
          status: "completed"
        })
      });

      const updateBody = await updateRes.json();
      assert.equal(updateRes.status, 200);
      assert.equal(updateBody.success, true);
      assert.equal(updateBody.task.title, "Networks Packet Analysis Updated");
      assert.equal(updateBody.task.course, "CS321");
      assert.equal(
        updateBody.task.description,
        "Analyze TCP handshake and DNS queries"
      );
      assert.equal(updateBody.task.due_date, "2026-12-16");
      assert.equal(updateBody.task.status, "completed");
      assert.notEqual(updateBody.task.updated_at, "2020-01-01 00:00:00");
    });

    it("toggles task status via PATCH /api/tasks/:id/status and updates Dashboard dynamically", async () => {
      db.prepare("UPDATE tasks SET updated_at = '2020-01-01 00:00:00' WHERE id = ?").run(
        taskIds.today
      );

      const patchRes = await fetch(`${baseUrl}/api/tasks/${taskIds.today}/status`, {
        method: "PATCH",
        headers: authJsonHeaders(userA),
        body: JSON.stringify({ status: "completed" })
      });
      const patchBody = await patchRes.json();
      assert.equal(patchRes.status, 200);
      assert.equal(patchBody.task.status, "completed");
      assert.notEqual(patchBody.task.updated_at, "2020-01-01 00:00:00");

      const badStatusRes = await fetch(
        `${baseUrl}/api/tasks/${taskIds.today}/status`,
        {
          method: "PATCH",
          headers: authJsonHeaders(userA),
          body: JSON.stringify({ status: "done" })
        }
      );
      assert.equal(badStatusRes.status, 400);

      const dashBody = await (
        await fetch(`${baseUrl}/api/dashboard`, {
          headers: { Cookie: userA.cookieHeader, Origin: ORIGIN }
        })
      ).json();
      assert.deepEqual(dashBody.summary, {
        totalTasks: 8,
        pendingTasks: 5,
        completedTasks: 3,
        completionRate: 37.5
      });
      assert.ok(
        dashBody.upcomingTasks.some((t) => t.id === taskIds.upcoming6),
        "Next pending upcoming task should now appear in upcomingTasks"
      );

      const revertRes = await fetch(
        `${baseUrl}/api/tasks/${taskIds.today}/status`,
        {
          method: "PATCH",
          headers: authJsonHeaders(userA),
          body: JSON.stringify({ status: "pending" })
        }
      );
      assert.equal(revertRes.status, 200);
      assert.equal((await revertRes.json()).task.status, "pending");
    });

    it("deletes own task without affecting other tasks", async () => {
      const delRes = await fetch(`${baseUrl}/api/tasks/${taskIds.upcoming6}`, {
        method: "DELETE",
        headers: {
          Origin: ORIGIN,
          Cookie: userA.cookieHeader,
          "X-CSRF-Token": userA.csrfToken
        }
      });
      const delBody = await delRes.json();
      assert.equal(delRes.status, 200);
      assert.equal(delBody.success, true);
      assert.equal(delBody.deletedTaskId, taskIds.upcoming6);

      const getAfterDel = await fetch(
        `${baseUrl}/api/tasks/${taskIds.upcoming6}`,
        { headers: { Cookie: userA.cookieHeader, Origin: ORIGIN } }
      );
      assert.equal(getAfterDel.status, 404);

      const userBTaskRow = db
        .prepare("SELECT * FROM tasks WHERE id = ?")
        .get(taskIds.userBTask);
      assert.ok(userBTaskRow);
      assert.equal(userBTaskRow.user_id, userB.user.id);
    });
  });

  describe("Multi-User Data Isolation (Anti-IDOR), CSRF & SQL Injection", () => {
    it("prevents User B from reading, updating, toggling status, or deleting User A's tasks", async () => {
      const userATasks = (
        await (
          await fetch(`${baseUrl}/api/tasks`, {
            headers: { Cookie: userA.cookieHeader, Origin: ORIGIN }
          })
        ).json()
      ).tasks;
      assert.ok(userATasks.length > 0);
      const targetTask = userATasks[0];

      const readRes = await fetch(`${baseUrl}/api/tasks/${targetTask.id}`, {
        headers: { Cookie: userB.cookieHeader, Origin: ORIGIN }
      });
      assert.equal(readRes.status, 404);

      const updateRes = await fetch(`${baseUrl}/api/tasks/${targetTask.id}`, {
        method: "PUT",
        headers: authJsonHeaders(userB),
        body: JSON.stringify({ title: "Hacked By User B" })
      });
      assert.equal(updateRes.status, 404);

      const patchRes = await fetch(
        `${baseUrl}/api/tasks/${targetTask.id}/status`,
        {
          method: "PATCH",
          headers: authJsonHeaders(userB),
          body: JSON.stringify({ status: "completed" })
        }
      );
      assert.equal(patchRes.status, 404);

      const deleteRes = await fetch(`${baseUrl}/api/tasks/${targetTask.id}`, {
        method: "DELETE",
        headers: {
          Origin: ORIGIN,
          Cookie: userB.cookieHeader,
          "X-CSRF-Token": userB.csrfToken
        }
      });
      assert.equal(deleteRes.status, 404);

      const dbRow = db
        .prepare("SELECT title, status, user_id FROM tasks WHERE id = ?")
        .get(targetTask.id);
      assert.ok(dbRow);
      assert.equal(dbRow.title, targetTask.title);
      assert.equal(dbRow.status, targetTask.status);
      assert.equal(dbRow.user_id, userA.user.id);

      const userBDash = await (
        await fetch(`${baseUrl}/api/dashboard`, {
          headers: { Cookie: userB.cookieHeader, Origin: ORIGIN }
        })
      ).json();
      assert.deepEqual(userBDash.summary, {
        totalTasks: 1,
        pendingTasks: 1,
        completedTasks: 0,
        completionRate: 0
      });
      assert.equal(userBDash.upcomingTasks.length, 1);
      assert.equal(userBDash.upcomingTasks[0].user_id, userB.user.id);
    });

    it("rejects state-changing task requests without valid CSRF token, origin, or JSON Content-Type", async () => {
      const userBTasks = (
        await (
          await fetch(`${baseUrl}/api/tasks`, {
            headers: { Cookie: userB.cookieHeader, Origin: ORIGIN }
          })
        ).json()
      ).tasks;
      const bTaskId = userBTasks[0].id;

      const postNoCsrf = await fetch(`${baseUrl}/api/tasks`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: ORIGIN,
          Cookie: userB.cookieHeader
        },
        body: JSON.stringify({
          title: "No CSRF Task",
          course: "CS101",
          due_date: "2026-12-20"
        })
      });
      assert.equal(postNoCsrf.status, 403);

      const putWrongCsrf = await fetch(`${baseUrl}/api/tasks/${bTaskId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Origin: ORIGIN,
          Cookie: userB.cookieHeader,
          "X-CSRF-Token": "0".repeat(64)
        },
        body: JSON.stringify({ title: "Wrong CSRF" })
      });
      assert.equal(putWrongCsrf.status, 403);

      const patchNoCsrf = await fetch(`${baseUrl}/api/tasks/${bTaskId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Origin: ORIGIN,
          Cookie: userB.cookieHeader
        },
        body: JSON.stringify({ status: "completed" })
      });
      assert.equal(patchNoCsrf.status, 403);

      const deleteNoCsrf = await fetch(`${baseUrl}/api/tasks/${bTaskId}`, {
        method: "DELETE",
        headers: {
          Origin: ORIGIN,
          Cookie: userB.cookieHeader
        }
      });
      assert.equal(deleteNoCsrf.status, 403);

      const badOriginPost = await fetch(`${baseUrl}/api/tasks`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://evil.example",
          Cookie: userB.cookieHeader,
          "X-CSRF-Token": userB.csrfToken
        },
        body: JSON.stringify({
          title: "Evil Origin",
          course: "CS101",
          due_date: "2026-12-20"
        })
      });
      assert.equal(badOriginPost.status, 403);

      const formPost = await fetch(`${baseUrl}/api/tasks`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Origin: ORIGIN,
          Cookie: userB.cookieHeader,
          "X-CSRF-Token": userB.csrfToken
        },
        body: "title=Form&course=CS101&due_date=2026-12-20"
      });
      assert.equal(formPost.status, 415);
    });

    it("neutralizes SQL Injection attempts in search, status, id, and request bodies", async () => {
      const sqliSearch = await fetch(
        `${baseUrl}/api/tasks?search=${encodeURIComponent("' OR 1=1 --")}`,
        { headers: { Cookie: userB.cookieHeader, Origin: ORIGIN } }
      );
      const sqliSearchBody = await sqliSearch.json();
      assert.equal(sqliSearch.status, 200);
      assert.equal(sqliSearchBody.count, 0);

      const sqliStatus = await fetch(
        `${baseUrl}/api/tasks?status=${encodeURIComponent("pending' OR '1'='1")}`,
        { headers: { Cookie: userB.cookieHeader, Origin: ORIGIN } }
      );
      assert.equal(sqliStatus.status, 400);

      const sqliId = await fetch(
        `${baseUrl}/api/tasks/${encodeURIComponent("1 OR 1=1")}`,
        { headers: { Cookie: userB.cookieHeader, Origin: ORIGIN } }
      );
      assert.equal(sqliId.status, 400);

      const sqliCreate = await fetch(`${baseUrl}/api/tasks`, {
        method: "POST",
        headers: authJsonHeaders(userB),
        body: JSON.stringify({
          title: "SQL Lab'); DROP TABLE tasks; --",
          course: "SEC301",
          due_date: "2026-12-18"
        })
      });
      const sqliCreateBody = await sqliCreate.json();
      assert.equal(sqliCreate.status, 201);
      assert.equal(sqliCreateBody.task.title, "SQL Lab'); DROP TABLE tasks; --");

      const totalRows = db.prepare("SELECT COUNT(*) AS c FROM tasks").get();
      assert.ok(totalRows.c >= 9);
    });
  });
});
