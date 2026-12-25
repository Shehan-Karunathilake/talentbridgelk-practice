import { Eye, EyeOff, ArrowLeft, GraduationCap, Briefcase, ShieldCheck } from "lucide-react";
import Summit from "../components/Summit";
import { Link } from "react-router-dom";
import { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { destinationForRole } from "../lib/sessionLifecycle";
import toast from "react-hot-toast";
import { supabase } from "../lib/supabase";
import { apiFetch } from "../lib/api";
import { useAuth } from "../context/useAuth";
import { useTitle } from "../lib/useTitle";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";

function Login() {
  useTitle("Sign in");
  const { user, role, loading, profileStatus, profileError, refreshProfile, signOut: endSession, signingOut } = useAuth();
  const { state } = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accountRole, setAccountRole] = useState("student");
  const [companyName, setCompanyName] = useState("");
  const [isRegister, setIsRegister] = useState(false);
  const [showPassword,setShowPassword]=useState(false);
  const [audience,setAudience]=useState("Student");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const { data, error } = isRegister
        ? await supabase.auth.signUp({ email: email.trim(), password })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      setPassword("");
      if (!data.session) {
        setIsRegister(false);
        toast("Check your email if confirmation is required, then sign in.");
      }
      // AuthContext checks the authenticated user's actual profile next.
    } catch (error) {
      toast.error(error.message || "Authentication failed");
    } finally {
      setBusy(false);
    }
  }

  async function completeSetup(e) {
    e.preventDefault();
    if (busy || !user || profileStatus !== "missing") return;
    if (accountRole === "employer" && !companyName.trim()) {
      return toast.error("Enter your company name");
    }
    setBusy(true);
    try {
      await apiFetch("/api/profile", {
        method: "POST",
        body: JSON.stringify({ role: accountRole, companyName: companyName.trim() }),
      });
      toast.success("Account setup completed");
    } catch (error) {
      toast.error(error.message || "Account setup failed. Try again.");
    } finally {
      // Check again even after a failed response: the write may have succeeded.
      refreshProfile();
      setBusy(false);
    }
  }

  async function signOut() {
    try {
      if (!(await endSession())) return;
      setPassword("");
      setIsRegister(false);
      setAccountRole("student");
      setCompanyName("");
    } catch (error) {
      toast.error(error.message || "Could not sign out");
    }
  }

  if (user && profileStatus === "ready" && !busy) {
    const destination = destinationForRole(role, state?.from);
    return <Navigate to={destination} replace />;
  }

  return (
    <div className="wrap page auth">
      <Link className="back" to="/"><ArrowLeft size={16}/> Back to home</Link>
      <div className="auth-grid"><Card className="auth-form">
        {loading ? (
          <p className="text-muted" role="status">Checking your account...</p>
        ) : ["error", "expired"].includes(profileStatus) ? (
          <div className="space-y-4">
            <h1 className="text-2xl font-bold">{profileStatus === "expired" ? "Session expired" : "Could not load your account"}</h1>
            <p className="text-danger text-sm" role="alert">{profileError}</p>
            <Button type="button" className="w-full" disabled={signingOut} onClick={refreshProfile}>Try again</Button>
            {user && <Button type="button" variant="secondary" className="w-full" disabled={signingOut} onClick={signOut}>{signingOut ? "Signing out..." : "Sign out"}</Button>}
          </div>
        ) : user && profileStatus === "missing" ? (
          <>
            <h1 className="text-2xl font-bold">Complete your account</h1>
            <p className="text-muted text-sm mt-1 mb-6">
              You are signed in. Choose your account type to finish setup.
            </p>
            <form onSubmit={completeSetup} className="space-y-4">
              <div>
                <label htmlFor="role" className="block text-sm font-medium text-muted mb-1.5">I am a</label>
                <select id="role" value={accountRole} disabled={busy}
                  onChange={(e) => setAccountRole(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg bg-surface-2 border border-border text-text">
                  <option value="student">Student / Job seeker</option>
                  <option value="employer">Employer</option>
                </select>
              </div>
              {accountRole === "employer" && (
                <Input id="company" label="Company name" required maxLength={150}
                  disabled={busy} value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
              )}
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Completing setup..." : "Complete setup"}
              </Button>
              <Button type="button" variant="secondary" className="w-full" disabled={busy || signingOut} onClick={signOut}>{signingOut ? "Signing out..." : "Sign out"}</Button>
            </form>
          </>
        ) : user ? (
          <p className="text-muted" role="status">Finishing sign in...</p>
        ) : (
          <>
            <h1 className="text-2xl font-bold">{isRegister ? "Create your account" : "Welcome back"}</h1>
            <p className="text-muted text-sm mt-1 mb-6">
              {isRegister ? "Create your login first, then choose your account type." : "Your account determines which dashboard opens."}
            </p>
            <div className="switches" aria-label="Account type">
              {[[ "Student",GraduationCap],["Employer",Briefcase],["Admin",ShieldCheck]].slice(0,isRegister?2:3).map(([name,Icon])=>
                <button key={name} disabled={busy} type="button" aria-pressed={audience===name}
                  onClick={()=>{setAudience(name);setAccountRole(name==="Employer"?"employer":"student");}}><Icon size={15}/>{name}</button>)}
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input id="email" label="Email address" placeholder="you@example.com" type="email" required autoComplete="email"
                disabled={busy} value={email} onChange={(e) => setEmail(e.target.value)} />
              <div className="password"><Input id="password" label={isRegister?"Password (at least 6 characters)":"Password"} type={showPassword?"text":"password"} placeholder="Enter your password"
                required minLength={isRegister ? 6 : undefined}
                autoComplete={isRegister ? "new-password" : "current-password"}
                disabled={busy} value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" aria-label={showPassword?"Hide password":"Show password"} onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button>
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Please wait..." : isRegister ? "Register" : "Sign in"}
              </Button>
            </form>
            {audience==="Admin" ? <p className="text-sm text-muted mt-5">Use an existing administrator account.</p> : <button type="button" disabled={busy} onClick={() => {setShowPassword(false);setIsRegister(!isRegister);}}
              className="mt-5 text-sm text-brand-400 hover:underline">
              {isRegister ? "Have an account? Sign in" : "New here? Create an account"}
            </button>}
          </>
        )}
      </Card>
      <aside className="auth-art">
        <span className="eyebrow">TalentBridge LK</span>
        <h2>{audience==="Admin"?"Platform oversight":audience==="Employer"?"Find your next hire":"From campus to career"}</h2>
        <p>{audience==="Admin"?"Manage listings and review registered users with an existing administrator account.":audience==="Employer"?"Post opportunities, review CVs and manage hiring decisions.":"Compare your skills with open roles and follow a path built around your goals."}</p>
        <Summit/>
      </aside></div>
    </div>
  );
}

export default Login;
