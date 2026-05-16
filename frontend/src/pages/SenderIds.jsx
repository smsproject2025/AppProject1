import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { toast } from "sonner";
import { Plus, Trash, Check } from "@phosphor-icons/react";

const statusColor = { approved: "#002FA7", pending: "#FFCC00", rejected: "#FF3B30" };

export default function SenderIds() {
  const [items, setItems] = useState([]);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ sender_id: "", purpose: "promotional" });

  const load = () => api.get("/sender-ids").then((r) => setItems(r.data));
  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault();
    try {
      await api.post("/sender-ids", form);
      setForm({ sender_id: "", purpose: "promotional" });
      setShow(false);
      load();
      toast.success("Sender ID registered · pending approval");
    } catch { toast.error("Failed"); }
  };

  return (
    <div>
      <PageHeader
        title="Sender IDs"
        subtitle="Brand registration"
        actions={
          <button onClick={() => setShow(true)} data-testid="new-sender-button" className="klein px-4 py-2.5 text-xs font-bold uppercase tracking-wider flex items-center gap-2">
            <Plus size={14} weight="bold" /> Register
          </button>
        }
      />
      <div className="px-10 py-8">
        {show && (
          <form onSubmit={create} className="border border-black p-6 mb-6 grid grid-cols-1 sm:grid-cols-3 gap-3 slide-in">
            <input required maxLength={11} placeholder="ACME (max 11 chars)" value={form.sender_id} onChange={(e) => setForm({ ...form, sender_id: e.target.value })} className="border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black uppercase" data-testid="sender-id-input" />
            <select value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black bg-white">
              <option value="promotional">Promotional</option>
              <option value="transactional">Transactional</option>
              <option value="otp">OTP</option>
            </select>
            <div className="flex gap-2">
              <button type="submit" className="klein px-4 py-2.5 text-xs font-bold uppercase flex-1" data-testid="sender-save-button">Register</button>
              <button type="button" onClick={() => setShow(false)} className="border border-black/30 px-4 py-2.5 text-xs font-bold uppercase">Cancel</button>
            </div>
          </form>
        )}
        <div className="border border-black/15">
          <table className="w-full text-sm" data-testid="senders-table">
            <thead className="bg-zinc-50 border-b border-black/15">
              <tr>
                <th className="text-left px-4 py-3 overline">Sender ID</th>
                <th className="text-left px-4 py-3 overline">Purpose</th>
                <th className="text-left px-4 py-3 overline">Status</th>
                <th className="text-left px-4 py-3 overline">Created</th>
                <th className="text-right px-4 py-3 overline">—</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-zinc-500 font-mono">No sender IDs</td></tr>}
              {items.map((s) => (
                <tr key={s.id} className="border-b border-black/10 hover:bg-zinc-50">
                  <td className="px-4 py-2.5 font-mono font-semibold">{s.sender_id}</td>
                  <td className="px-4 py-2.5 font-mono text-xs uppercase">{s.purpose}</td>
                  <td className="px-4 py-2.5">
                    <span className="inline-flex items-center gap-2 font-mono text-xs uppercase">
                      <span className="w-1.5 h-1.5" style={{ background: statusColor[s.status] }} />
                      {s.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs text-zinc-600">{new Date(s.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="flex gap-2 justify-end">
                      {s.status === "pending" && (
                        <button onClick={async () => { await api.post(`/sender-ids/${s.id}/approve`); load(); toast.success("Approved"); }} className="text-[#002FA7] hover:underline text-xs font-bold uppercase flex items-center gap-1" data-testid={`approve-sender-${s.id}`}>
                          <Check size={12} weight="bold" /> Approve
                        </button>
                      )}
                      <button onClick={async () => { await api.delete(`/sender-ids/${s.id}`); load(); }} className="text-zinc-500 hover:text-[#FF3B30]">
                        <Trash size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-zinc-500 mt-4 font-mono">Demo: self-approval enabled. In production, this triggers TRAI/DLT operator workflow.</p>
      </div>
    </div>
  );
}
