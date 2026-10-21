import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/useAuth";

function Profile() {
  const { user } = useAuth();

  const [form, setForm] = useState({
    name: "",
    degree: "",
    university: "",
    skills: "",
  });
  const [cvUrl, setCvUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");

  // Profile දත්ත ගැනීම
  useEffect(() => {
    const load = async () => {
      try {
        const p = await apiFetch("/api/profile/me");
        setForm({
          name: p.name || "",
          degree: p.degree || "",
          university: p.university || "",
          skills: (p.skills || []).join(", "),
        });
        setCvUrl(p.cvUrl || "");
      } catch (err) {
        setMessage(err.message);
      }
    };
    load();
  }, []);

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const parseSkills = () =>
    form.skills
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  // Profile සුරැකීම
  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/api/profile/me", {
        method: "PUT",
        body: JSON.stringify({ ...form, skills: parseSkills() }),
      });
      setMessage("Profile saved ✔");
    } catch (err) {
      setMessage(err.message);
    }
  };

  // CV upload
  const handleCvUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.type !== "application/pdf") {
      return setMessage("Only PDF files are allowed");
    }
    if (file.size > 2 * 1024 * 1024) {
      return setMessage("File must be under 2MB");
    }

    try {
      setUploading(true);
      setMessage("");

      const path = `${user.id}/cv.pdf`;
      const { error } = await supabase.storage
        .from("cvs")
        .upload(path, file, { upsert: true });
      if (error) throw error;

      const { data } = supabase.storage.from("cvs").getPublicUrl(path);
      const url = `${data.publicUrl}?t=${Date.now()}`; // cache නොවීමට

      await apiFetch("/api/profile/me", {
        method: "PUT",
        body: JSON.stringify({ ...form, skills: parseSkills(), cvUrl: url }),
      });

      setCvUrl(url);
      setMessage("CV uploaded ✔");
    } catch (err) {
      setMessage(err.message);
    } finally {
      setUploading(false);
    }
  };

  const input = "w-full p-3 rounded text-gray-900 bg-white";

  return (
    <form onSubmit={handleSubmit} className="max-w-lg mx-auto p-6 space-y-4">
      <h1 className="text-3xl font-bold">My Profile</h1>

      <input name="name" placeholder="Full name" value={form.name} onChange={handleChange} className={input} />
      <input name="degree" placeholder="Degree (e.g. BSE)" value={form.degree} onChange={handleChange} className={input} />
      <input name="university" placeholder="University" value={form.university} onChange={handleChange} className={input} />
      <input name="skills" placeholder="Skills (comma separated) e.g. HTML, CSS" value={form.skills} onChange={handleChange} className={input} />

      <div className="bg-slate-800 rounded-xl p-4">
        <p className="font-semibold mb-2">CV (PDF, max 2MB)</p>
        <input
          type="file"
          accept="application/pdf"
          onChange={handleCvUpload}
          disabled={uploading}
        />
        {uploading && <p className="text-sm mt-2">Uploading...</p>}
        {cvUrl && (
          <a
            href={cvUrl}
            target="_blank"
            rel="noreferrer"
            className="block mt-2 text-purple-300 underline"
          >
            View my CV
          </a>
        )}
      </div>

      <button className="bg-purple-700 hover:bg-purple-800 px-6 py-3 rounded-full font-semibold">
        Save
      </button>

      {message && <p className="text-yellow-300">{message}</p>}
    </form>
  );
}

export default Profile;