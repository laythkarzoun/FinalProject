const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const {
  validateRegisterInput,
  validateLoginInput,
  toPublicUser
} = require("../utils/validation");
const {
  setAuthCookies,
  setCsrfCookie,
  clearAuthCookies
} = require("../utils/cookies");
const {
  hashToken,
  isValidTokenFormat,
  timingSafeEqualHex
} = require("../utils/crypto");

function createAuthController(db, sessionStore, config) {
  const checkEmailExistsStmt = db.prepare(`
    SELECT id
    FROM users
    WHERE lower(email) = ?
  `);

  const insertUserStmt = db.prepare(`
    INSERT INTO users (name, email, password_hash)
    VALUES (?, ?, ?)
  `);

  const findPublicUserByIdStmt = db.prepare(`
    SELECT id, name, email, created_at
    FROM users
    WHERE id = ?
  `);

  const findUserForLoginStmt = db.prepare(`
    SELECT id, name, email, password_hash, created_at
    FROM users
    WHERE lower(email) = ?
  `);

  let cachedDummyHash = null;
  async function getDummyHash() {
    if (!cachedDummyHash) {
      const randomSecret = crypto.randomBytes(24).toString("hex");
      cachedDummyHash = await bcrypt.hash(randomSecret, config.bcryptRounds);
    }
    return cachedDummyHash;
  }

  async function register(req, res, next) {
    try {
      const validation = validateRegisterInput(req.body);
      if (!validation.valid) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: validation.errors
        });
      }

      const { name, email, password } = validation.data;

      const existing = checkEmailExistsStmt.get(email);
      if (existing) {
        return res.status(409).json({
          success: false,
          message: "An account with this email already exists"
        });
      }

      const passwordHash = await bcrypt.hash(password, config.bcryptRounds);

      let insertedId;
      try {
        const result = insertUserStmt.run(name, email, passwordHash);
        insertedId = Number(result.lastInsertRowid);
      } catch (dbErr) {
        if (dbErr && dbErr.code === "SQLITE_CONSTRAINT_UNIQUE") {
          return res.status(409).json({
            success: false,
            message: "An account with this email already exists"
          });
        }
        throw dbErr;
      }

      const createdUser = findPublicUserByIdStmt.get(insertedId);

      return res.status(201).json({
        success: true,
        message: "Account created successfully",
        user: toPublicUser(createdUser)
      });
    } catch (err) {
      return next(err);
    }
  }

  async function login(req, res, next) {
    try {
      const validation = validateLoginInput(req.body);
      if (!validation.valid) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: validation.errors
        });
      }

      const { email, password } = validation.data;
      const user = findUserForLoginStmt.get(email);

      if (!user) {
        const dummyHash = await getDummyHash();
        await bcrypt.compare(password, dummyHash);
        return res.status(401).json({
          success: false,
          message: "Invalid email or password"
        });
      }

      const passwordMatches = await bcrypt.compare(password, user.password_hash);
      if (!passwordMatches) {
        return res.status(401).json({
          success: false,
          message: "Invalid email or password"
        });
      }

      // Prevent session fixation by revoking any previous session cookie on this client
      const existingToken = req.cookies?.[config.sessionCookieName];
      if (existingToken) {
        sessionStore.deleteSessionByToken(existingToken);
      }

      const { sessionToken, csrfToken } = sessionStore.createSession(user.id);
      setAuthCookies(res, config, { sessionToken, csrfToken });

      return res.status(200).json({
        success: true,
        message: "Logged in successfully",
        user: toPublicUser(user),
        csrfToken
      });
    } catch (err) {
      return next(err);
    }
  }

  function logout(req, res, next) {
    try {
      sessionStore.deleteSessionById(req.session.id);
      clearAuthCookies(res, config);

      return res.status(200).json({
        success: true,
        message: "Logged out successfully"
      });
    } catch (err) {
      return next(err);
    }
  }

  function me(req, res, next) {
    try {
      const cookieCsrf = req.cookies?.[config.csrfCookieName];
      let csrfToken = null;

      if (
        isValidTokenFormat(cookieCsrf) &&
        timingSafeEqualHex(hashToken(cookieCsrf), req.session.csrfTokenHash)
      ) {
        csrfToken = cookieCsrf;
      } else {
        const rotated = sessionStore.rotateCsrfToken(req.session.id);
        csrfToken = rotated.csrfToken;
        setCsrfCookie(res, config, csrfToken);
      }

      return res.status(200).json({
        success: true,
        user: toPublicUser(req.user),
        csrfToken
      });
    } catch (err) {
      return next(err);
    }
  }

  return {
    register,
    login,
    logout,
    me
  };
}

module.exports = {
  createAuthController
};
