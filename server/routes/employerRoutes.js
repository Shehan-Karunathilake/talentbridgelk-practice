import { Router } from "express";
import Job from "../models/Job.js";
import Application from "../models/Application.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth, requireRole("employer", "admin")); // මෙම file එකේ සියල්ලටම

// Job එකක් post කිරීම
router.post("/jobs", async (req, res) => {
  try {
    const { title, company, location, type, stipend, skills } = req.body;
    const job = await Job.create({
      title, company, location, type, stipend,
      skills: Array.isArray(skills) ? skills : [],
      postedBy: req.user.id,
    });
    res.status(201).json(job);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// මගේ jobs
router.get("/jobs", async (req, res) => {
  const jobs = await Job.find({ postedBy: req.user.id }).sort({ createdAt: -1 });
  res.json(jobs);
});

// එක job එකක applicants (තමන්ගේ job එකක් නම් පමණයි)
router.get("/jobs/:id/applications", async (req, res) => {
  try {
    const job = await Job.findOne({ _id: req.params.id, postedBy: req.user.id });
    if (!job) return res.status(404).json({ message: "Job not found" });

    const applications = await Application.find({ job: job._id }).sort({ createdAt: -1 });
    res.json(applications);
  } catch (error) {
    res.status(400).json({ message: "Invalid job id" });
  }
});

// Status වෙනස් කිරීම (shortlist / reject)
router.patch("/applications/:id/status", async (req, res) => {
  try {
    const { status } = req.body;
    const application = await Application.findById(req.params.id).populate("job");
    if (!application) return res.status(404).json({ message: "Application not found" });

    // ආරක්ෂාව: තමන්ගේ job එකක application එකක් පමණයි
    if (application.job.postedBy !== req.user.id) {
      return res.status(403).json({ message: "Not your job" });
    }

    application.status = status;
    await application.save(); // enum validation ස්වයංක්‍රීයව
    res.json(application);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// තමන්ගේ job එකක් මකන්න
router.delete("/jobs/:id", async (req, res) => {
  try {
    const job = await Job.findOneAndDelete({ _id: req.params.id, postedBy: req.user.id });
    if (!job) return res.status(404).json({ message: "Job not found" });
    await Application.deleteMany({ job: job._id });
    res.json({ message: "Job deleted" });
  } catch {
    res.status(400).json({ message: "Invalid job id" });
  }
});

export default router;