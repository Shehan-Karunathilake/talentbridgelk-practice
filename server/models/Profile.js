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
  },
  { timestamps: true }
);

export default mongoose.model("Profile", profileSchema);