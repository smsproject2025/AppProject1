import React, { useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { toast } from "sonner";
import { Plus, UploadSimple, Trash, MagnifyingGlass, FolderPlus } from "@phosphor-icons/react";

export default function Contacts() {
  const [contacts, setContacts] = useState([]);
  const [groups, setGroups] = useState([]);
  const [q, setQ] = useState("");
  const [groupFilter, setGroupFilter] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [showGroup, setShowGroup] = useState(false);
  const fileRef = useRef(null);
  const [newC, setNewC] = useState({ phone: "", name: "", email: "" });
  const [newG, setNewG] = useState({ name: "" });

  const load = async () => {
    const [c, g] = await Promise.all([
      api.get("/contacts", { params: { q: q || undefined, group_id: groupFilter || undefined } }),
      api.get("/contact-groups"),
    ]);
    setContacts(c.data);
    setGroups(g.data);
  };

  useEffect(() => { load(); }, [q, groupFilter]);

  const addContact = async (e) => {
    e.preventDefault();
    try {
      await api.post("/contacts", { ...newC, group_id: groupFilter || null });
      setNewC({ phone: "", name: "", email: "" });
      setShowAdd(false);
      load();
      toast.success("Contact added");
    } catch { toast.error("Failed"); }
  };

  const createGroup = async (e) => {
    e.preventDefault();
    try {
      await api.post("/contact-groups", newG);
      setNewG({ name: "" });
      setShowGroup(false);
      load();
      toast.success("Group created");
    } catch { toast.error("Failed"); }
  };

  const importCsv = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    try {
      const url = groupFilter ? `/contacts/import?group_id=${groupFilter}` : "/contacts/import";
      const r = await api.post(url, fd, { headers: { "Content-Type": "multipart/form-data" } });
      toast.success(`Imported ${r.data.inserted} contacts`);
      load();
    } catch {
      toast.error("Import failed");
    }
  };

  const remove = async (id) => {
    await api.delete(`/contacts/${id}`);
    load();
  };

  return (
    <div>
      <PageHeader
        title="Contacts"
        subtitle="Audience"
        actions={
          <>
            <button onClick={() => setShowGroup(true)} data-testid="new-group-button" className="border border-black px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-zinc-100 flex items-center gap-2">
              <FolderPlus size={14} weight="bold" /> Group
            </button>
            <button onClick={() => fileRef.current?.click()} data-testid="import-csv-button" className="border border-black px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-zinc-100 flex items-center gap-2">
              <UploadSimple size={14} weight="bold" /> Import CSV
            </button>
            <input ref={fileRef} type="file" accept=".csv" hidden onChange={importCsv} data-testid="csv-input" />
            <button onClick={() => setShowAdd(true)} data-testid="add-contact-button" className="klein px-4 py-2.5 text-xs font-bold uppercase tracking-wider flex items-center gap-2">
              <Plus size={14} weight="bold" /> Contact
            </button>
          </>
        }
      />
      <div className="px-10 py-8">
        <div className="flex gap-3 mb-6">
          <div className="flex-1 relative">
            <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search phone or name…"
              data-testid="contacts-search-input"
              className="w-full border border-black/30 pl-9 pr-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black"
            />
          </div>
          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            data-testid="group-filter-select"
            className="border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black bg-white"
          >
            <option value="">All groups</option>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name} ({g.count})</option>)}
          </select>
        </div>

        {showAdd && (
          <form onSubmit={addContact} className="border border-black p-6 mb-6 grid grid-cols-1 sm:grid-cols-4 gap-3 slide-in" data-testid="add-contact-form">
            <input required placeholder="+1234567890" value={newC.phone} onChange={(e) => setNewC({ ...newC, phone: e.target.value })} className="border border-black/30 px-3 py-2 font-mono text-sm focus:outline-none focus:border-black" data-testid="contact-phone-input" />
            <input placeholder="Name" value={newC.name} onChange={(e) => setNewC({ ...newC, name: e.target.value })} className="border border-black/30 px-3 py-2 font-mono text-sm focus:outline-none focus:border-black" />
            <input placeholder="Email (optional)" value={newC.email} onChange={(e) => setNewC({ ...newC, email: e.target.value })} className="border border-black/30 px-3 py-2 font-mono text-sm focus:outline-none focus:border-black" />
            <div className="flex gap-2">
              <button type="submit" className="klein px-4 py-2 text-xs font-bold uppercase flex-1" data-testid="contact-save-button">Save</button>
              <button type="button" onClick={() => setShowAdd(false)} className="border border-black/30 px-4 py-2 text-xs font-bold uppercase">Cancel</button>
            </div>
          </form>
        )}

        {showGroup && (
          <form onSubmit={createGroup} className="border border-black p-6 mb-6 grid grid-cols-1 sm:grid-cols-3 gap-3 slide-in">
            <input required placeholder="Group name" value={newG.name} onChange={(e) => setNewG({ ...newG, name: e.target.value })} className="border border-black/30 px-3 py-2 font-mono text-sm focus:outline-none focus:border-black col-span-2" data-testid="group-name-input" />
            <div className="flex gap-2">
              <button type="submit" className="klein px-4 py-2 text-xs font-bold uppercase flex-1" data-testid="group-save-button">Save</button>
              <button type="button" onClick={() => setShowGroup(false)} className="border border-black/30 px-4 py-2 text-xs font-bold uppercase">Cancel</button>
            </div>
          </form>
        )}

        <div className="border border-black/15">
          <table className="w-full text-sm" data-testid="contacts-table">
            <thead className="bg-zinc-50 border-b border-black/15">
              <tr>
                <th className="text-left px-4 py-3 overline">Phone</th>
                <th className="text-left px-4 py-3 overline">Name</th>
                <th className="text-left px-4 py-3 overline">Email</th>
                <th className="text-left px-4 py-3 overline">Group</th>
                <th className="text-right px-4 py-3 overline w-20">—</th>
              </tr>
            </thead>
            <tbody>
              {contacts.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-zinc-500 font-mono">No contacts. Import CSV or add one.</td></tr>
              )}
              {contacts.map((c) => {
                const g = groups.find((x) => x.id === c.group_id);
                return (
                  <tr key={c.id} className="border-b border-black/10 hover:bg-zinc-50" data-testid={`contact-row-${c.id}`}>
                    <td className="px-4 py-2.5 font-mono">{c.phone}</td>
                    <td className="px-4 py-2.5">{c.name || <span className="text-zinc-400">—</span>}</td>
                    <td className="px-4 py-2.5 text-zinc-600">{c.email || <span className="text-zinc-400">—</span>}</td>
                    <td className="px-4 py-2.5">{g ? <span className="border border-black/20 px-2 py-0.5 text-xs font-mono">{g.name}</span> : <span className="text-zinc-400">—</span>}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button onClick={() => remove(c.id)} className="text-zinc-500 hover:text-[#FF3B30] transition-colors" data-testid={`delete-contact-${c.id}`}>
                        <Trash size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-zinc-500 mt-4 font-mono">CSV format: <span className="text-zinc-800">phone,name,email</span> (header required)</p>
      </div>
    </div>
  );
}
