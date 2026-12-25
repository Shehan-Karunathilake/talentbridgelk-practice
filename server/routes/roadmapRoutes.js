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

// Personalized results are ranked before pagination, not just within a public page.
router.get("/recommendations", requireAuth, requireRole("student"), async (req, res) => {
  res.set?.("Cache-Control", "private, no-store");
  const { type, location, search, workMode, category, page = "1", minMatch = "1" } = req.query || {};
  if ([type, location, search, workMode, category, page, minMatch].some(v => v !== undefined && typeof v !== "string") ||
      (type && !["internship", "job", "part-time"].includes(type)) ||
      (workMode && !["On-site", "Hybrid", "Remote"].includes(workMode)) ||
      (category && !["Frontend","Backend","Full stack","Mobile","Data","Machine learning","DevOps","Design","QA","Security","Other"].includes(category)) ||
      (location && location.length > 100) || (search && search.length > 100) ||
      !/^[1-9][0-9]{0,2}$/.test(page) || Number(page) > 200 ||
      !/^(?:0|[1-9][0-9]?|100)$/.test(minMatch)) {
    return res.status(400).json({ message: "Invalid recommendation filters." });
  }
  try {
    const profile = await Profile.findOne({ userId: req.user.id, role: "student" });
    if (!profile) return res.status(404).json({ message: "Student profile not found" });
    const mine = skillsByKey(profile.skills);
    const filter = { isOpen: true };
    if (type) filter.type = type;
    if (workMode) filter.workMode = workMode;
    if (category) filter.category = category;
    if (location?.trim()) filter.location = location.trim();
    if (search?.trim()) filter.title = { $regex: search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    const fields = "_id title company location type workMode category stipend skills isOpen createdAt";
    const jobs = await Job.find(filter, fields).limit(5001).maxTimeMS(5000).lean();
    if (jobs.length > 5000) return res.status(422).json({ message: "Too many listings. Narrow your filters to rank jobs." });
    const ranked = jobs.map(job => {
      const required = skillsByKey(job.skills);
      const matched = [], missing = [];
      for (const [key, skill] of required) (mine.has(key) ? matched : missing).push(skill);
      return { ...job, matchPercent: required.size ? Math.round(100 * matched.length / required.size) : null, matched, missing };
    }).filter(job => job.matchPercent !== null && job.matchPercent >= Number(minMatch));
    ranked.sort((a, b) => b.matchPercent - a.matchPercent || Number(new Date(b.createdAt || 0)) - Number(new Date(a.createdAt || 0)) || String(b._id).localeCompare(String(a._id)));
    const offset = (Number(page) - 1) * 24;
    res.json({ jobs: ranked.slice(offset, offset + 24), page: Number(page), hasMore: ranked.length > offset + 24 && Number(page) < 200, hasProfileSkills: mine.size > 0 });
  } catch {
    res.status(503).json({ message: "Could not load recommendations. Try again." });
  }
});

router.get("/summary/all", requireAuth, requireRole("student"), async (req, res) => {
  try {
    const profile = await Profile.findOne({ userId: req.user.id, role: "student" });
    if (!profile) return res.status(404).json({ message: "Student profile not found" });
    const mine = skillsByKey(profile.skills);
    const category = req.query?.category;
    if (category !== undefined && !["Frontend","Backend","Full stack","Mobile","Data","Machine learning","DevOps","Design","QA","Security","Other"].includes(category)) {
      return res.status(400).json({ message: "Invalid career category" });
    }
    const jobs = await Job.find(category ? { isOpen: true, category } : { isOpen: true }, "skills");
    const demand = new Map();
    let jobsWithSkills = 0;
    const covered = new Map();

    for (const job of jobs) {
      const required = skillsByKey(job.skills);
      if (required.size) jobsWithSkills++;
      for (const [key, skill] of required) {
        if (mine.has(key)) {
          if (!covered.has(key)) covered.set(key, { skill, jobsRequiring: 0 });
          covered.get(key).jobsRequiring++;
          continue;
        }
        if (!demand.has(key)) demand.set(key, { skill, jobsRequiring: 0, resource: resourceFor(key) });
        demand.get(key).jobsRequiring++;
      }
    }

    const missing = [...demand.values()].sort((a, b) =>
      b.jobsRequiring - a.jobsRequiring || a.skill.toLowerCase().localeCompare(b.skill.toLowerCase())
    );
    res.set?.("Cache-Control", "private, no-store");
    res.json({ mySkills: [...mine.values()], totalJobs: jobs.length, jobsWithSkills, matched: [...covered.values()], missing });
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
      jobTitle: job.title,
      matchPercent: required.size ? Math.round(100 * matched.length / required.size) : null,
      matched,
      missing,
    });
  } catch {
    res.status(503).json({ message: "Could not calculate your skill match. Try again." });
  }
});

export default router;
