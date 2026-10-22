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
    const { name, degree, university, skills, cvUrl } = req.body;

    const update = {
      name,
      degree,
      university,
      skills: Array.isArray(skills) ? skills : [],
      email: req.user.email,
    };
    if (cvUrl) update.cvUrl = cvUrl; // CV upload කළ විට පමණක්

    const profile = await Profile.findOneAndUpdate(
      { userId: req.user.id },
      { $set: update, $setOnInsert: { role: "student" } },
      { new: true, upsert: true, runValidators: true }
    );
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