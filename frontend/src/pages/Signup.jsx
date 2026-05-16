import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { Lightning } from "@phosphor-icons/react";
import { toast } from "sonner";

export default function Signup() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", org_name: "", password: "" });
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await signup(form);
      toast.success("Account created. $50 welcome credit added.");
      navigate("/");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Signup failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid-bg flex items-center justify-center p-8">
      <div className="w-full max-w-lg border border-black bg-white p-10 shadow-brutal">
        <div className="flex items-center gap-2 mb-6">
          <div className="w-7 h-7 bg-[#002FA7] flex items-center justify-center">
            <Lightning size={16} weight="fill" color="#fff" />
          </div>
          <span className="font-display text-xl">PULSESMS</span>
        </div>
        <div className="overline mb-2">Get started</div>
        <h1 className="font-display text-4xl mb-2">Create account</h1>
        <p className="text-sm text-zinc-600 mb-6">$50 welcome credit. No card required.</p>

        <form onSubmit={submit} className="space-y-4" data-testid="signup-form">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="overline block mb-2">Name</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
                data-testid="signup-name-input"
                className="w-full border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black"
              />
            </div>
            <div>
              <label className="overline block mb-2">Org</label>
              <input
                value={form.org_name}
                onChange={(e) => setForm({ ...form, org_name: e.target.value })}
                placeholder="Optional"
                data-testid="signup-org-input"
                className="w-full border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black"
              />
            </div>
          </div>
          <div>
            <label className="overline block mb-2">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
              data-testid="signup-email-input"
              className="w-full border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black"
            />
          </div>
          <div>
            <label className="overline block mb-2">Password</label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
              minLength={6}
              data-testid="signup-password-input"
              className="w-full border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            data-testid="signup-submit-button"
            className="w-full klein py-3 text-sm font-bold tracking-wider uppercase disabled:opacity-50 transition-all duration-150"
          >
            {loading ? "Creating…" : "Create account →"}
          </button>
        </form>

        <p className="mt-6 text-sm text-zinc-600">
          Already have an account?{" "}
          <Link to="/login" className="text-[#002FA7] font-semibold underline underline-offset-4" data-testid="login-link">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
