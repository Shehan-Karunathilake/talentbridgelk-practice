import { createClient } from "@supabase/supabase-js";
import Profile from "../models/Profile.js";

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

// 1) Login වී ඇත්දැයි පරීක්ෂා
export const requireAuth = async (req, res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: "Please sign in first" });
  }

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) {
    return res.status(401).json({ message: "Invalid or expired session" });
  }

  req.user = data.user;

  const profile = await Profile.findOne({ userId: data.user.id });
  req.role = profile?.role || "student";
  next();
};

// 2) නිශ්චිත role එකට පමණක් අවසර
export const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.role)) {
    return res.status(403).json({ message: "You do not have permission" });
  }
  next();
};