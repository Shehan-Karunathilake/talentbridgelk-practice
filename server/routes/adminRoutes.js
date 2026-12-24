import { deleteJob } from "../utils/jobWrites.js";
import { Router } from "express";
import Job from "../models/Job.js";
import Profile from "../models/Profile.js";
import Application from "../models/Application.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth, requireRole("admin"));

// සංඛ්‍යාලේඛන
router.get("/stats", async (req, res) => {
  const [users, jobs, applications] = await Promise.all([
    Profile.countDocuments(),
    Job.countDocuments(),
    Application.countDocuments(),
  ]);
  res.json({ users, jobs, applications });
});

// සියලු jobs (ක්‍රියාත්මක/නැති)
router.get("/jobs", async (req, res) => {
  res.json(await Job.find().sort({ createdAt: -1 }));
});

// Job එකක් මකන්න (fake/expired)
router.delete("/jobs/:id", (req, res) => deleteJob(req, res, "admin"));

// සියලු users
router.get("/users", async (req, res) => {
  res.json(await Profile.find().sort({ createdAt: -1 }));
});

export default router;