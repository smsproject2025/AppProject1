import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { Lightning } from "@phosphor-icons/react";
import { toast } from "sonner";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password);
      navigate("/");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      <div className="hidden lg:flex w-1/2 bg-[#09090B] text-white relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage: `url(https://static.prod-images.emergentagent.com/jobs/c08d87a0-e792-4706-bc71-7ab2327070f0/images/76e7a0f2557c8705fb8acef66998a995da79398f42238bb08b6ee74ec2f751b9.png)`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        />
        <div className="relative z-10 p-12 flex flex-col justify-between w-full">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-[#002FA7] flex items-center justify-center">
              <Lightning weight="fill" size={18} color="#fff" />
            </div>
            <span className="font-display text-2xl tracking-tight">PULSESMS</span>
          </div>
          <div>
            <div className="overline text-white/60 mb-3">Telemarketing Infrastructure</div>
            <h1 className="font-display text-5xl lg:text-6xl leading-[0.95]">
              Ship messages.<br />Move markets.
            </h1>
            <p className="text-white/70 mt-6 max-w-md text-sm leading-relaxed">
              Bulk SMS, OTP delivery, DLT compliance, opt-out enforcement, and developer-grade APIs — operating as one rigid system.
            </p>
            <div className="mt-10 grid grid-cols-3 gap-px bg-white/10">
              {[
                ["10K+", "MSG/MIN"],
                ["0.10", "OTP RATE"],
                ["99.6%", "DELIVERY"],
              ].map(([k, v]) => (
                <div key={v} className="bg-[#09090B] p-4">
                  <div className="font-mono text-2xl font-bold tabular">{k}</div>
                  <div className="overline text-white/50 mt-1">{v}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="overline text-white/40">© 2026 PULSESMS // V1.0</div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-8 grid-bg">
        <div className="w-full max-w-md">
          <div className="overline mb-2">Sign in</div>
          <h2 className="font-display text-4xl mb-8">Welcome back.</h2>
          <form onSubmit={submit} className="space-y-5" data-testid="login-form">
            <div>
              <label className="overline block mb-2">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                data-testid="login-email-input"
                className="w-full border border-black/30 px-4 py-3 font-mono text-sm focus:outline-none focus:border-black focus:ring-0 bg-white"
              />
            </div>
            <div>
              <label className="overline block mb-2">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                data-testid="login-password-input"
                className="w-full border border-black/30 px-4 py-3 font-mono text-sm focus:outline-none focus:border-black focus:ring-0 bg-white"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              data-testid="login-submit-button"
              className="w-full klein py-3 text-sm font-bold tracking-wider uppercase transition-all duration-150 disabled:opacity-50"
            >
              {loading ? "Signing in…" : "Sign in →"}
            </button>
          </form>
          <p className="mt-6 text-sm text-zinc-600">
            No account?{" "}
            <Link to="/signup" className="text-[#002FA7] font-semibold underline underline-offset-4" data-testid="signup-link">
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
