import mongoose from "mongoose";

const jobSchema = new mongoose.Schema(
  {
    title:    { type: String, required: true, trim: true },
    company:  { type: String, required: true },
    location: { type: String },
    type:     { type: String, enum: ["internship", "job", "part-time"], required: true },
    workMode: { type: String, enum: ["","On-site","Hybrid","Remote"] },
    category: { type: String, enum: ["","Frontend","Backend","Full stack","Mobile","Data","Machine learning","DevOps","Design","QA","Security","Other"] },
    stipend:  { type: Number, min: 0 },
    skills:   [String],
    isOpen:   { type: Boolean, default: true },
    postedBy: { type: String },   // job එක දැමූ employer ගේ Supabase user id
  },
  { timestamps: true }
);

// Support the existing list/history/cleanup queries.
jobSchema.index({ isOpen: 1, createdAt: -1, _id: -1 });
jobSchema.index({ postedBy: 1, createdAt: -1 });

export default mongoose.model("Job", jobSchema);