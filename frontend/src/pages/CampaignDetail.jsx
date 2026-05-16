import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";

const statusColors = {
  queued: "#FFCC00",
  sending: "#FFCC00",
  sent: "#09090B",
  delivered: "#002FA7",
  failed: "#FF3B30",
  cancelled: "#52525B",
};

export default function CampaignDetail() {
  const { id } = useParams();
  const [campaign, setCampaign] = useState(null);
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    const load = async () => {
      try {
        const [c, m] = await Promise.all([api.get(`/campaigns/${id}`), api.get(`/campaigns/${id}/messages`)]);
        setCampaign(c.data);
        setMessages(m.data);
      } catch {}
    };
    load();
    const iv = setInterval(load, 1500);
    return () => clearInterval(iv);
  }, [id]);

  if (!campaign) return <div className="p-10 font-mono text-sm">Loading…</div>;

  const pct = campaign.total ? Math.round(((campaign.delivered + campaign.failed) / campaign.total) * 100) : 0;
  const isLive = ["queued", "running", "sending", "scheduled"].includes(campaign.status);

  const stats = [
    { label: "Total", value: campaign.total, color: "#09090B" },
    { label: "Sent", value: campaign.sent, color: "#09090B" },
    { label: "Delivered", value: campaign.delivered, color: "#002FA7" },
    { label: "Failed", value: campaign.failed, color: "#FF3B30" },
  ];

  return (
    <div>
      <PageHeader
        title={campaign.name}
        subtitle="Campaign"
        actions={
          <Link to="/campaigns" className="border border-black px-4 py-2.5 text-xs font-bold uppercase hover:bg-zinc-100">← All campaigns</Link>
        }
      />
      <div className="px-10 py-8">
        <div className="flex items-center gap-3 mb-6">
          {isLive && <span className="w-2.5 h-2.5 bg-[#002FA7] rounded-full dot-live" />}
          <span className="font-mono text-sm uppercase tracking-wider font-semibold" data-testid="campaign-status">
            {campaign.status}
          </span>
          <span className="text-zinc-400 font-mono text-sm">·</span>
          <span className="font-mono text-sm text-zinc-600">{pct}% complete</span>
        </div>

        <div className="grid grid-cols-4 gap-px bg-black/15 border border-black/15 mb-6">
          {stats.map((s) => (
            <div key={s.label} className="bg-white p-5" data-testid={`campaign-stat-${s.label.toLowerCase()}`}>
              <div className="overline">{s.label}</div>
              <div className="font-display text-3xl mt-2 tabular" style={{ color: s.color }}>{s.value}</div>
            </div>
          ))}
        </div>

        <div className="border border-black/15 mb-8">
          <div className="px-4 py-2 bg-zinc-50 border-b border-black/15 flex justify-between items-center">
            <span className="overline">Progress</span>
            <span className="font-mono text-xs tabular">{campaign.delivered + campaign.failed} / {campaign.total}</span>
          </div>
          <div className="p-1">
            <div className="w-full h-3 bg-zinc-100">
              <div className="h-full transition-all duration-500" style={{ width: `${pct}%`, background: "#002FA7" }} />
            </div>
          </div>
        </div>

        <div className="overline mb-3">Per-message delivery log</div>
        <div className="border border-black/15">
          <table className="w-full text-sm" data-testid="messages-table">
            <thead className="bg-zinc-50 border-b border-black/15">
              <tr>
                <th className="text-left px-4 py-3 overline">Phone</th>
                <th className="text-left px-4 py-3 overline">Status</th>
                <th className="text-left px-4 py-3 overline">Provider ID</th>
                <th className="text-left px-4 py-3 overline">Updated</th>
                <th className="text-left px-4 py-3 overline">Body</th>
              </tr>
            </thead>
            <tbody>
              {messages.map((m) => (
                <tr key={m.id} className="border-b border-black/10 hover:bg-zinc-50">
                  <td className="px-4 py-2.5 font-mono">{m.phone}</td>
                  <td className="px-4 py-2.5">
                    <span className="inline-flex items-center gap-2">
                      <span className="w-1.5 h-1.5 inline-block" style={{ background: statusColors[m.status] || "#000" }} />
                      <span className="font-mono text-xs uppercase">{m.status}</span>
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs text-zinc-500">{m.provider_message_id || "—"}</td>
                  <td className="px-4 py-2.5 font-mono text-xs text-zinc-600">{new Date(m.updated_at).toLocaleTimeString()}</td>
                  <td className="px-4 py-2.5 font-mono text-xs text-zinc-700 truncate max-w-md">{m.body}</td>
                </tr>
              ))}
              {messages.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-zinc-500 font-mono">No messages</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
