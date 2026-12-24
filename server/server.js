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

  // Validate environment before initializing the application.
  let config;

  try {
    config = validateEnvironment();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }

  console.log("Environment configuration validated");

  // Preserve existing DNS configuration.
  dns.setServers(["8.8.8.8", "1.1.1.1"]);

  // Load modules only after environment validation.
  const { default: express } = await import("express");
  const { default: cors } = await import("cors");

  const { connectDB } = await import("./config/db.js");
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
  app.get("/", (req, res) => {
    res.json({
      message: "TalentBridge API is running",
    });
  });

  // Retrieve open jobs with search and filtering.
  app.get("/api/jobs", async (req, res) => {
    try {
      const { type, location, search } = req.query;

      const filter = {
        isOpen: true,
      };

      if (type) filter.type = type;

      if (location) filter.location = location;

      if (search) {
        filter.title = {
          $regex: search,
          $options: "i",
        };
      }

      const jobs = await Job.find(filter).sort({
        createdAt: -1,
      });

      res.json(jobs);
    } catch {
      res.status(500).json({
        message: "Could not load jobs. Try again.",
      });
    }
  });

  // Retrieve a single job.
  app.get("/api/jobs/:id", async (req, res) => {
    try {
      const job = await Job.findById(req.params.id);

      if (!job) {
        return res.status(404).json({
          message: "Job not found",
        });
      }

      res.json(job);
    } catch {
      res.status(400).json({
        message: "Invalid job id",
      });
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