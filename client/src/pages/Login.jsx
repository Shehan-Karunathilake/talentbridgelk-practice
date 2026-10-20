import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { apiFetch } from "../lib/api";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isRegister, setIsRegister] = useState(false);
  const [message, setMessage] = useState("");
  const navigate = useNavigate();
  const [role, setRole] = useState("student");
  const [companyName, setCompanyName] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    if (isRegister && role === "employer" && !companyName.trim()) {
      return setMessage("Company name is required for employer accounts.");
    }

    try {
      const authResult = isRegister
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });

      if (authResult.error) return setMessage(authResult.error.message);

      let session = authResult.data?.session;
      if (isRegister && !session) {
        const signInResult = await supabase.auth.signInWithPassword({ email, password });
        if (signInResult.error) return setMessage(signInResult.error.message);
        session = signInResult.data?.session;
      }

      if (!session) {
        return setMessage("Please confirm your email before signing in.");
      }

      if (isRegister) {
        await apiFetch("/api/profile", {
          method: "POST",
          body: JSON.stringify({ role, companyName: companyName.trim() }),
        });
      }

      const profile = await apiFetch("/api/profile/me");
      navigate(profile.role === "employer" ? "/employer" : "/dashboard");
    } catch (error) {
      setMessage(error.message || "Unable to complete sign in.");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-sm mx-auto mt-16 space-y-4 p-6">
      <h1 className="text-2xl font-bold">{isRegister ? "Create account" : "Sign in"}</h1>

      <input
        type="email"
        required
        placeholder="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="w-full p-3 rounded text-gray-900 bg-white"
      />
      <input
        type="password"
        required
        minLength={6}
        placeholder="Password (min 6 characters)"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className="w-full p-3 rounded text-gray-900 bg-white"
      />

      {isRegister && (
        <>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full p-3 rounded text-gray-900 bg-white"
          >
            <option value="student">I'm a Student / Job seeker</option>
            <option value="employer">I'm an Employer</option>
          </select>
          {role === "employer" && (
            <input
              placeholder="Company name"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full p-3 rounded text-gray-900 bg-white"
            />
          )}
        </>
      )}

      <button className="w-full bg-purple-700 hover:bg-purple-800 py-3 rounded-full font-semibold">
        {isRegister ? "Register" : "Sign in"}
      </button>

      {message && <p className="text-sm text-yellow-300">{message}</p>}

      <button
        type="button"
        onClick={() => setIsRegister(!isRegister)}
        className="text-sm underline"
      >
        {isRegister ? "Have an account? Sign in" : "New here? Register"}
      </button>
    </form>
  );
}

export default Login;