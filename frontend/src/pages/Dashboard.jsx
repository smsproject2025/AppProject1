import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { Link } from "react-router-dom";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";
import { ArrowRight, CheckCircle, XCircle, PaperPlaneTilt, Clock } from "@phosphor-icons/react";

export default function Dashboard() {
  const [data, setData] = useState(null);

  useEffect(() => {
    const load = () => api.get("/analytics/summary").then((r) => setData(r.data)).catch(() => {});
    load();
    const id = setInterval(load, 4000);
    return () => clearInterval(id);
  }, []);

  if (!data) return <div className="p-10 font-mono text-sm">Loading…</div>;

  const stats = [
    { label: "Balance", value: `$${data.balance.toFixed(2)}`, sub: "USD credits" },
    { label: "Messages", value: data.total_messages.toLocaleString(), sub: "lifetime" },
    { label: "Delivery Rate", value: `${data.delivery_rate}%`, sub: `${data.delivered}/${data.total_messages}` },
    { label: "Campaigns", value: data.campaigns, sub: `${data.contacts} contacts` },
  ];

  const statusCells = [
    { label: "Sent", value: data.sent, color: "#09090B", icon: PaperPlaneTilt },
    { label: "Delivered", value: data.delivered, color: "#002FA7", icon: CheckCircle },
    { label: "Failed", value: data.failed, color: "#FF3B30", icon: XCircle },
    { label: "Queued", value: data.queued, color: "#FFCC00", icon: Clock },
  ];

  return (
    <div>
      <PageHeader
        title="Overview"
        subtitle="Operations"
        actions={
          <Link
            to="/campaigns/new"
            data-testid="dashboard-new-campaign-button"
            className="klein px-5 py-3 text-sm font-bold uppercase tracking-wider flex items-center gap-2 transition-all duration-150"
          >
            New campaign <ArrowRight size={14} weight="bold" />
          </Link>
        }
      />

      <div className="px-10 py-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-px bg-black/15 border border-black/15">
          {stats.map((s) => (
            <div key={s.label} className="bg-white p-6" data-testid={`stat-${s.label.toLowerCase().replace(/\s/g, "-")}`}>
              <div className="overline">{s.label}</div>
              <div className="font-display text-4xl mt-2 tabular">{s.value}</div>
              <div className="text-xs text-zinc-500 mt-1 font-mono">{s.sub}</div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-8">
          <div className="lg:col-span-2 border border-black/15 p-6">
            <div className="flex items-end justify-between mb-6">
              <div>
                <div className="overline">Messages · 14d</div>
                <h3 className="font-display text-2xl mt-1">Volume</h3>
              </div>
              <div className="flex gap-4 text-xs font-mono">
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-[#002FA7] inline-block" /> Delivered</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-[#FF3B30] inline-block" /> Failed</span>
              </div>
            </div>
            <div style={{ width: "100%", height: 280 }}>
              <ResponsiveContainer>
                <BarChart data={data.daily}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#09090B11" />
                  <XAxis dataKey="date" stroke="#52525B" fontSize={11} tick={{ fontFamily: "IBM Plex Mono" }} tickFormatter={(d) => d.slice(5)} />
                  <YAxis stroke="#52525B" fontSize={11} tick={{ fontFamily: "IBM Plex Mono" }} />
                  <Tooltip contentStyle={{ background: "#09090B", color: "#fff", border: 0, fontFamily: "IBM Plex Mono", fontSize: 12 }} />
                  <Bar dataKey="delivered" stackId="a" fill="#002FA7" />
                  <Bar dataKey="failed" stackId="a" fill="#FF3B30" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="space-y-4">
            <div className="overline">Status Matrix</div>
            <div className="grid grid-cols-2 gap-px bg-black/15 border border-black/15">
              {statusCells.map((s) => (
                <div key={s.label} className="bg-white p-5">
                  <s.icon size={20} color={s.color} weight="bold" />
                  <div className="font-display text-3xl mt-3 tabular" style={{ color: s.color }}>{s.value}</div>
                  <div className="overline mt-1">{s.label}</div>
                </div>
              ))}
            </div>
            <div className="border border-black/15 p-5 bg-zinc-50">
              <div className="overline mb-2">Live Operations</div>
              <div className="flex items-center gap-2 text-sm font-mono">
                <span className="w-2 h-2 bg-[#002FA7] rounded-full dot-live" />
                <span>Worker pool active · auto-throttle on</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
