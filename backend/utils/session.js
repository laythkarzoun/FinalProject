const {
  generateRandomToken,
  hashToken,
  isValidTokenFormat
} = require("./crypto");

function createSessionStore(db, config) {
  const insertSessionStmt = db.prepare(`
    INSERT INTO sessions (user_id, token_hash, csrf_token_hash, expires_at)
    VALUES (?, ?, ?, ?)
  `);

  const findSessionWithUserByHashStmt = db.prepare(`
    SELECT
      s.id AS session_id,
      s.user_id,
      s.csrf_token_hash,
      s.expires_at,
      u.id,
      u.name,
      u.email,
      u.created_at
    FROM sessions s
    INNER JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
  `);

  const updateCsrfTokenHashStmt = db.prepare(`
    UPDATE sessions
    SET csrf_token_hash = ?
    WHERE id = ?
  `);

  const deleteSessionByIdStmt = db.prepare(`
    DELETE FROM sessions
    WHERE id = ?
  `);

  const deleteSessionByHashStmt = db.prepare(`
    DELETE FROM sessions
    WHERE token_hash = ?
  `);

  const purgeExpiredSessionsStmt = db.prepare(`
    DELETE FROM sessions
    WHERE expires_at <= ?
  `);

  function createSession(userId) {
    const now = Date.now();
    purgeExpiredSessionsStmt.run(now);

    const sessionToken = generateRandomToken();
    const csrfToken = generateRandomToken();
    const tokenHash = hashToken(sessionToken);
    const csrfTokenHash = hashToken(csrfToken);
    const expiresAt = now + config.sessionTtlMs;

    const result = insertSessionStmt.run(
      userId,
      tokenHash,
      csrfTokenHash,
      expiresAt
    );

    return {
      sessionId: Number(result.lastInsertRowid),
      sessionToken,
      csrfToken,
      expiresAt
    };
  }

  function findActiveSession(rawSessionToken) {
    if (!isValidTokenFormat(rawSessionToken)) {
      return null;
    }

    const tokenHash = hashToken(rawSessionToken);
    const row = findSessionWithUserByHashStmt.get(tokenHash);
    if (!row) {
      return null;
    }

    if (row.expires_at <= Date.now()) {
      deleteSessionByIdStmt.run(row.session_id);
      return null;
    }

    return {
      session: {
        id: row.session_id,
        userId: row.user_id,
        csrfTokenHash: row.csrf_token_hash,
        expiresAt: row.expires_at
      },
      user: {
        id: row.id,
        name: row.name,
        email: row.email,
        created_at: row.created_at
      }
    };
  }

  function rotateCsrfToken(sessionId) {
    const csrfToken = generateRandomToken();
    const csrfTokenHash = hashToken(csrfToken);
    updateCsrfTokenHashStmt.run(csrfTokenHash, sessionId);
    return { csrfToken, csrfTokenHash };
  }

  function deleteSessionById(sessionId) {
    return deleteSessionByIdStmt.run(sessionId);
  }

  function deleteSessionByToken(rawSessionToken) {
    if (!isValidTokenFormat(rawSessionToken)) {
      return;
    }
    const tokenHash = hashToken(rawSessionToken);
    deleteSessionByHashStmt.run(tokenHash);
  }

  function purgeExpiredSessions() {
    return purgeExpiredSessionsStmt.run(Date.now());
  }

  return {
    createSession,
    findActiveSession,
    rotateCsrfToken,
    deleteSessionById,
    deleteSessionByToken,
    purgeExpiredSessions
  };
}

module.exports = {
  createSessionStore
};
