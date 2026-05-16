import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { toast } from "sonner";
import { Plus, Trash, Copy, Eye, EyeSlash } from "@phosphor-icons/react";

export default function ApiKeys() {
  const [items, setItems] = useState([]);
  const [newKey, setNewKey] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [name, setName] = useState("Default");

  const load = () => api.get("/api-keys").then((r) => setItems(r.data));
  useEffect(() => { load(); }, []);

  const create = async () => {
    const r = await api.post("/api-keys", { name });
    setNewKey(r.data);
    setRevealed(true);
    load();
    toast.success("API key generated · copy it now");
  };

  const copy = (txt) => { navigator.clipboard.writeText(txt); toast.success("Copied"); };

  return (
    <div>
      <PageHeader
        title="API Keys"
        subtitle="Developer credentials"
        actions={
          <div className="flex items-center gap-2">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Key name" className="border border-black/30 px-3 py-2.5 font-mono text-sm" data-testid="apikey-name-input" />
            <button onClick={create} data-testid="generate-apikey-button" className="klein px-4 py-2.5 text-xs font-bold uppercase tracking-wider flex items-center gap-2">
              <Plus size={14} weight="bold" /> Generate
            </button>
          </div>
        }
      />
      <div className="px-10 py-8">
        {newKey && (
          <div className="border-2 border-black bg-[#FFCC00]/10 p-5 mb-6 shadow-brutal-sm slide-in" data-testid="new-key-banner">
            <div className="overline mb-2">⚠ Copy this key now — it won't be shown again</div>
            <div className="flex items-center gap-3">
              <code className="font-mono text-sm flex-1 bg-white border border-black px-3 py-2 break-all">
                {revealed ? newKey.key : "•".repeat(40)}
              </code>
              <button onClick={() => setRevealed(!revealed)} className="border border-black p-2 hover:bg-zinc-100">
                {revealed ? <EyeSlash size={16} /> : <Eye size={16} />}
              </button>
              <button onClick={() => copy(newKey.key)} className="klein p-2.5"><Copy size={16} /></button>
              <button onClick={() => setNewKey(null)} className="border border-black px-3 py-2 text-xs font-bold uppercase">Done</button>
            </div>
          </div>
        )}
        <div className="border border-black/15">
          <table className="w-full text-sm" data-testid="apikeys-table">
            <thead className="bg-zinc-50 border-b border-black/15">
              <tr>
                <th className="text-left px-4 py-3 overline">Name</th>
                <th className="text-left px-4 py-3 overline">Prefix</th>
                <th className="text-left px-4 py-3 overline">Status</th>
                <th className="text-left px-4 py-3 overline">Last used</th>
                <th className="text-right px-4 py-3 overline">—</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-zinc-500 font-mono">No API keys</td></tr>}
              {items.map((k) => (
                <tr key={k.id} className="border-b border-black/10 hover:bg-zinc-50">
                  <td className="px-4 py-2.5">{k.name}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{k.prefix}…</td>
                  <td className="px-4 py-2.5 font-mono text-xs uppercase">{k.revoked ? <span className="text-[#FF3B30]">revoked</span> : <span className="text-[#002FA7]">active</span>}</td>
                  <td className="px-4 py-2.5 font-mono text-xs text-zinc-600">{k.last_used_at ? new Date(k.last_used_at).toLocaleString() : "never"}</td>
                  <td className="px-4 py-2.5 text-right">
                    {!k.revoked && (
                      <button onClick={async () => { await api.delete(`/api-keys/${k.id}`); load(); }} className="text-zinc-500 hover:text-[#FF3B30]" data-testid={`revoke-key-${k.id}`}>
                        <Trash size={14} />
                      </button>
                    )}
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
