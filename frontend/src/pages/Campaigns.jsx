import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { Plus, ArrowRight } from "@phosphor-icons/react";

const statusColors = {
  scheduled: "#FFCC00",
  queued: "#FFCC00",
  running: "#002FA7",
  completed: "#09090B",
  cancelled: "#52525B",
  failed: "#FF3B30",
};

export default function Campaigns() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const load = () => api.get("/campaigns").then((r) => setItems(r.data));
    load();
    const id = setInterval(load, 3000);
    return () => clearInterval(id);
  }, []);

  return (
    <div>
      <PageHeader
        title="Campaigns"
        subtitle="Outbound"
        actions={
          <Link to="/campaigns/new" data-testid="create-campaign-button" className="klein px-4 py-2.5 text-xs font-bold uppercase tracking-wider flex items-center gap-2">
            <Plus size={14} weight="bold" /> New
          </Link>
        }
      />
      <div className="px-10 py-8">
        <div className="border border-black/15">
          <table className="w-full text-sm" data-testid="campaigns-table">
            <thead className="bg-zinc-50 border-b border-black/15">
              <tr>
                <th className="text-left px-4 py-3 overline">Campaign</th>
                <th className="text-left px-4 py-3 overline">Status</th>
                <th className="text-right px-4 py-3 overline">Total</th>
                <th className="text-right px-4 py-3 overline">Sent</th>
                <th className="text-right px-4 py-3 overline">Delivered</th>
                <th className="text-right px-4 py-3 overline">Failed</th>
                <th className="text-left px-4 py-3 overline">Created</th>
                <th className="text-right px-4 py-3 overline">—</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-zinc-500 font-mono">
                  No campaigns yet. <Link to="/campaigns/new" className="text-[#002FA7] underline">Create your first one →</Link>
                </td></tr>
              )}
              {items.map((c) => {
                const pct = c.total ? Math.round(((c.delivered + c.failed) / c.total) * 100) : 0;
                return (
                  <tr key={c.id} className="border-b border-black/10 hover:bg-zinc-50" data-testid={`campaign-row-${c.id}`}>
                    <td className="px-4 py-3">
                      <Link to={`/campaigns/${c.id}`} className="font-semibold hover:text-[#002FA7]">{c.name}</Link>
                      <div className="text-xs text-zinc-500 font-mono mt-0.5">{c.category}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-2">
                        <span className="w-2 h-2 inline-block" style={{ background: statusColors[c.status] || "#000" }} />
                        <span className="font-mono text-xs uppercase">{c.status}</span>
                      </span>
                      {(c.status === "running" || c.status === "queued") && (
                        <div className="w-32 h-1 bg-zinc-200 mt-2">
                          <div className="h-full bg-[#002FA7]" style={{ width: `${pct}%` }} />
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular">{c.total}</td>
                    <td className="px-4 py-3 text-right font-mono tabular">{c.sent}</td>
                    <td className="px-4 py-3 text-right font-mono tabular text-[#002FA7] font-semibold">{c.delivered}</td>
                    <td className="px-4 py-3 text-right font-mono tabular text-[#FF3B30]">{c.failed}</td>
                    <td className="px-4 py-3 font-mono text-xs text-zinc-600">{new Date(c.created_at).toLocaleString()}</td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/campaigns/${c.id}`} className="text-zinc-500 hover:text-[#002FA7]"><ArrowRight size={16} /></Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
