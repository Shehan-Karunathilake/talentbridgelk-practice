import mongoose from "mongoose";

const jobSchema = new mongoose.Schema(
  {
    title:    { type: String, required: true, trim: true },
    company:  { type: String, required: true },
    location: { type: String },
    type:     { type: String, enum: ["internship", "job", "part-time"], required: true },
    stipend:  { type: Number, min: 0 },
    skills:   [String],
    isOpen:   { type: Boolean, default: true },
    postedBy: { type: String },   // job එක දැමූ employer ගේ Supabase user id
  },
  { timestamps: true }
);

export default mongoose.model("Job", jobSchema);