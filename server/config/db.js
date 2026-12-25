import mongoose from "mongoose";
import { assertLocalTopology } from "./databaseMode.js";

export async function checkLocalDB() {
  if (mongoose.connection.readyState !== 1) throw new Error("Database unavailable");
  const db = mongoose.connection.db;
  assertLocalTopology(await db.admin().command({ hello: 1 }, { timeoutMS: 3000 }), db.databaseName);
  await db.collection("jobs").findOne({}, { projection: { _id: 1 }, timeoutMS: 3000 });
}

export const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI, process.env.DB_MODE === "local" ? { serverSelectionTimeoutMS: 15000 } : {});
    if (process.env.DB_MODE === "local") {
      await checkLocalDB();
    }

    console.log("MongoDB connected ✅");
  } catch {
    await mongoose.disconnect().catch(() => {});
    console.error(
      "MongoDB connection failed. Check database configuration and network access."
    );

    process.exit(1);
  }
};