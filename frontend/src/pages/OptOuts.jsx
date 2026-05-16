import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { toast } from "sonner";
import { Plus, Trash } from "@phosphor-icons/react";

export default function OptOuts() {
  const [items, setItems] = useState([]);
  const [phone, setPhone] = useState("");

  const load = () => api.get("/opt-outs").then((r) => setItems(r.data));
  useEffect(() => { load(); }, []);

  const add = async (e) => {
    e.preventDefault();
    if (!phone) return;
    try {
      await api.post("/opt-outs", { phone, reason: "user_request" });
      setPhone("");
      load();
      toast.success("Added to suppression list");
    } catch { toast.error("Failed"); }
  };

  return (
    <div>
      <PageHeader title="Opt-outs" subtitle="Suppression list" />
      <div className="px-10 py-8 max-w-3xl">
        <div className="border border-black p-6 bg-zinc-50 mb-6">
          <div className="overline mb-2">Compliance</div>
          <p className="text-sm text-zinc-700 leading-relaxed">
            Any number listed here is automatically excluded from <span className="font-semibold">all campaigns and API sends</span>. PulseSMS honors STOP keyword replies in two-way mode (see Developer docs).
          </p>
        </div>
        <form onSubmit={add} className="flex gap-3 mb-6">
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1234567890" className="flex-1 border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black" data-testid="optout-phone-input" />
          <button type="submit" className="klein px-4 py-2.5 text-xs font-bold uppercase tracking-wider flex items-center gap-2" data-testid="optout-add-button">
            <Plus size={14} weight="bold" /> Suppress
          </button>
        </form>
        <div className="border border-black/15">
          <table className="w-full text-sm" data-testid="optouts-table">
            <thead className="bg-zinc-50 border-b border-black/15">
              <tr>
                <th className="text-left px-4 py-3 overline">Phone</th>
                <th className="text-left px-4 py-3 overline">Reason</th>
                <th className="text-left px-4 py-3 overline">Added</th>
                <th className="text-right px-4 py-3 overline">—</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-zinc-500 font-mono">No suppressions</td></tr>}
              {items.map((o) => (
                <tr key={o.id} className="border-b border-black/10 hover:bg-zinc-50">
                  <td className="px-4 py-2.5 font-mono">{o.phone}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{o.reason}</td>
                  <td className="px-4 py-2.5 font-mono text-xs text-zinc-600">{new Date(o.created_at).toLocaleString()}</td>
                  <td className="px-4 py-2.5 text-right">
                    <button onClick={async () => { await api.delete(`/opt-outs/${o.id}`); load(); }} className="text-zinc-500 hover:text-[#FF3B30]"><Trash size={14} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
