import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { toast } from "sonner";
import { Plus, Trash, Check } from "@phosphor-icons/react";

const statusColor = { approved: "#002FA7", pending: "#FFCC00", rejected: "#FF3B30" };

export default function DltTemplates() {
  const [items, setItems] = useState([]);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ template_id: "", body: "", category: "promotional" });

  const load = () => api.get("/dlt-templates").then((r) => setItems(r.data));
  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault();
    try {
      await api.post("/dlt-templates", form);
      setForm({ template_id: "", body: "", category: "promotional" });
      setShow(false);
      load();
      toast.success("DLT template submitted");
    } catch { toast.error("Failed"); }
  };

  return (
    <div>
      <PageHeader
        title="DLT Templates"
        subtitle="Regulatory · TRAI"
        actions={
          <button onClick={() => setShow(true)} className="klein px-4 py-2.5 text-xs font-bold uppercase tracking-wider flex items-center gap-2" data-testid="new-dlt-button">
            <Plus size={14} weight="bold" /> Register
          </button>
        }
      />
      <div className="px-10 py-8">
        {show && (
          <form onSubmit={create} className="border border-black p-6 mb-6 space-y-3 slide-in">
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="DLT Template ID (e.g. 1107170...)" value={form.template_id} onChange={(e) => setForm({ ...form, template_id: e.target.value })} className="border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black" data-testid="dlt-template-id-input" />
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black bg-white">
                <option value="promotional">Promotional</option>
                <option value="transactional">Transactional</option>
                <option value="otp">Service Implicit (OTP)</option>
              </select>
            </div>
            <textarea required rows={3} placeholder="Template body as approved by DLT operator" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className="w-full border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black" />
            <div className="flex gap-2">
              <button type="submit" className="klein px-4 py-2.5 text-xs font-bold uppercase" data-testid="dlt-save-button">Submit</button>
              <button type="button" onClick={() => setShow(false)} className="border border-black/30 px-4 py-2.5 text-xs font-bold uppercase">Cancel</button>
            </div>
          </form>
        )}
        <div className="border border-black/15">
          <table className="w-full text-sm" data-testid="dlt-table">
            <thead className="bg-zinc-50 border-b border-black/15">
              <tr>
                <th className="text-left px-4 py-3 overline">Template ID</th>
                <th className="text-left px-4 py-3 overline">Category</th>
                <th className="text-left px-4 py-3 overline">Body</th>
                <th className="text-left px-4 py-3 overline">Status</th>
                <th className="text-right px-4 py-3 overline">—</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-zinc-500 font-mono">No DLT templates</td></tr>}
              {items.map((d) => (
                <tr key={d.id} className="border-b border-black/10 hover:bg-zinc-50">
                  <td className="px-4 py-2.5 font-mono">{d.template_id}</td>
                  <td className="px-4 py-2.5 font-mono text-xs uppercase">{d.category}</td>
                  <td className="px-4 py-2.5 text-zinc-700 font-mono text-xs truncate max-w-md">{d.body}</td>
                  <td className="px-4 py-2.5">
                    <span className="inline-flex items-center gap-2 font-mono text-xs uppercase">
                      <span className="w-1.5 h-1.5" style={{ background: statusColor[d.status] }} />
                      {d.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="flex gap-2 justify-end">
                      {d.status === "pending" && (
                        <button onClick={async () => { await api.post(`/dlt-templates/${d.id}/approve`); load(); toast.success("Approved"); }} className="text-[#002FA7] hover:underline text-xs font-bold uppercase flex items-center gap-1">
                          <Check size={12} weight="bold" /> Approve
                        </button>
                      )}
                      <button onClick={async () => { await api.delete(`/dlt-templates/${d.id}`); load(); }} className="text-zinc-500 hover:text-[#FF3B30]"><Trash size={14} /></button>
                    </div>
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
