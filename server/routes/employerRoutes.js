import { Router } from "express";
import { ownedCvPath, signCv } from "../utils/cvStorage.js";
import Job from "../models/Job.js";
import Application from "../models/Application.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { sendEmail } from "../utils/email.js";

const router = Router();

// මෙම file එකේ සියලු routes වලට login + role පරීක්ෂාව
router.use(requireAuth, requireRole("employer", "admin"));

// Job එකක් post කිරීම
router.post("/jobs", async (req, res) => {
  try {
    const { title, company, location, type, stipend, skills } = req.body;
    const job = await Job.create({
      title,
      company,
      location,
      type,
      stipend,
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
  try {
    const jobs = await Job.find({ postedBy: req.user.id }).sort({ createdAt: -1 });
    res.json(jobs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// එක job එකක applicants (තමන්ගේ job එකක් නම් පමණයි)
router.get("/jobs/:id/applications", async (req, res) => {
  try {
    const job = await Job.findOne({ _id: req.params.id, postedBy: req.user.id });
    if (!job) return res.status(404).json({ message: "Job not found" });

    const applications = await Application.find({ job: job._id }).sort({ createdAt: -1 });
    res.json(applications);
  } catch {
    res.status(400).json({ message: "Invalid job id" });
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

    // Student ට email (අසාර්ථක වුවත් ප්‍රධාන ක්‍රියාවලිය නොකඩේ)
    sendEmail(
      application.studentEmail,
      `Application update: ${application.job.title}`,
      `Hi,\n\nYour application for "${application.job.title}" is now: ${status.toUpperCase()}.\n\nTalentBridge LK`
    );

    res.json(application);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

export default router;