import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FileText } from "lucide-react";
import { apiFetch } from "../lib/api";
import { readWithDeadline } from "../lib/remoteData";
import { openCv } from "../lib/openCv";
import { useAuth } from "../context/useAuth";
import { useTitle } from "../lib/useTitle";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";

function Profile() {
  useTitle("My Profile");
  const { user } = useAuth();
  return user ? <ProfileForm key={user.id} user={user} /> : null;
}

function ProfileForm({ user }) {

  const [form, setForm] = useState({ name: "", degree: "", university: "", skills: "" });
  const [hasCv, setHasCv] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadState, setLoadState] = useState("loading");
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const busy = saving || uploading || loadState !== "ready";

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const p = await readWithDeadline(signal => apiFetch("/api/profile/me", { signal }), controller.signal);
        if (controller.signal.aborted) return;
        if (!p?._id || p.userId !== user.id || p.role !== "student") {
          throw new Error("Student profile not available. Please contact support if this continues.");
        }
        setForm({
          name: p.name || "",
          degree: p.degree || "",
          university: p.university || "",
          skills: (Array.isArray(p.skills) ? p.skills : []).join(", "),
        });
        setHasCv(Boolean(p.cvUrl));
        setLoadState("ready");
      } catch (err) {
        if (controller.signal.aborted) return;
        setLoadError(err.message || "Could not load profile");
        setLoadState("error");
      }
    };
    load();
    return () => controller.abort();
  }, [user.id, attempt]);

  const retry = () => {
    setLoadState("loading");
    setLoadError("");
    setAttempt((n) => n + 1);
  };

  const handleChange = (e) => setForm((previous) => ({ ...previous, [e.target.name]: e.target.value }));

  const parseSkills = () => form.skills.split(",").map((s) => s.trim()).filter(Boolean);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (![form.name, form.degree, form.university].every((value) => value.trim())) {
      return toast.error("Please enter your name, degree and university");
    }
    if ([form.name, form.degree, form.university].some(value => value.trim().length > 150)) {
      return toast.error("Profile fields must be 150 characters or fewer");
    }
    const skills = parseSkills();
    if (skills.length > 50 || skills.some(skill => skill.length > 100)) {
      return toast.error("Use up to 50 skills, each at most 100 characters");
    }
    try {
      setSaving(true);
      await apiFetch("/api/profile/me", {
        method: "PUT",
        body: JSON.stringify({ name: form.name.trim(), degree: form.degree.trim(), university: form.university.trim(), skills }),
      });
      toast.success("Profile saved!");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCvUpload = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (busy) return;
    if (!file) return;

    if (file.type !== "application/pdf") return toast.error("Only PDF files are allowed");
    if (!file.size || file.size > 2 * 1024 * 1024) return toast.error("Choose a non-empty PDF no larger than 2MB");

    const toastId = toast.loading("Uploading CV...");
    try {
      setUploading(true);

      await apiFetch("/api/profile/me/cv", {
        method: "POST",
        headers: { "Content-Type": "application/pdf" },
        body: file,
      });
      setHasCv(true);
      toast.success("CV uploaded!", { id: toastId });
    } catch (err) {
      toast.error(err.message, { id: toastId });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="wrap page profile">
      <h1 className="text-3xl font-bold">My <em>profile</em></h1>
      <p className="text-muted mt-1 mb-6">Your skills help us match you with the right jobs.</p>

      {loadState === "loading" && <Card><p role="status">Loading your profile...</p></Card>}
      {loadState === "error" && (
        <Card className="space-y-3">
          <p role="alert" className="text-danger">{loadError}</p>
          <Button type="button" onClick={retry}>Try again</Button>
        </Card>
      )}
      {loadState === "ready" && (
      <form onSubmit={handleSubmit} className="profile-grid">
        <Card className="space-y-4">
          <h2>Education & skills</h2>
          <Input id="name" name="name" label="Full name" maxLength={150} value={form.name} onChange={handleChange} disabled={busy} required />
          <Input id="degree" name="degree" label="Degree (e.g. BSE)" maxLength={150} value={form.degree} onChange={handleChange} disabled={busy} required />
          <Input id="university" name="university" label="University" maxLength={150} value={form.university} onChange={handleChange} disabled={busy} required />
          <Input
            id="skills"
            name="skills"
            label="Skills (comma separated)"
            placeholder="HTML, CSS, JavaScript"
            value={form.skills}
            onChange={handleChange}
            disabled={busy}
          />
          <div className="flex flex-wrap gap-2">{[...new Set(parseSkills())].slice(0,50).map(s=><span className="skill-tag" key={s}>{s}</span>)}</div>
          <Button type="submit" disabled={busy}>{saving ? "Saving..." : "Save profile"}</Button>
        </Card>

        <Card>
          <p className="font-semibold flex items-center gap-2 mb-1">
            <FileText size={18} className="text-brand-400" /> CV
          </p>
          <p className="text-sm text-muted mb-3">Private CV · PDF only, max 2MB. Required before applying.</p>

          <label htmlFor="cv-file" className="block text-sm font-medium mb-2">Choose PDF</label>
          <input id="cv-file" type="file" accept="application/pdf" onChange={handleCvUpload} disabled={busy}
            className="block w-full min-w-0 text-sm text-muted file:mr-3 file:px-3 file:py-2 file:rounded-lg file:bg-surface-2 file:text-text file:border file:border-border disabled:opacity-50" />
          {uploading && <p role="status" className="text-sm text-muted mt-2">Uploading...</p>}

          {hasCv && (
            <button type="button" disabled={busy} onClick={() => openCv("/api/profile/me/cv")} className="block mt-3 text-sm text-brand-400 hover:underline">
              View my CV →
            </button>
          )}
        </Card>


      </form>
      )}
    </div>
  );
}

export default Profile;