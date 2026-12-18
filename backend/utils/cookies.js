function getSessionCookieOptions(config) {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: Boolean(config.isProduction),
    path: "/",
    maxAge: config.sessionTtlMs
  };
}

function getCsrfCookieOptions(config) {
  return {
    httpOnly: false,
    sameSite: "lax",
    secure: Boolean(config.isProduction),
    path: "/",
    maxAge: config.sessionTtlMs
  };
}

function getClearCookieOptions(config, httpOnly) {
  return {
    httpOnly,
    sameSite: "lax",
    secure: Boolean(config.isProduction),
    path: "/"
  };
}

function setAuthCookies(res, config, { sessionToken, csrfToken }) {
  res.cookie(
    config.sessionCookieName,
    sessionToken,
    getSessionCookieOptions(config)
  );
  res.cookie(
    config.csrfCookieName,
    csrfToken,
    getCsrfCookieOptions(config)
  );
}

function setCsrfCookie(res, config, csrfToken) {
  res.cookie(
    config.csrfCookieName,
    csrfToken,
    getCsrfCookieOptions(config)
  );
}

function clearAuthCookies(res, config) {
  res.clearCookie(
    config.sessionCookieName,
    getClearCookieOptions(config, true)
  );
  res.clearCookie(
    config.csrfCookieName,
    getClearCookieOptions(config, false)
  );
}

module.exports = {
  getSessionCookieOptions,
  getCsrfCookieOptions,
  getClearCookieOptions,
  setAuthCookies,
  setCsrfCookie,
  clearAuthCookies
};
