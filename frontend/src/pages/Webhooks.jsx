import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { toast } from "sonner";
import { Plus, Trash } from "@phosphor-icons/react";

const ALL_EVENTS = ["message.sent", "message.delivered", "message.failed", "campaign.completed"];

export default function Webhooks() {
  const [items, setItems] = useState([]);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ url: "", events: ["message.delivered", "message.failed"] });

  const load = () => api.get("/webhooks").then((r) => setItems(r.data));
  useEffect(() => { load(); }, []);

  const toggleEvent = (ev) => {
    setForm((f) => ({ ...f, events: f.events.includes(ev) ? f.events.filter((e) => e !== ev) : [...f.events, ev] }));
  };

  const create = async (e) => {
    e.preventDefault();
    try {
      await api.post("/webhooks", form);
      setForm({ url: "", events: ["message.delivered", "message.failed"] });
      setShow(false);
      load();
      toast.success("Webhook registered");
    } catch { toast.error("Failed"); }
  };

  return (
    <div>
      <PageHeader
        title="Webhooks"
        subtitle="Event delivery"
        actions={
          <button onClick={() => setShow(true)} className="klein px-4 py-2.5 text-xs font-bold uppercase tracking-wider flex items-center gap-2" data-testid="new-webhook-button">
            <Plus size={14} weight="bold" /> Endpoint
          </button>
        }
      />
      <div className="px-10 py-8">
        {show && (
          <form onSubmit={create} className="border border-black p-6 mb-6 space-y-3 slide-in">
            <input required type="url" placeholder="https://yourapp.com/webhooks/sms" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} className="w-full border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black" data-testid="webhook-url-input" />
            <div>
              <div className="overline mb-2">Events</div>
              <div className="flex flex-wrap gap-2">
                {ALL_EVENTS.map((e) => (
                  <button type="button" key={e} onClick={() => toggleEvent(e)} className={`border px-3 py-1.5 text-xs font-mono ${form.events.includes(e) ? "border-black bg-zinc-950 text-white" : "border-black/30 hover:border-black"}`}>
                    {e}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <button type="submit" className="klein px-4 py-2.5 text-xs font-bold uppercase" data-testid="webhook-save-button">Register</button>
              <button type="button" onClick={() => setShow(false)} className="border border-black/30 px-4 py-2.5 text-xs font-bold uppercase">Cancel</button>
            </div>
          </form>
        )}
        <div className="border border-black/15">
          <table className="w-full text-sm" data-testid="webhooks-table">
            <thead className="bg-zinc-50 border-b border-black/15">
              <tr>
                <th className="text-left px-4 py-3 overline">URL</th>
                <th className="text-left px-4 py-3 overline">Events</th>
                <th className="text-left px-4 py-3 overline">Created</th>
                <th className="text-right px-4 py-3 overline">—</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-zinc-500 font-mono">No webhooks</td></tr>}
              {items.map((w) => (
                <tr key={w.id} className="border-b border-black/10 hover:bg-zinc-50">
                  <td className="px-4 py-2.5 font-mono text-xs break-all">{w.url}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {w.events.map((e) => <span key={e} className="border border-black/20 px-2 py-0.5 text-xs font-mono">{e}</span>)}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs text-zinc-600">{new Date(w.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-2.5 text-right">
                    <button onClick={async () => { await api.delete(`/webhooks/${w.id}`); load(); }} className="text-zinc-500 hover:text-[#FF3B30]"><Trash size={14} /></button>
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
