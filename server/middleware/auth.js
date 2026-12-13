import { createClient } from "@supabase/supabase-js";
import Profile from "../models/Profile.js";

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

async function verifyIdentity(req, res) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) {
    res.status(401).json({ message: "Please sign in first" });
    return false;
  }
  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) {
      const unavailable = error && (!error.status || error.status >= 500 || error.status === 429);
      res.status(unavailable ? 503 : 401).json({
        message: unavailable ? "Authentication service unavailable. Try again." : "Invalid or expired session",
      });
      return false;
    }
    req.user = data.user;
    return true;
  } catch {
    res.status(503).json({ message: "Authentication service unavailable. Try again." });
    return false;
  }
}

// Identity only: used exclusively by profile lookup and onboarding.
export const requireIdentity = async (req, res, next) => {
  if (await verifyIdentity(req, res)) next();
};

// All other existing protected APIs require a real MongoDB profile.
export const requireAuth = async (req, res, next) => {
  if (!(await verifyIdentity(req, res))) return;
  try {
    const profile = await Profile.findOne({ userId: req.user.id });
    if (!profile) {
      return res.status(403).json({
        code: "PROFILE_REQUIRED", message: "Complete your account setup first",
      });
    }
    if (!["student", "employer", "admin"].includes(profile.role)) {
      return res.status(403).json({ message: "Invalid account role. Contact support." });
    }
    req.role = profile.role;
  } catch {
    return res.status(503).json({ message: "Profile service unavailable. Try again." });
  }
  next();
};

export const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.role)) {
    return res.status(403).json({ message: "You do not have permission" });
  }
  next();
};
