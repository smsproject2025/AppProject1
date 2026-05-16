import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { toast } from "sonner";
import { Plus, Trash } from "@phosphor-icons/react";

export default function Templates() {
  const [items, setItems] = useState([]);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ name: "", body: "", category: "promotional", language: "en", dlt_template_id: "" });

  const load = () => api.get("/templates").then((r) => setItems(r.data));
  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault();
    try {
      await api.post("/templates", form);
      setForm({ name: "", body: "", category: "promotional", language: "en", dlt_template_id: "" });
      setShow(false);
      load();
      toast.success("Template saved");
    } catch { toast.error("Failed"); }
  };

  return (
    <div>
      <PageHeader
        title="Templates"
        subtitle="Message Library"
        actions={
          <button onClick={() => setShow(true)} data-testid="new-template-button" className="klein px-4 py-2.5 text-xs font-bold uppercase tracking-wider flex items-center gap-2">
            <Plus size={14} weight="bold" /> New template
          </button>
        }
      />
      <div className="px-10 py-8">
        {show && (
          <form onSubmit={create} className="border border-black p-6 mb-6 grid grid-cols-1 sm:grid-cols-2 gap-4 slide-in" data-testid="template-form">
            <input required placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black" data-testid="template-name-input" />
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black bg-white" data-testid="template-category-select">
              <option value="promotional">Promotional</option>
              <option value="transactional">Transactional</option>
              <option value="otp">OTP</option>
            </select>
            <textarea
              required
              rows={4}
              placeholder="Hi {{name}}, your OTP is {{code}}. Reply STOP to opt-out."
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              className="border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black col-span-full"
              data-testid="template-body-input"
            />
            <input placeholder="DLT Template ID (optional)" value={form.dlt_template_id} onChange={(e) => setForm({ ...form, dlt_template_id: e.target.value })} className="border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black" />
            <div className="flex gap-2">
              <button type="submit" className="klein px-4 py-2.5 text-xs font-bold uppercase flex-1" data-testid="template-save-button">Save template</button>
              <button type="button" onClick={() => setShow(false)} className="border border-black/30 px-4 py-2.5 text-xs font-bold uppercase">Cancel</button>
            </div>
            <p className="text-xs text-zinc-500 font-mono col-span-full">Use <code>{`{{name}}`}</code>, <code>{`{{phone}}`}</code> or any custom attribute key for personalization.</p>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-px bg-black/15 border border-black/15">
          {items.length === 0 && (
            <div className="bg-white p-12 col-span-full text-center text-zinc-500 font-mono text-sm">No templates yet</div>
          )}
          {items.map((t) => (
            <div key={t.id} className="bg-white p-5" data-testid={`template-card-${t.id}`}>
              <div className="flex items-start justify-between mb-2">
                <div>
                  <div className="font-display text-lg">{t.name}</div>
                  <div className="overline mt-1">{t.category} · {t.language}</div>
                </div>
                <button onClick={async () => { await api.delete(`/templates/${t.id}`); load(); }} className="text-zinc-400 hover:text-[#FF3B30]">
                  <Trash size={16} />
                </button>
              </div>
              <div className="bg-zinc-50 border border-black/10 p-3 font-mono text-xs whitespace-pre-wrap min-h-[80px]">
                {t.body}
              </div>
              {t.tokens?.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-3">
                  {t.tokens.map((tk) => (
                    <span key={tk} className="border border-black/20 px-2 py-0.5 text-xs font-mono">{`{{${tk}}}`}</span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
