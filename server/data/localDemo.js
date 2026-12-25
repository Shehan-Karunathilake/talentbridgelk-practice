import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import Job from "../models/Job.js";
import { assertLocalTarget, assertLocalTopology } from "../config/databaseMode.js";

// Fixed namespace IDs ensure retries and concurrent seeding cannot duplicate
// demo records. No user identities, CVs, profiles or applications are created.
const examples = [
  ["frontend", "Frontend Developer Intern", "Demo Pixel Studio", "Colombo", "internship", "Hybrid", "Frontend", 35000, ["HTML", "CSS", "JavaScript", "React", "Accessibility"]],
  ["data", "Data Analyst Intern", "Demo Insight Labs", "Kandy", "internship", "On-site", "Data", 40000, ["Python", "SQL", "Excel", "Power BI", "Statistics"]],
  ["security", "Junior Security Analyst", "Demo Secure Systems", "Colombo", "job", "Hybrid", "Security", 80000, ["Linux", "Networking", "SIEM", "Incident Response"]],
  ["mobile", "Mobile Developer Intern", "Demo App Works", "Galle", "internship", "Remote", "Mobile", 45000, ["Dart", "Flutter", "REST APIs", "Firebase"]],
  ["devops", "DevOps Engineer", "Demo Cloud Works", "Colombo", "job", "Hybrid", "DevOps", 90000, ["Docker", "Linux", "Git", "Kubernetes", "CI/CD"]],
  ["ml", "Machine Learning Intern", "Demo Model Lab", "Kandy", "internship", "Remote", "Machine learning", 50000, ["Python", "Pandas", "Scikit-learn", "NumPy"]],
  ["qa", "QA Automation Intern", "Demo Quality Lab", "Kurunegala", "internship", "On-site", "QA", 30000, ["Playwright", "JavaScript", "API Testing", "Test Design"]],
  ["backend", "Backend Developer", "Demo Server Studio", "Colombo", "job", "Remote", "Backend", 75000, ["Node.js", "Express", "MongoDB", "REST APIs", "Git"]],
];

export function demoJobs() {
  return examples.map(([key, title, company, location, type, workMode, category, stipend, skills]) => ({
    _id: createHash("sha256").update(`talentbridge-feature17-demo-v1:${key}`).digest("hex").slice(0, 24),
    title, company, location, type, workMode, category, stipend, skills: [...skills], isOpen: true,
  }));
}

export async function seedJobs(model = Job) {
  let inserted = 0;
  for (const record of demoJobs()) {
    const { _id, ...fields } = record;
    const now = new Date();
    // Validate the model without creating or modifying any record.
    await new model(record).validate();
    try {
      const result = await model.updateOne(
        { _id },
        { $setOnInsert: { ...fields, createdAt: now, updatedAt: now } },
        { upsert: true, runValidators: true, timestamps: false, setDefaultsOnInsert: true },
      );
      inserted += result.upsertedCount || 0;
    } catch (error) {
      // A simultaneous seed can win the unique _id race. Never hide other errors.
      if (error?.code !== 11000 || !await model.exists({ _id })) throw error;
    }
  }
  return { inserted, existing: examples.length - inserted };
}

export async function verifyTransaction(connection) {
  const db = connection.db;
  const id = randomUUID();
  const collection = db.collection("feature17_transaction_probe");
  const session = await connection.startSession();
  try {
    session.startTransaction();
    await collection.insertOne({ _id: id, purpose: "rollback-check" }, { session });
    const within = await collection.findOne({ _id: id }, { session });
    if (!within) throw new Error("Transaction could not read its own write");
    await session.abortTransaction();
    if (await collection.findOne({ _id: id })) throw new Error("Transaction rollback failed");
  } finally {
    if (session.inTransaction()) await session.abortTransaction();
    await session.endSession();
  }
}

async function main() {
  const operation = process.argv[2];
  if (process.argv.length !== 3 || !["--seed", "--verify"].includes(operation)) {
    throw new Error("Explicit --seed or --verify required");
  }
  // Read only the mounted runtime configuration. An external MONGO_URI cannot
  // override it. Compose DB_MODE and the file must both explicitly select local.
  const env = dotenv.parse(readFileSync(fileURLToPath(new URL("../.env", import.meta.url))));
  assertLocalTarget(process.env.DB_MODE, env.MONGO_URI);
  assertLocalTarget(env.DB_MODE, env.MONGO_URI);
  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 10000, autoIndex: false, autoCreate: false });
  try {
    const conn = mongoose.connection;
    const db = conn.db;
    assertLocalTopology(await db.admin().command({ hello: 1 }), db.databaseName);
    await db.collection("jobs").findOne({}, { projection: { _id: 1 }, maxTimeMS: 5000 });
    if (operation === "--seed") {
      const result = await seedJobs();
      console.log(`Local demo seed: ${result.inserted} inserted, ${result.existing} already present. No existing records overwritten.`);
    } else {
      await verifyTransaction(conn);
      console.log("Verified local replica identity, authenticated read and transaction rollback.");
      const present = await Job.countDocuments({ _id: { $in: demoJobs().map(job => job._id) } });
      console.log(`Demo jobs present: ${present}/${examples.length}`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(async () => {
    await mongoose.disconnect().catch(() => {});
    console.error("Local database operation failed. Run only in the configured local backend; check readiness and secret files.");
    process.exitCode = 1;
  });
}
