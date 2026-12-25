import { withOpenJob } from "../utils/jobWrites.js";
import { Router, raw } from "express";
import { CV_LIMIT, isPdfBuffer, ownedCvPath, signCv, uploadCv } from "../utils/cvStorage.js";
import Profile from "../models/Profile.js";
import { requireIdentity, requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

// Lookup is available even before onboarding is completed.
router.get("/me", requireIdentity, async (req, res) => {
  try {
    const profile = await Profile.findOne({ userId: req.user.id });
    if (!profile) {
      return res.json({ userId: req.user.id, role: null, profileRequired: true });
    }
    if (!["student", "employer", "admin"].includes(profile.role)) {
      return res.status(403).json({ message: "Invalid account role. Contact support." });
    }
    res.json(profile);
  } catch {
    res.status(503).json({ message: "Profile service unavailable. Try again." });
  }
});

// Idempotent setup: existing profiles and roles are never overwritten.
router.post("/", requireIdentity, async (req, res) => {
  try {
    const existing = await Profile.findOne({ userId: req.user.id });
    if (existing) return res.json(existing);

    const { role, companyName } = req.body || {};
    if (!["student", "employer"].includes(role)) {
      return res.status(400).json({ message: "Choose Student or Employer" });
    }
    if (role === "employer" &&
        (typeof companyName !== "string" || !companyName.trim() || companyName.trim().length > 150)) {
      return res.status(400).json({ message: "Enter a company name (1–150 characters)" });
    }
    const profile = await Profile.create({
      userId: req.user.id,
      email: req.user.email,
      role,
      ...(role === "employer" ? { companyName: companyName.trim() } : {}),
    });
    res.status(201).json(profile);
  } catch (error) {
    // Concurrent setup requests: the unique userId index selects one winner.
    if (error.code === 11000) {
      try {
        const existing = await Profile.findOne({ userId: req.user.id });
        if (existing) return res.json(existing);
      } catch { /* Return a retryable error below. */ }
    }
    res.status(503).json({ message: "Account setup could not be completed. Try again." });
  }
});

// මගේ profile යාවත්කාලීන (role වෙනස් කළ නොහැක)
router.put("/me", requireAuth, requireRole("student"), async (req, res) => {
  try {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({ message: "Invalid profile data" });
    }

    const update = {};
    for (const field of ["name", "degree", "university"]) {
      if (!Object.hasOwn(body, field)) continue;
      if (typeof body[field] !== "string" || !body[field].trim() || body[field].trim().length > 150) {
        return res.status(400).json({ message: `${field} must contain 1–150 characters` });
      }
      update[field] = body[field].trim();
    }
    if (Object.hasOwn(body, "skills")) {
      if (!Array.isArray(body.skills) || body.skills.length > 50 || body.skills.some((s) => typeof s !== "string" || s.trim().length > 100)) {
        return res.status(400).json({ message: "Provide up to 50 skills, each at most 100 characters" });
      }
      update.skills = [...new Set(body.skills.map((s) => s.trim()).filter(Boolean))];
    }
    if (Object.hasOwn(body, "cvUrl")) {
      return res.status(400).json({ message: "Use the secure CV upload endpoint" });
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
  } catch {
    res.status(503).json({ message: "Could not save your profile. Try again." });
  }
});

// Receive raw PDF bytes only after authentication and role checks.
router.post("/me/cv", requireAuth, requireRole("student"), (req, res, next) => {
  if (!req.is("application/pdf")) return res.status(415).json({ message: "Only PDF files are allowed" });
  raw({ type: "application/pdf", limit: CV_LIMIT })(req, res, (error) => {
    if (error) return res.status(error.status === 413 ? 413 : 400).json({ message: "Invalid PDF or file exceeds 2MB" });
    next();
  });
}, async (req, res) => {
  if (!isPdfBuffer(req.body)) return res.status(400).json({ message: "Choose a valid PDF (maximum 2MB)" });
  try {
    const existing = await Profile.findOne({ userId: req.user.id, role: "student" });
    if (!existing) return res.status(404).json({ message: "Student profile not found" });
    const path = await uploadCv(req.user.id, req.body);
    const profile = await Profile.findOneAndUpdate(
      { userId: req.user.id, role: "student" },
      { $set: { cvUrl: path } },
      { new: true, runValidators: true }
    );
    if (!profile) return res.status(404).json({ message: "Student profile not found" });
    // Do not delete the previous file: existing applications may reference it.
    res.status(201).json({ hasCv: true });
  } catch {
    res.status(503).json({ message: "CV upload could not be completed. Try again." });
  }
});

router.get("/me/cv", requireAuth, requireRole("student"), async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    const profile = await Profile.findOne({ userId: req.user.id, role: "student" });
    if (!ownedCvPath(profile?.cvUrl, req.user.id)) {
      return res.status(404).json({ message: "CV unavailable. Please upload your PDF again." });
    }
    res.json({ url: await signCv(profile.cvUrl, req.user.id) });
  } catch {
    res.status(503).json({ message: "Could not open CV. Try again or upload a new PDF." });
  }
});

// Existing saved-job functionality; no implicit profile creation.
router.get("/saved", requireAuth, requireRole("student"), async (req, res) => {
  try {
    const profile = await Profile.findOne({ userId: req.user.id, role: "student" }).populate("savedJobs");
    if (!profile) return res.status(404).json({ message: "Student profile not found" });
    const jobs = new Map();
    for (const job of profile.savedJobs || []) {
      if (job?._id) jobs.set(String(job._id), job);
    }
    res.json([...jobs.values()]);
  } catch {
    res.status(500).json({ message: "Could not load saved jobs" });
  }
});

router.post("/saved/:jobId", requireAuth, requireRole("student"), async (req, res) => {
  const id = req.params.jobId;
  if (typeof id !== "string" || !/^[a-f0-9]{24}$/i.test(id)) {
    return res.status(400).json({ message: "Invalid job ID" });
  }
  try {
    const student = { userId: req.user.id, role: "student" };
    // Allow removal even after the vacancy closes.
    const removed = await Profile.updateOne(
      { ...student, savedJobs: id },
      { $pull: { savedJobs: id } }
    );
    if (removed.matchedCount) return res.json({ saved: false });

    const result = await withOpenJob(id, (session) =>
      Profile.updateOne(student, { $addToSet: { savedJobs: id } }, { session })
    );
    if (!result) return res.status(404).json({ message: "This job is not available" });
    if (!result.matchedCount) return res.status(404).json({ message: "Student profile not found" });
    return res.json({ saved: true });
  } catch {
    return res.status(500).json({ message: "Could not update saved jobs" });
  }
});

// Explicit desired state: a retry must not accidentally undo the original action.
router.put("/saved/:jobId", requireAuth, requireRole("student"), async (req, res) => {
  const id = req.params.jobId;
  if (typeof id !== "string" || !/^[a-f0-9]{24}$/i.test(id)) {
    return res.status(400).json({ message: "Invalid job ID" });
  }
  if (typeof req.body?.saved !== "boolean") {
    return res.status(400).json({ message: "Provide a boolean saved state" });
  }
  const student = { userId: req.user.id, role: "student" };
  try {
    const result = req.body.saved
      ? await withOpenJob(id, (session) =>
          Profile.updateOne(student, { $addToSet: { savedJobs: id } }, { session }))
      : await Profile.updateOne(student, { $pull: { savedJobs: id } });
    if (!result) return res.status(404).json({ message: "This job is not available" });
    if (!result.matchedCount) return res.status(404).json({ message: "Student profile not found" });
    res.json({ saved: req.body.saved });
  } catch {
    res.status(503).json({ message: "Could not update saved jobs. Try again." });
  }
});

export default router;
