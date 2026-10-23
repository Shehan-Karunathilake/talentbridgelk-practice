import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { supabase } from "../lib/supabase";
import { apiFetch } from "../lib/api";
import { useTitle } from "../lib/useTitle";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";

function Login() {
  useTitle("Sign in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("student");
  const [companyName, setCompanyName] = useState("");
  const [isRegister, setIsRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);

    const { error } = isRegister
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setBusy(false);
      return toast.error(error.message);
    }

    try {
      if (isRegister) {
        await apiFetch("/api/profile", {
          method: "POST",
          body: JSON.stringify({ role, companyName }),
        });
      }
      const profile = await apiFetch("/api/profile/me");
      toast.success(isRegister ? "Account created!" : "Welcome back!");
      navigate(profile.role === "employer" ? "/employer" : profile.role === "admin" ? "/admin" : "/jobs");
    } catch {
      navigate("/jobs");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <Card className="p-8">
        <h1 className="text-2xl font-bold">{isRegister ? "Create your account" : "Welcome back"}</h1>
        <p className="text-muted text-sm mt-1 mb-6">
          {isRegister ? "Join TalentBridge to find internships and jobs." : "Sign in to continue."}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input id="email" label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input
            id="password"
            label="Password (min 6 characters)"
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          {isRegister && (
            <>
              <div>
                <label htmlFor="role" className="block text-sm font-medium text-muted mb-1.5">I am a</label>
                <select
                  id="role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg bg-surface-2 border border-border text-text"
                >
                  <option value="student">Student / Job seeker</option>
                  <option value="employer">Employer</option>
                </select>
              </div>
              {role === "employer" && (
                <Input id="company" label="Company name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
              )}
            </>
          )}

          <Button className="w-full" disabled={busy}>
            {busy ? "Please wait..." : isRegister ? "Register" : "Sign in"}
          </Button>
        </form>

        <button type="button" onClick={() => setIsRegister(!isRegister)} className="mt-5 text-sm text-brand-400 hover:underline">
          {isRegister ? "Have an account? Sign in" : "New here? Create an account"}
        </button>
      </Card>
    </div>
  );
}

export default Login;