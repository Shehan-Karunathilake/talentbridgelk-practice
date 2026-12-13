import { Router } from "express";
import Profile from "../models/Profile.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// මගේ profile (role සමඟ)
router.get("/me", requireAuth, async (req, res) => {
  try {
    const profile = await Profile.findOne({ userId: req.user.id });
    res.json(profile || { userId: req.user.id, role: "student" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Register වූ පසු profile සෑදීම
router.post("/", requireAuth, async (req, res) => {
  try {
    const { role, companyName } = req.body;
    const safeRole = role === "employer" ? "employer" : "student"; // admin කිසිවිටක නොවේ

    const existing = await Profile.findOne({ userId: req.user.id });
    if (existing) return res.json(existing); // role නැවත වෙනස් කළ නොහැක

    const profile = await Profile.create({
      userId: req.user.id,
      email: req.user.email,
      role: safeRole,
      companyName: safeRole === "employer" ? companyName : undefined,
    });
    res.status(201).json(profile);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// මගේ profile යාවත්කාලීන (role වෙනස් කළ නොහැක)
router.put("/me", requireAuth, async (req, res) => {
  try {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({ message: "Invalid profile data" });
    }

    const update = {};
    for (const field of ["name", "degree", "university"]) {
      if (!Object.hasOwn(body, field)) continue;
      if (typeof body[field] !== "string" || !body[field].trim()) {
        return res.status(400).json({ message: `${field} must not be empty` });
      }
      update[field] = body[field].trim();
    }
    if (Object.hasOwn(body, "skills")) {
      if (!Array.isArray(body.skills) || body.skills.some((s) => typeof s !== "string")) {
        return res.status(400).json({ message: "Skills must be an array of strings" });
      }
      update.skills = [...new Set(body.skills.map((s) => s.trim()).filter(Boolean))];
    }
    if (Object.hasOwn(body, "cvUrl")) {
      if (typeof body.cvUrl !== "string" || !body.cvUrl.trim()) {
        return res.status(400).json({ message: "Invalid CV URL" });
      }
      // Existing public CV flow retained until the private-storage migration.
      update.cvUrl = body.cvUrl.trim();
    }
    if (!Object.keys(update).length) {
      return res.status(400).json({ message: "No editable profile fields supplied" });
    }
    update.email = req.user.email;

    // Only update an existing student profile; never create a role on edit.
    const profile = await Profile.findOneAndUpdate(
      { userId: req.user.id, role: "student" },
      { $set: update },
      { new: true, runValidators: true }
    );
    if (!profile) {
      return res.status(404).json({ message: "Student profile not found" });
    }
    res.json(profile);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Saved jobs ලැයිස්තුව
router.get("/saved", requireAuth, async (req, res) => {
  try {
    const profile = await Profile.findOne({ userId: req.user.id }).populate("savedJobs");
    res.json(profile?.savedJobs || []);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Save / unsave (toggle)
router.post("/saved/:jobId", requireAuth, async (req, res) => {
  try {
    let profile = await Profile.findOne({ userId: req.user.id });
    if (!profile) {
      profile = await Profile.create({ userId: req.user.id, email: req.user.email });
    }

    const id = req.params.jobId;
    const exists = profile.savedJobs.some((j) => j.toString() === id);

    if (exists) profile.savedJobs.pull(id);
    else profile.savedJobs.push(id);

    await profile.save();
    res.json({ saved: !exists });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

export default router;