import { Router } from "express";
import Profile from "../models/Profile.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// මගේ profile (role සමඟ)
router.get("/me", requireAuth, async (req, res) => {
  const profile = await Profile.findOne({ userId: req.user.id });
  res.json(profile || { userId: req.user.id, role: "student" });
});

// Register වූ පසු profile සෑදීම/යාවත්කාලීන
router.post("/", requireAuth, async (req, res) => {
  try {
    const { role, companyName } = req.body;
    const safeRole = role === "employer" ? "employer" : "student"; // admin කිසිවිටක නොවේ

    if (safeRole === "employer") {
      const normalizedCompanyName = typeof companyName === "string" ? companyName.trim() : "";
      if (!normalizedCompanyName) {
        return res.status(400).json({ message: "Company name is required for employer accounts." });
      }
    }

    const existing = await Profile.findOne({ userId: req.user.id });
    if (existing) return res.json(existing); // role නැවත වෙනස් කළ නොහැක

    const profile = await Profile.create({
      userId: req.user.id,
      email: req.user.email,
      role: safeRole,
      companyName: safeRole === "employer" ? companyName?.trim() : undefined,
    });
    res.status(201).json(profile);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

export default router;