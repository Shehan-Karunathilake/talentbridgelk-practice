import mongoose from "mongoose";

const profileSchema = new mongoose.Schema(
  {
    userId:      { type: String, required: true, unique: true }, // Supabase user id
    email:       String,
    role:        { type: String, enum: ["student", "employer", "admin"], default: "student" },
    companyName: String, // employers සඳහා
    name:       String,
    degree:     String,
    university: String,
    skills:     [String],
    cvUrl:      String,
    savedJobs:  [{ type: mongoose.Schema.Types.ObjectId, ref: "Job" }],
  },
  { timestamps: true }
);

// Support the existing list/history/cleanup queries.
profileSchema.index({ savedJobs: 1 });

export default mongoose.model("Profile", profileSchema);