import { Router } from "express";
import Job from "../models/Job.js";
import Profile from "../models/Profile.js";
import { requireAuth } from "../middleware/auth.js";
import { learningResources } from "../data/roadmap.js";

const router = Router();

// සියලු jobs අනුව: ඔබට නැති skills (ඉල්ලුම අනුව පිළිවෙළට)
// වැදගත්: මෙය "/:jobId" route එකට ඉහළින් තිබිය යුතුයි
router.get("/summary/all", requireAuth, async (req, res) => {
  try {
    const profile = await Profile.findOne({ userId: req.user.id });
    const mine = (profile?.skills || []).map((s) => s.toLowerCase());

    const jobs = await Job.find({ isOpen: true });
    const demand = {}; // skill -> jobs කීයක ඉල්ලනවාද

    for (const job of jobs) {
      for (const skill of job.skills) {
        const key = skill.toLowerCase();
        if (!mine.includes(key)) {
          demand[key] = demand[key] || { skill, count: 0 };
          demand[key].count += 1;
        }
      }
    }

    const missing = Object.entries(demand)
      .map(([key, v]) => ({
        skill: v.skill,
        jobsRequiring: v.count,
        resource: learningResources[key] || null,
      }))
      .sort((a, b) => b.jobsRequiring - a.jobsRequiring);

    res.json({
      mySkills: profile?.skills || [],
      totalJobs: jobs.length,
      missing,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// එක job එකකට අදාළ skill gap
router.get("/:jobId", requireAuth, async (req, res) => {
  try {
    const job = await Job.findById(req.params.jobId);
    if (!job) return res.status(404).json({ message: "Job not found" });

    const profile = await Profile.findOne({ userId: req.user.id });
    const mine = (profile?.skills || []).map((s) => s.toLowerCase());

    const matched = [];
    const missing = [];

    for (const skill of job.skills) {
      if (mine.includes(skill.toLowerCase())) {
        matched.push(skill);
      } else {
        missing.push({
          skill,
          resource: learningResources[skill.toLowerCase()] || null,
        });
      }
    }

    const total = job.skills.length;
    const matchPercent = total ? Math.round((matched.length / total) * 100) : 100;

    res.json({ matchPercent, matched, missing });
  } catch {
    res.status(400).json({ message: "Invalid job id" });
  }
});

export default router;