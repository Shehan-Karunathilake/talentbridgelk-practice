import express from "express";
import cors from "cors";

const app = express();

app.use(cors());           // React වෙතින් ඉල්ලීම් වලට ඉඩ දෙනවා
app.use(express.json());   // ඉල්ලීමේ JSON දත්ත කියවන්න

// පළමු route එක
app.get("/", (req, res) => {
  res.json({ message: "TalentBridge API is running" });
});

// Jobs route එක (දැනට සරල දත්ත; පසුව MongoDB එකෙන්)
const jobs = [
  { id: 1, title: "Frontend Developer Intern", company: "AT Digital", location: "Colombo", type: "internship" },
  { id: 2, title: "Data Analyst Intern", company: "ABC Ltd", location: "Kandy", type: "internship" },
  { id: 3, title: "DevOps Engineer", company: "XYZ", location: "Colombo", type: "job" },
];

app.get("/api/jobs", (req, res) => {
  res.json(jobs);
});

const PORT = 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});