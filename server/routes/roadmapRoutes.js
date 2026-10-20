import { Router } from "express";
import Job from "../models/Job.js";
import Profile from "../models/Profile.js";
import { requireAuth } from "../middleware/auth.js";
import { learningResources } from "../data/roadmap.js";

const router = Router();

// job එකකට අදාළ skill gap
router.get("/:jobId", requireAuth, async (req, res) => {
  try {
    const job = await Job.findById(req.params.jobId);
    if (!job) return res.status(404).json({ message: "Job not found" });

    const profile = await Profile.findOne({ userId: req.user.id });
    const mine = (profile?.skills || []).map((s) => s.toLowerCase());

    const matched = [];
    const missing = [];

    for (const skill of job.skills) {
      if (mine.includes(skill.toLowerCase())) matched.push(skill);
      else {
        missing.push({
          skill,
          resource: learningResources[skill.toLowerCase()] || null,
        });
      }
    }

    const total = job.skills.length;
    const matchPercent = total ? Math.round((matched.length / total) * 100) : 100;

    res.json({ matchPercent, matched, missing });
  } catch (error) {
    res.status(400).json({ message: "Invalid job id" });
  }
});

export default router;