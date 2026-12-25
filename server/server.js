import dns from "node:dns";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { validateEnvironment } from "./config/env.js";

async function startServer() {
  // Load environment variables.
  const result = dotenv.config({
    path: fileURLToPath(new URL("./.env", import.meta.url)),
    quiet: true,
    override: false,
  });

  // Allow process-level environment variables for Docker.
  if (result.error && result.error.code !== "ENOENT") {
    console.error(
      "Could not read server environment configuration."
    );

    process.exit(1);
  }

  // Existing host workflow defaults to Atlas. Docker explicitly sets the mode.
  process.env.DB_MODE ??= "cloud";

  // Validate environment before initializing the application.
  let config;

  try {
    config = validateEnvironment();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }

  console.log(`Environment configuration validated (${process.env.DB_MODE} database mode)`);

  // Use Docker DNS for local service discovery; preserve the Atlas SRV setup.
  if (process.env.DB_MODE === "cloud") dns.setServers(["8.8.8.8", "1.1.1.1"]);

  // Load modules only after environment validation.
  const { default: express } = await import("express");
  const { default: cors } = await import("cors");

  const { connectDB, checkLocalDB } = await import("./config/db.js");
  const { default: Job } = await import("./models/Job.js");

  const { default: applicationRoutes } =
    await import("./routes/applicationRoutes.js");

  const { default: profileRoutes } =
    await import("./routes/profileRoutes.js");

  const { default: employerRoutes } =
    await import("./routes/employerRoutes.js");

  const { default: roadmapRoutes } =
    await import("./routes/roadmapRoutes.js");

  const { default: adminRoutes } =
    await import("./routes/adminRoutes.js");

  const app = express();

  // Middleware
  app.use(cors());
  app.use(express.json());

  // API health endpoint
  app.get("/", async (req, res) => {
    if (process.env.DB_MODE === "local") {
      try {
        await checkLocalDB();
      } catch {
        return res.status(503).json({ message: "Local database unavailable" });
      }
    }
    res.json({
      message: "TalentBridge API is running",
    });
  });

  // Retrieve open jobs with search and filtering.
  app.get("/api/jobs", async (req, res) => {
    try {
      const { type, location, search, page, workMode, category, sort } = req.query;
      // Treat all filters as bounded scalar values, never as MongoDB operators.
      if ([type, location, search, page, workMode, category, sort].some(value => value !== undefined && typeof value !== "string") ||
          (type && !["internship", "job", "part-time"].includes(type)) ||
          (workMode && !["On-site","Hybrid","Remote"].includes(workMode)) ||
          (category && !["Frontend","Backend","Full stack","Mobile","Data","Machine learning","DevOps","Design","QA","Security","Other"].includes(category)) ||
          (sort && !["latest","oldest","stipend"].includes(sort)) ||
          (location && location.length > 100) || (search && search.length > 100) ||
          (page !== undefined && (!/^[1-9][0-9]{0,2}$/.test(page) || Number(page) > 200))) {
        return res.status(400).json({ message: "Invalid job filters or page." });
      }
      const filter = { isOpen: true };
      if (type) filter.type = type;
      if (workMode) filter.workMode = workMode;
      if (category) filter.category = category;
      if (location?.trim()) filter.location = location.trim();
      if (search?.trim()) {
        // Search for literal text, not a user-provided regular expression.
        const literal = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        filter.title = { $regex: literal, $options: "i" };
      }

      const pageNumber = Number(page || 1);
      const pageSize = 24;
      const fields = "_id title company location type workMode category stipend skills isOpen createdAt";
      const jobs = await Job.find(filter, fields)
        .sort(sort === "stipend" ? { stipend: -1, _id: -1 } : sort === "oldest" ? { createdAt: 1, _id: 1 } : { createdAt: -1, _id: -1 })
        .skip(page === undefined ? 0 : (pageNumber - 1) * pageSize)
        .limit(page === undefined ? 100 : pageSize + 1)
        .maxTimeMS(5000)
        .lean();
      // Keep the original array contract for existing clients without a page.
      if (page === undefined) return res.json(jobs);
      res.json({ jobs: jobs.slice(0, pageSize), page: pageNumber, hasMore: jobs.length > pageSize && pageNumber < 200 });
    } catch {
      res.status(503).json({ message: "Could not load jobs. Try again." });
    }
  });

  // Retrieve a single job.
  app.get("/api/jobs/:id", async (req, res) => {
    if (!/^[a-f0-9]{24}$/i.test(req.params.id || "")) {
      return res.status(400).json({ message: "Invalid job ID" });
    }
    try {
      const job = await Job.findById(req.params.id, "_id title company location type workMode category stipend skills isOpen createdAt")
        .maxTimeMS(5000).lean();
      if (!job) return res.status(404).json({ message: "Job not found" });
      res.json(job);
    } catch {
      res.status(503).json({ message: "Could not load job details. Try again." });
    }
  });

  // Application routes
  app.use("/api/applications", applicationRoutes);

  // Student profile routes
  app.use("/api/profile", profileRoutes);

  // Employer management routes
  app.use("/api/employer", employerRoutes);

  // Career roadmap routes
  app.use("/api/roadmap", roadmapRoutes);

  // Administrator routes
  app.use("/api/admin", adminRoutes);

  // Connect to MongoDB before accepting requests.
  await connectDB();

  // Start backend server.
  const server = app.listen(config.port, () => {
    console.log(
      `Server running on http://localhost:${config.port}`
    );
  });

  // Handle server startup errors safely.
  server.on("error", () => {
    console.error("Server could not listen. Check PORT.");
    process.exit(1);
  });
}

// Initialize the application.
startServer().catch(() => {
  console.error(
    "Server startup failed. Check configuration and dependencies."
  );

  process.exit(1);
});