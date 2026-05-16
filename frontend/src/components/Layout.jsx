import React, { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import api from "@/lib/api";
import {
  ChartLine, Wallet as WalletIcon, AddressBook, ChatText, PaperPlaneTilt,
  IdentificationBadge, FileText, Key, BellRinging as WebhookIcon, Prohibit, Code,
  SignOut, Lightning
} from "@phosphor-icons/react";

const navItems = [
  { to: "/", label: "Overview", icon: ChartLine, end: true },
  { to: "/campaigns", label: "Campaigns", icon: PaperPlaneTilt },
  { to: "/contacts", label: "Contacts", icon: AddressBook },
  { to: "/templates", label: "Templates", icon: ChatText },
  { to: "/wallet", label: "Wallet", icon: WalletIcon },
  { to: "/sender-ids", label: "Sender IDs", icon: IdentificationBadge },
  { to: "/dlt-templates", label: "DLT", icon: FileText },
  { to: "/opt-outs", label: "Opt-outs", icon: Prohibit },
  { to: "/api-keys", label: "API Keys", icon: Key },
  { to: "/webhooks", label: "Webhooks", icon: WebhookIcon },
  { to: "/developer", label: "Developer", icon: Code },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const [balance, setBalance] = useState(null);
  const location = useLocation();

  useEffect(() => {
    api.get("/wallet").then((r) => setBalance(r.data.balance)).catch(() => {});
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-white text-zinc-950 flex">
      {/* Sidebar */}
      <aside className="w-64 border-r border-black/15 bg-white sticky top-0 h-screen flex flex-col" data-testid="sidebar">
        <div className="px-6 pt-8 pb-6 border-b border-black/15">
          <Link to="/" className="flex items-center gap-2" data-testid="brand-link">
            <div className="w-7 h-7 bg-[#002FA7] flex items-center justify-center">
              <Lightning size={16} weight="fill" color="#fff" />
            </div>
            <div>
              <div className="font-display text-xl leading-none">PULSESMS</div>
              <div className="overline mt-1">Bulk · OTP · DLT</div>
            </div>
          </Link>
        </div>
        <nav className="flex-1 overflow-y-auto py-4">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              data-testid={`nav-${item.label.toLowerCase().replace(/\s/g, "-")}`}
              className={({ isActive }) =>
                `flex items-center gap-3 px-6 py-2.5 text-sm border-l-2 transition-all duration-150 ` +
                (isActive
                  ? "border-[#002FA7] bg-zinc-50 text-zinc-950 font-semibold"
                  : "border-transparent text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950")
              }
            >
              <item.icon size={18} weight="regular" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="px-6 py-4 border-t border-black/15">
          <div className="overline mb-1">Balance</div>
          <div className="font-mono text-xl font-semibold tabular" data-testid="sidebar-balance">
            ${balance == null ? "—" : balance.toFixed(2)}
          </div>
          <Link to="/wallet" className="block mt-2 text-xs underline underline-offset-4 hover:text-[#002FA7]" data-testid="link-topup">
            Top up →
          </Link>
        </div>
        <div className="px-6 py-4 border-t border-black/15">
          <div className="overline mb-1">Signed in</div>
          <div className="text-sm font-semibold truncate">{user?.name}</div>
          <div className="text-xs text-zinc-500 truncate">{user?.email}</div>
          <button
            onClick={logout}
            data-testid="logout-button"
            className="mt-3 flex items-center gap-2 text-xs font-semibold hover:text-[#FF3B30] transition-colors"
          >
            <SignOut size={14} /> SIGN OUT
          </button>
        </div>
      </aside>
      <main className="flex-1 min-w-0">
        <Outlet />
      </main>
    </div>
  );
}
