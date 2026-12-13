import { Router } from "express";
import Application from "../models/Application.js";
import Job from "../models/Job.js";
import Profile from "../models/Profile.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { sendEmail } from "../utils/email.js";

const router = Router();

// Notifications are best-effort: a delivery/lookup failure must not undo an application.
async function notifyApplication(user, job) {
  try {
    await sendEmail(
      user.email,
      `Application received: ${job.title}`,
      `Hi,\n\nYour application for "${job.title}" at ${job.company} has been received.\nYou can track its status in your TalentBridge dashboard.\n\nGood luck!\nTalentBridge LK`
    );
  } catch {
    console.warn("Student application notification failed");
  }
  try {
    const employer = await Profile.findOne({ userId: job.postedBy });
    if (employer?.email) {
      await sendEmail(
        employer.email,
        `New applicant: ${job.title}`,
        `A new student (${user.email}) applied for "${job.title}".\nOpen your Employer Dashboard to review.\n\nTalentBridge LK`
      );
    }
  } catch {
    console.warn("Employer application notification failed");
  }
}

// Only authenticated users with a verified Student profile may apply.
router.post("/", requireAuth, requireRole("student"), async (req, res) => {
  try {
    const { jobId } = req.body || {};
    if (typeof jobId !== "string" || !/^[a-fA-F0-9]{24}$/.test(jobId)) {
      return res.status(400).json({ message: "Invalid job ID" });
    }

    const profile = await Profile.findOne({ userId: req.user.id, role: "student" });
    if (!profile) {
      return res.status(403).json({ message: "Student profile required" });
    }
    if (typeof profile.cvUrl !== "string" || !profile.cvUrl.trim()) {
      return res.status(400).json({
        message: "Please upload your CV in My Profile before applying",
      });
    }

    const job = await Job.findById(jobId);
    if (!job || !job.isOpen) {
      return res.status(404).json({ message: "This job is not available" });
    }

    // Identity and CV are derived from the authenticated account, not request fields.
    // The existing unique (job, studentId) index protects against duplicate writes.
    const application = await Application.create({
      job: jobId,
      studentId: req.user.id,
      studentEmail: req.user.email,
      resumeLink: profile.cvUrl,
    });

    res.status(201).json(application);
    void notifyApplication(req.user, job);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "You already applied for this job" });
    }
    return res.status(500).json({ message: "Could not submit application. Try again." });
  }
});

// Students can retrieve only their own applications.
router.get("/me", requireAuth, requireRole("student"), async (req, res) => {
  try {
    const applications = await Application.find({ studentId: req.user.id })
      .populate("job")
      .sort({ createdAt: -1 });
    res.json(applications);
  } catch {
    res.status(500).json({ message: "Could not load applications. Try again." });
  }
});

export default router;
