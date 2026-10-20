import { Router } from "express";
import Application from "../models/Application.js";
import Job from "../models/Job.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// Apply කිරීම
router.post("/", requireAuth, async (req, res) => {
  try {
    const { jobId } = req.body;

    const job = await Job.findById(jobId);
    if (!job || !job.isOpen) {
      return res.status(404).json({ message: "This job is not available" });
    }

    const application = await Application.create({
      job: jobId,
      studentId: req.user.id,
      studentEmail: req.user.email,
    });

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