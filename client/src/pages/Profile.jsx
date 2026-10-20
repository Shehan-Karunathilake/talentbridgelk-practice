import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";

function Profile() {
  const [form, setForm] = useState({ name: "", degree: "", university: "", skills: "" });
  const [message, setMessage] = useState("");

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
      } catch (err) {
        setMessage(err.message);
      }
    };
    load();
  }, []);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/api/profile/me", {
        method: "PUT",
        body: JSON.stringify({
          ...form,
          skills: form.skills.split(",").map((s) => s.trim()).filter(Boolean),
        }),
      });
      setMessage("Profile saved ✔");
    } catch (err) {
      setMessage(err.message);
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
      <button className="bg-purple-700 hover:bg-purple-800 px-6 py-3 rounded-full font-semibold">Save</button>
      {message && <p className="text-yellow-300">{message}</p>}
    </form>
  );
}

export default Profile;