import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isRegister, setIsRegister] = useState(false);
  const [message, setMessage] = useState("");
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault(); // form submit වී page refresh වීම නවත්වන්න
    setMessage("");

    const { error } = isRegister
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });

    if (error) return setMessage(error.message);
    navigate("/jobs");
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