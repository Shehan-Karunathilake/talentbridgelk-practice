import mongoose from "mongoose";
import { assertLocalTopology } from "./databaseMode.js";

export async function checkLocalDB() {
  if (mongoose.connection.readyState !== 1) throw new Error("Database unavailable");
  const db = mongoose.connection.db;
  assertLocalTopology(await db.admin().command({ hello: 1 }, { timeoutMS: 3000 }), db.databaseName);
  await db.collection("jobs").findOne({}, { projection: { _id: 1 }, timeoutMS: 3000 });
}

export const disconnectDB = () => mongoose.disconnect();

let connectionAttempt;

export const connectDB = async () => {
  if (!connectionAttempt && mongoose.connection.readyState === 1) return;

  if (!connectionAttempt) {
    connectionAttempt = (async () => {
      try {
        const previewOptions = process.env.PREVIEW_MODE === "true"
          ? { autoIndex: false, autoCreate: false }
          : {};
        await mongoose.connect(
          process.env.MONGO_URI,
          {
            ...(process.env.DB_MODE === "local" ? { serverSelectionTimeoutMS: 15000 } : {}),
            ...previewOptions,
          }
        );
        if (process.env.DB_MODE === "local") {
          await checkLocalDB();
        }

        console.log("MongoDB connected ✅");
      } catch (error) {
        try {
          await mongoose.disconnect();
        } catch {
          console.error("MongoDB cleanup failed after a connection error.");
        }
        console.error("MongoDB connection failed. Check database configuration and network access.");
        throw error;
      }
    })().finally(() => {
      connectionAttempt = undefined;
    });
  }

  return connectionAttempt;
};