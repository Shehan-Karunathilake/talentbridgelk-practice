// Session identity is not the same as the account ID: a newly issued token
// must not inherit a verification result from an earlier session.
export function sessionKey(session) {
  return session?.user?.id && session?.access_token
    ? `${session.user.id}:${session.access_token}`
    : null;
}

export function isExpired(session, now = Date.now()) {
  return !!session && Number.isFinite(session.expires_at) && session.expires_at * 1000 <= now;
}

export function nextSession(previous, session, error = "") {
  if (session && !sessionKey(session)) {
    session = null;
    error = "Invalid session data. Try again.";
  }
  const changed = sessionKey(previous.session) !== sessionKey(session) || previous.error !== error;
  return {
    session,
    ready: true,
    generation: previous.generation + (changed ? 1 : 0),
    error,
  };
}

export function isRejectedSession(error) {
  // Older API clients preserve the server message, newer clients may expose status.
  return error?.status === 401 || error?.statusCode === 401 ||
    ["Please sign in first", "Invalid or expired session"].includes(error?.message);
}

export function landingForRole(role) {
  if (role === "admin") return "/admin";
  if (role === "employer") return "/employer";
  if (role === "student") return "/jobs";
  return "/";
}

const studentRoutes = ["/dashboard", "/profile", "/roadmap", "/saved"];

export function destinationForRole(role, from) {
  // Only resume known protected routes. Never navigate to caller-supplied URLs.
  if (role === "student" && studentRoutes.includes(from)) return from;
  if (role === "admin" && ["/admin", "/employer"].includes(from)) return from;
  if (role === "employer" && from === "/employer") return from;
  return landingForRole(role);
}
