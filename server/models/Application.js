import mongoose from "mongoose";

const applicationSchema = new mongoose.Schema(
  {
    job:          { type: mongoose.Schema.Types.ObjectId, ref: "Job", required: true },
    studentId:    { type: String, required: true },   // Supabase user id
    studentEmail: { type: String },
    resumeLink:   { type: String },                   // Apply කළ වේලාවේ CV link එක
    status: {
      type: String,
      enum: ["pending", "shortlisted", "rejected", "accepted"],
      default: "pending",
    },
  },
  { timestamps: true }
);

// එකම job එකට එකම student දෙවරක් apply කළ නොහැක
applicationSchema.index({ job: 1, studentId: 1 }, { unique: true });

// Support the existing list/history/cleanup queries.
applicationSchema.index({ studentId: 1, createdAt: -1 });
applicationSchema.index({ job: 1, createdAt: -1 });

export default mongoose.model("Application", applicationSchema);