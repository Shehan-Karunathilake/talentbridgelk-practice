import { Router } from "express";
import Application from "../models/Application.js";
import Job from "../models/Job.js";
import Profile from "../models/Profile.js";
import { requireAuth } from "../middleware/auth.js";
import { sendEmail } from "../utils/email.js";

const router = Router();

// Apply කිරීම
router.post("/", requireAuth, async (req, res) => {
  try {
    const { jobId } = req.body;

    // CV තිබේදැයි පරීක්ෂාව (Activity Diagram: Validate Profile)
    const profile = await Profile.findOne({ userId: req.user.id });
    if (!profile?.cvUrl) {
      return res.status(400).json({
        message: "Please upload your CV in My Profile before applying",
      });
    }

    const job = await Job.findById(jobId);
    if (!job || !job.isOpen) {
      return res.status(404).json({ message: "This job is not available" });
    }

    const application = await Application.create({
      job: jobId,
      studentId: req.user.id,
      studentEmail: req.user.email,
      resumeLink: profile.cvUrl,
    });

    // Student ට confirmation email
    sendEmail(
      req.user.email,
      `Application received: ${job.title}`,
      `Hi,\n\nYour application for "${job.title}" at ${job.company} has been received.\nYou can track its status in your TalentBridge dashboard.\n\nGood luck!\nTalentBridge LK`
    );

    // Employer ට දැනුම්දීම
    const employer = await Profile.findOne({ userId: job.postedBy });
    if (employer?.email) {
      sendEmail(
        employer.email,
        `New applicant: ${job.title}`,
        `A new student (${req.user.email}) applied for "${job.title}".\nOpen your Employer Dashboard to review.\n\nTalentBridge LK`
      );
    }

    res.status(201).json(application);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "You already applied for this job" });
    }
    res.status(400).json({ message: error.message });
  }
});

// මගේ applications
router.get("/me", requireAuth, async (req, res) => {
  try {
    const applications = await Application.find({ studentId: req.user.id })
      .populate("job")
      .sort({ createdAt: -1 });
    res.json(applications);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;