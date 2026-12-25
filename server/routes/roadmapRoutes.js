import { Router } from "express";
import Job from "../models/Job.js";
import Profile from "../models/Profile.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { learningResources } from "../data/roadmap.js";

const router = Router();

// Preserve the first display spelling, but compare normalized skill names.
function skillsByKey(skills) {
  const result = new Map();
  for (const value of Array.isArray(skills) ? skills : []) {
    if (typeof value !== "string") continue;
    const skill = value.trim().replace(/\s+/g, " ");
    const key = skill.toLowerCase();
    if (key && !result.has(key)) result.set(key, skill);
  }
  return result;
}

function resourceFor(key) {
  return Object.hasOwn(learningResources, key) ? learningResources[key] : null;
}

router.get("/summary/all", requireAuth, requireRole("student"), async (req, res) => {
  try {
    const profile = await Profile.findOne({ userId: req.user.id, role: "student" });
    if (!profile) return res.status(404).json({ message: "Student profile not found" });
    const mine = skillsByKey(profile.skills);
    const jobs = await Job.find({ isOpen: true }, "skills");
    const demand = new Map();
    let jobsWithSkills = 0;

    for (const job of jobs) {
      const required = skillsByKey(job.skills);
      if (required.size) jobsWithSkills++;
      for (const [key, skill] of required) {
        if (mine.has(key)) continue;
        if (!demand.has(key)) demand.set(key, { skill, jobsRequiring: 0, resource: resourceFor(key) });
        demand.get(key).jobsRequiring++;
      }
    }

    const missing = [...demand.values()].sort((a, b) =>
      b.jobsRequiring - a.jobsRequiring || a.skill.toLowerCase().localeCompare(b.skill.toLowerCase())
    );
    res.json({ mySkills: [...mine.values()], totalJobs: jobs.length, jobsWithSkills, missing });
  } catch {
    res.status(503).json({ message: "Could not load your roadmap. Try again." });
  }
});

router.get("/:jobId", requireAuth, requireRole("student"), async (req, res) => {
  if (!/^[a-f0-9]{24}$/i.test(req.params.jobId || "")) {
    return res.status(400).json({ message: "Invalid job ID" });
  }
  try {
    const job = await Job.findById(req.params.jobId);
    if (!job) return res.status(404).json({ message: "Job not found" });
    const profile = await Profile.findOne({ userId: req.user.id, role: "student" });
    if (!profile) return res.status(404).json({ message: "Student profile not found" });
    const mine = skillsByKey(profile.skills);
    const required = skillsByKey(job.skills);
    const matched = [];
    const missing = [];
    for (const [key, skill] of required) {
      if (mine.has(key)) matched.push(skill);
      else missing.push({ skill, resource: resourceFor(key) });
    }
    res.json({
      matchPercent: required.size ? Math.round(100 * matched.length / required.size) : null,
      matched,
      missing,
    });
  } catch {
    res.status(503).json({ message: "Could not calculate your skill match. Try again." });
  }
});

export default router;
