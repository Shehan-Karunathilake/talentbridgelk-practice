import { useState, useEffect } from "react";

function App() {
  const [jobs, setJobs] = useState([]);

  useEffect(() => {
    fetch("http://localhost:5000/api/jobs")
      .then((res) => res.json())
      .then((data) => setJobs(data));
  }, []);

  return (
    <div className="min-h-screen bg-slate-900 text-white p-8">
      <h1 className="text-3xl font-bold mb-6">Jobs from my server</h1>
      {jobs.map((job) => (
        <div key={job._id} className="bg-white text-gray-900 p-4 rounded-lg mb-3">
          <h3 className="font-bold">{job.title}</h3>
          <p>{job.company} • {job.location}</p>
        </div>
      ))}
    </div>
  );
}

export default App;