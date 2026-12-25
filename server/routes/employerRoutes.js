import { deleteJob } from "../utils/jobWrites.js";
import { Router } from "express";
import { ownedCvPath, signCv } from "../utils/cvStorage.js";
import Job from "../models/Job.js";
import Application from "../models/Application.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { sendEmail } from "../utils/email.js";

const router = Router();

// මෙම file එකේ සියලු routes වලට login + role පරීක්ෂාව
router.use(requireAuth, requireRole("employer", "admin"));

function jobFields(body, partial = false) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const fields = {};
  for (const key of Object.keys(body)) {
    const value = body[key];
    if (["title", "company", "location"].includes(key)) {
      if (typeof value !== "string" || !value.trim() || value.trim().length > 150) return null;
      fields[key] = value.trim();
    } else if (key === "type" && ["internship", "job", "part-time"].includes(value)) {
      fields.type = value;
    } else if (key === "workMode" && ["","On-site","Hybrid","Remote"].includes(value)) {
      fields.workMode = value;
    } else if (key === "category" && ["","Frontend","Backend","Full stack","Mobile","Data","Machine learning","DevOps","Design","QA","Security","Other"].includes(value)) {
      fields.category = value;
    } else if (key === "stipend" && Number.isFinite(value) && value >= 0) {
      fields.stipend = value;
    } else if (key === "skills" && Array.isArray(value)) {
      if (value.length > 50 || value.some(skill => typeof skill !== "string" || !skill.trim() || skill.trim().length > 100)) return null;
      fields.skills = [...new Set(value.map(skill => skill.trim()))];
    } else {
      return null;
    }
  }
  if (!partial && !(fields.title && fields.company && fields.location && fields.type)) return null;
  return Object.keys(fields).length ? fields : null;
}

router.post("/jobs", async (req, res) => {
  const fields = jobFields(req.body);
  if (!fields) return res.status(400).json({ message: "Check job details, skills and stipend." });
  try {
    const job = await Job.create({ ...fields, postedBy: req.user.id });
    return res.status(201).json(job);
  } catch {
    return res.status(500).json({ message: "Could not post job." });
  }
});

// Closing is separate from editing. Neither operation can transfer ownership.
async function changeJob(req, res, close) {
  const id = req.params.id;
  if (!/^[a-f0-9]{24}$/i.test(id)) return res.status(400).json({ message: "Invalid job ID" });
  const fields = close ? { isOpen: false } : jobFields(req.body, true);
  if (!fields) return res.status(400).json({ message: "Invalid job changes." });
  try {
    const job = await Job.findOneAndUpdate(
      { _id: id, postedBy: req.user.id, isOpen: true },
      { $set: fields },
      { returnDocument: "after", runValidators: true }
    );
    if (!job) return res.status(404).json({ message: "Open job not found. Refresh your jobs." });
    return res.json(job);
  } catch {
    return res.status(500).json({ message: "Could not update job." });
  }
}

router.patch("/jobs/:id", (req, res) => changeJob(req, res, false));
router.patch("/jobs/:id/close", (req, res) => changeJob(req, res, true));

// මගේ jobs
router.get("/jobs", async (req, res) => {
  try {
    const jobs = await Job.find({ postedBy: req.user.id }).sort({ createdAt: -1 });
    res.json(jobs);
  } catch {
    res.status(503).json({ message: "Could not load your jobs. Try again." });
  }
});

// එක job එකක applicants (තමන්ගේ job එකක් නම් පමණයි)
router.get("/jobs/:id/applications", async (req, res) => {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id || "")) return res.status(400).json({ message: "Invalid job ID" });
  try {
    const job = await Job.findOne({ _id: req.params.id, postedBy: req.user.id });
    if (!job) return res.status(404).json({ message: "Job not found" });

    const applications = await Application.find(
      { job: job._id }, "_id studentEmail status createdAt studentId resumeLink"
    ).sort({ createdAt: -1 }).lean();
    res.json(applications.map(app => ({
      _id: app._id, studentEmail: app.studentEmail, status: app.status, createdAt: app.createdAt,
      hasCv: req.role === "employer" && Boolean(ownedCvPath(app.resumeLink, app.studentId)),
    })));
  } catch {
    res.status(503).json({ message: "Could not load applicants. Try again." });
  }
});

// Only the owner of the vacancy may access a submitted CV. Admin role alone grants no access.
router.get("/applications/:id/cv", requireRole("employer"), async (req, res) => {
  res.set("Cache-Control", "no-store");
  if (!/^[a-fA-F0-9]{24}$/.test(req.params.id)) {
    return res.status(400).json({ message: "Invalid application ID" });
  }
  try {
    const application = await Application.findById(req.params.id);
    if (!application) return res.status(404).json({ message: "Application not found" });
    const job = await Job.findOne({ _id: application.job, postedBy: req.user.id });
    if (!job) return res.status(404).json({ message: "Application not found" });
    if (!ownedCvPath(application.resumeLink, application.studentId)) {
      return res.status(404).json({ message: "Submitted CV unavailable. Contact support." });
    }
    res.json({ url: await signCv(application.resumeLink, application.studentId) });
  } catch {
    res.status(503).json({ message: "Could not open submitted CV. Try again." });
  }
});

// තමන්ගේ job එකක් මකන්න (applications සමඟ)
router.delete("/jobs/:id", (req, res) => deleteJob(req, res, "owner"));

// Existing applicants can still be reviewed after a vacancy closes.
router.patch("/applications/:id/status", async (req, res) => {
  const { id } = req.params;
  const status = req.body?.status;
  if (!/^[a-f0-9]{24}$/i.test(id) || !["shortlisted", "accepted", "rejected"].includes(status)) {
    return res.status(400).json({ message: "Invalid application ID or status." });
  }
  try {
    const current = await Application.findById(id);
    if (!current) return res.status(404).json({ message: "Application not found" });
    const job = await Job.findOne({ _id: current.job, postedBy: req.user.id });
    if (!job) return res.status(404).json({ message: "Application not found" });
    const allowed = current.status === "pending" ? ["shortlisted", "rejected"]
      : current.status === "shortlisted" ? ["accepted", "rejected"] : [];
    if (!allowed.includes(status)) {
      return res.status(409).json({ message: "Invalid status change. Refresh applicants." });
    }
    // Only one reviewer can change this version of the decision.
    const updated = await Application.findOneAndUpdate(
      { _id: id, job: current.job, status: current.status },
      { $set: { status } },
      { returnDocument: "after", runValidators: true }
    );
    if (!updated) return res.status(409).json({ message: "Application changed. Refresh applicants." });

    if (updated.studentEmail) {
      void Promise.resolve().then(() => sendEmail(
        updated.studentEmail,
        `Application update: ${job.title}`,
        `Your application for "${job.title}" is now ${status.toUpperCase()}.\n\nTalentBridge LK`
      )).catch(() => console.warn("Application notification failed"));
    }
    return res.json({ _id: updated._id, status: updated.status });
  } catch {
    return res.status(500).json({ message: "Could not update application." });
  }
});

export default router;
