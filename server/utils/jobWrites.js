import Job from "../models/Job.js";
import Profile from "../models/Profile.js";
import Application from "../models/Application.js";

// All writes share the session. Never delete a student's stored CV here.
export async function deleteJob(req, res, scope) {
  const id = req.params.id;
  if (typeof id !== "string" || !/^[a-f0-9]{24}$/i.test(id)) {
    return res.status(400).json({ message: "Invalid job ID" });
  }
  const filter = { _id: id };
  if (scope === "owner" && ["employer", "admin"].includes(req.role) && req.user?.id) {
    filter.postedBy = req.user.id;
  } else if (scope !== "admin" || req.role !== "admin") {
    return res.status(403).json({ message: "Forbidden" });
  }

  try {
    const deleted = await Job.db.transaction(async (session) => {
      const job = await Job.findOneAndDelete(filter, { session });
      if (!job) return false;
      await Application.deleteMany({ job: job._id }, { session });
      await Profile.updateMany(
        { savedJobs: job._id },
        { $pull: { savedJobs: job._id } },
        { session }
      );
      return true;
    });
    if (!deleted) return res.status(404).json({ message: "Job not found" });
    return res.json({ message: "Job deleted" });
  } catch {
    return res.status(500).json({ message: "Could not delete job. Refresh and try again." });
  }
}

// A real write to the job serializes new references with concurrent deletes.
// Keep the public job timestamp unchanged. Only run database work in callback.
export function withOpenJob(id, write) {
  return Job.db.transaction(async (session) => {
    const result = await Job.updateOne(
      { _id: id, isOpen: true },
      { $inc: { __v: 1 } },
      { session, timestamps: false }
    );
    if (result.matchedCount !== 1) return null;
    return write(session);
  });
}
