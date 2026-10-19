import dns from "node:dns";
dns.setServers(["8.8.8.8", "1.1.1.1"]);

import "dotenv/config";
import mongoose from "mongoose";
import Job from "./models/Job.js";

await mongoose.connect(process.env.MONGO_URI);
await Job.deleteMany({});
await Job.insertMany([
  { title: "Frontend Developer Intern", company: "AT Digital", location: "Colombo", type: "internship", stipend: 50000, skills: ["HTML", "CSS", "React"] },
  { title: "Data Analyst Intern", company: "ABC Ltd", location: "Kandy", type: "internship", stipend: 45000, skills: ["Python", "Excel"] },
  { title: "DevOps Engineer", company: "XYZ", location: "Colombo", type: "job", stipend: 120000, skills: ["Docker", "Linux"] },
]);
console.log("Seeded ✅");
await mongoose.disconnect();