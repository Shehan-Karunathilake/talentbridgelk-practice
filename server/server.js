import dns from "node:dns";
dns.setServers(["8.8.8.8", "1.1.1.1"]);

import "dotenv/config";
import applicationRoutes from "./routes/applicationRoutes.js";
import express from "express";
import cors from "cors";
import { connectDB } from "./config/db.js";
import Job from "./models/Job.js";
import profileRoutes from "./routes/profileRoutes.js";
import employerRoutes from "./routes/employerRoutes.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "TalentBridge API is running" });
});

// සියලු jobs (search සහ filter සමඟ)
app.get("/api/jobs", async (req, res) => {
  try {
    const { type, location, search } = req.query;
    const filter = { isOpen: true };
    if (type) filter.type = type;
    if (location) filter.location = location;
    if (search) filter.title = { $regex: search, $options: "i" };

    const jobs = await Job.find(filter).sort({ createdAt: -1 });
    res.json(jobs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.get("/api/jobs/:id", async (req, res) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ message: "Job not found" });
    res.json(job);
  } catch (error) {
    res.status(400).json({ message: "Invalid job id" });
  }
});

app.use("/api/applications", applicationRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/employer", employerRoutes);

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
});