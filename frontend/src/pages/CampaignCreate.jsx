import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { toast } from "sonner";
import { CaretRight } from "@phosphor-icons/react";

export default function CampaignCreate() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [templates, setTemplates] = useState([]);
  const [groups, setGroups] = useState([]);
  const [senders, setSenders] = useState([]);
  const [form, setForm] = useState({
    name: "",
    template_id: "",
    sender_id: "",
    group_id: "",
    category: "promotional",
    throttle_per_min: 600,
    schedule_at: "",
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([api.get("/templates"), api.get("/contact-groups"), api.get("/sender-ids")]).then(([t, g, s]) => {
      setTemplates(t.data);
      setGroups(g.data);
      setSenders(s.data);
    });
  }, []);

  const tpl = templates.find((t) => t.id === form.template_id);

  const submit = async () => {
    if (!form.name || !form.template_id) {
      toast.error("Name and template required");
      return;
    }
    setSubmitting(true);
    try {
      const payload = { ...form };
      if (!payload.sender_id) delete payload.sender_id;
      if (!payload.schedule_at) delete payload.schedule_at;
      if (!payload.group_id) delete payload.group_id;
      const r = await api.post("/campaigns", payload);
      toast.success(`Campaign launched · ${r.data.total} messages queued`);
      navigate(`/campaigns/${r.data.id}`);
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Failed to create");
    } finally {
      setSubmitting(false);
    }
  };

  const steps = [
    { n: 1, label: "Basics" },
    { n: 2, label: "Audience" },
    { n: 3, label: "Schedule" },
    { n: 4, label: "Review" },
  ];

  return (
    <div>
      <PageHeader title="Create campaign" subtitle="Wizard" />
      <div className="px-10 py-8 max-w-4xl">
        <div className="flex items-center gap-1 mb-8 border border-black/15">
          {steps.map((s, i) => (
            <React.Fragment key={s.n}>
              <button
                onClick={() => setStep(s.n)}
                className={`flex-1 px-4 py-3 text-left ${step >= s.n ? "bg-zinc-50" : "bg-white"} ${step === s.n ? "border-b-2 border-[#002FA7]" : ""}`}
              >
                <div className="overline">Step {s.n}</div>
                <div className={`text-sm font-semibold ${step === s.n ? "text-zinc-950" : "text-zinc-500"}`}>{s.label}</div>
              </button>
              {i < steps.length - 1 && <CaretRight size={14} className="text-zinc-400" />}
            </React.Fragment>
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-5 slide-in">
            <div>
              <label className="overline block mb-2">Campaign name</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Spring sale blast" className="w-full border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black" data-testid="campaign-name-input" />
            </div>
            <div>
              <label className="overline block mb-2">Template</label>
              <select value={form.template_id} onChange={(e) => setForm({ ...form, template_id: e.target.value })} className="w-full border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black bg-white" data-testid="campaign-template-select">
                <option value="">— select template —</option>
                {templates.map((t) => <option key={t.id} value={t.id}>{t.name} · {t.category}</option>)}
              </select>
              {tpl && (
                <div className="mt-3 bg-zinc-50 border border-black/10 p-3 font-mono text-xs whitespace-pre-wrap">{tpl.body}</div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="overline block mb-2">Channel</label>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black bg-white">
                  <option value="promotional">Promotional ($0.20)</option>
                  <option value="transactional">Transactional ($0.15)</option>
                  <option value="otp">OTP ($0.10)</option>
                </select>
              </div>
              <div>
                <label className="overline block mb-2">Sender ID</label>
                <select value={form.sender_id} onChange={(e) => setForm({ ...form, sender_id: e.target.value })} className="w-full border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black bg-white">
                  <option value="">Default</option>
                  {senders.filter((s) => s.status === "approved").map((s) => <option key={s.id} value={s.sender_id}>{s.sender_id}</option>)}
                </select>
              </div>
            </div>
            <button onClick={() => setStep(2)} disabled={!form.name || !form.template_id} className="klein px-6 py-3 text-sm font-bold uppercase tracking-wider disabled:opacity-40" data-testid="step-1-next">Continue →</button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5 slide-in">
            <div>
              <label className="overline block mb-2">Contact group</label>
              <select value={form.group_id} onChange={(e) => setForm({ ...form, group_id: e.target.value })} className="w-full border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black bg-white" data-testid="campaign-group-select">
                <option value="">All my contacts</option>
                {groups.map((g) => <option key={g.id} value={g.id}>{g.name} ({g.count})</option>)}
              </select>
              <p className="text-xs text-zinc-500 mt-2 font-mono">Opt-outs are automatically suppressed.</p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setStep(1)} className="border border-black/30 px-6 py-3 text-sm font-bold uppercase">Back</button>
              <button onClick={() => setStep(3)} className="klein px-6 py-3 text-sm font-bold uppercase" data-testid="step-2-next">Continue →</button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5 slide-in">
            <div>
              <label className="overline block mb-2">Schedule (optional)</label>
              <input type="datetime-local" value={form.schedule_at} onChange={(e) => setForm({ ...form, schedule_at: e.target.value ? new Date(e.target.value).toISOString() : "" })} className="w-full border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black" />
              <p className="text-xs text-zinc-500 mt-2 font-mono">Leave blank to send immediately.</p>
            </div>
            <div>
              <label className="overline block mb-2">Throttle (msg/minute)</label>
              <input type="number" value={form.throttle_per_min} onChange={(e) => setForm({ ...form, throttle_per_min: Number(e.target.value) })} className="w-full border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black" />
            </div>
            <div className="flex gap-3">
              <button onClick={() => setStep(2)} className="border border-black/30 px-6 py-3 text-sm font-bold uppercase">Back</button>
              <button onClick={() => setStep(4)} className="klein px-6 py-3 text-sm font-bold uppercase" data-testid="step-3-next">Continue →</button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5 slide-in">
            <div className="border border-black bg-zinc-50 p-6">
              <div className="overline mb-3">Review</div>
              <dl className="grid grid-cols-2 gap-3 text-sm font-mono">
                <dt className="text-zinc-500">Name</dt><dd className="font-semibold">{form.name}</dd>
                <dt className="text-zinc-500">Template</dt><dd className="font-semibold">{tpl?.name}</dd>
                <dt className="text-zinc-500">Channel</dt><dd className="font-semibold uppercase">{form.category}</dd>
                <dt className="text-zinc-500">Sender</dt><dd className="font-semibold">{form.sender_id || "default"}</dd>
                <dt className="text-zinc-500">Group</dt><dd className="font-semibold">{groups.find((g) => g.id === form.group_id)?.name || "all contacts"}</dd>
                <dt className="text-zinc-500">Schedule</dt><dd className="font-semibold">{form.schedule_at ? new Date(form.schedule_at).toLocaleString() : "Immediate"}</dd>
                <dt className="text-zinc-500">Throttle</dt><dd className="font-semibold">{form.throttle_per_min}/min</dd>
              </dl>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setStep(3)} className="border border-black/30 px-6 py-3 text-sm font-bold uppercase">Back</button>
              <button onClick={submit} disabled={submitting} className="klein px-6 py-3 text-sm font-bold uppercase disabled:opacity-50" data-testid="campaign-submit-button">
                {submitting ? "Launching…" : "Launch campaign →"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
