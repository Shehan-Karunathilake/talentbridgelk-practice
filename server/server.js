import dns from "node:dns";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { validateEnvironment } from "./config/env.js";

const app = express();
let connectDB;
let disconnectDB;
let checkLocalDB;
let config;
let initializationError;
let previewMode = false;

app.use(async (req, res, next) => {
  await initialization;
  if (initializationError) {
    return res.status(503).json({ message: "Service initialization failed. Try again." });
  }

  if (previewMode) {
    const publicPath = req.path === "/" ||
      req.path === "/api/jobs" ||
      /^\/api\/jobs\/[^/]+$/.test(req.path);
    if (!publicPath || !["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      return res.status(403).json({ message: "This endpoint is unavailable in restricted preview mode." });
    }
  }

  if (req.method === "OPTIONS") return next();
  next();
});

async function initializeApplication() {
  // Load environment variables.
  const result = dotenv.config({
    path: fileURLToPath(new URL("./.env", import.meta.url)),
    quiet: true,
    override: false,
  });

  // Allow process-level environment variables for Docker.
  if (result.error && result.error.code !== "ENOENT") {
    console.error("Could not read server environment configuration.");
    throw new Error("Could not read server environment configuration.");
  }

  // Existing host workflow defaults to Atlas. Docker explicitly sets the mode.
  process.env.DB_MODE ??= "cloud";

  // Validate environment before initializing the application.
  try {
    config = validateEnvironment();
  } catch (error) {
    console.error(error.message);
    throw error;
  }

  previewMode = config.previewMode;
  console.log(`Environment configuration validated (${process.env.DB_MODE} database mode)`);

  // Vercel must use its platform resolver for Atlas SRV lookups.
  if (process.env.DB_MODE === "cloud" && process.env.VERCEL !== "1") {
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
  }

  app.use(cors(previewMode ? { methods: ["GET", "HEAD"] } : undefined));
  app.use(express.json());
  app.use(async (req, res, next) => {
    try {
      await connectDB();
      next();
    } catch {
      res.status(503).json({ message: "Service temporarily unavailable. Try again." });
    }
  });

  // Load only public data modules in preview; protected modules initialize Supabase clients.
  ({ connectDB, disconnectDB, checkLocalDB } = await import("./config/db.js"));
  const { default: Job } = await import("./models/Job.js");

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

  if (!previewMode) {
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

    app.use("/api/applications", applicationRoutes);
    app.use("/api/profile", profileRoutes);
    app.use("/api/employer", employerRoutes);
    app.use("/api/roadmap", roadmapRoutes);
    app.use("/api/admin", adminRoutes);
  }
}

const initialization = initializeApplication().catch((error) => {
  initializationError = error;
  console.error("Server initialization failed. Check configuration and dependencies.");
});
await initialization;

async function startServer() {
  await initialization;
  if (initializationError) {
    process.exitCode = 1;
    return;
  }

  try {
    await connectDB();
  } catch {
    process.exitCode = 1;
    return;
  }

  const server = app.listen(config.port, () => {
    console.log(`Server running on http://localhost:${config.port}`);
  });

  server.on("error", async () => {
    console.error("Server could not listen. Check PORT.");
    try {
      await disconnectDB();
    } catch {
      console.error("MongoDB cleanup failed after a server startup error.");
    }
    process.exitCode = 1;
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startServer().catch(() => {
    console.error("Server startup failed. Check configuration and dependencies.");
    process.exitCode = 1;
  });
}

export default app;