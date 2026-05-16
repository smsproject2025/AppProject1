import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { toast } from "sonner";

export default function Wallet() {
  const [balance, setBalance] = useState(0);
  const [txs, setTxs] = useState([]);
  const [amount, setAmount] = useState(100);

  const load = async () => {
    const [w, t] = await Promise.all([api.get("/wallet"), api.get("/wallet/transactions")]);
    setBalance(w.data.balance);
    setTxs(t.data);
  };

  useEffect(() => { load(); }, []);

  const topup = async (e) => {
    e.preventDefault();
    try {
      await api.post("/wallet/topup", { amount: Number(amount), note: "Manual top-up" });
      toast.success(`Added $${amount} to wallet`);
      load();
    } catch (err) {
      toast.error("Top-up failed");
    }
  };

  return (
    <div>
      <PageHeader title="Wallet" subtitle="Billing & Credits" />
      <div className="px-10 py-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1">
          <div className="border border-black bg-[#002FA7] text-white p-8 shadow-brutal">
            <div className="overline text-white/70">Available Balance</div>
            <div className="font-display text-6xl mt-2 tabular leading-none" data-testid="wallet-balance-text">
              ${balance.toFixed(2)}
            </div>
            <div className="text-xs font-mono mt-3 text-white/70">USD · prepaid credits</div>
          </div>

          <form onSubmit={topup} className="mt-6 border border-black/15 p-6" data-testid="topup-form">
            <div className="overline mb-3">Top up</div>
            <div className="grid grid-cols-3 gap-2 mb-4">
              {[50, 100, 500].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setAmount(v)}
                  className={`border py-2 text-sm font-mono transition-all duration-150 ${amount === v ? "border-black bg-zinc-100" : "border-black/20 hover:border-black"}`}
                  data-testid={`preset-${v}`}
                >
                  ${v}
                </button>
              ))}
            </div>
            <input
              type="number"
              min="1"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              data-testid="topup-amount-input"
              className="w-full border border-black/30 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-black mb-3"
            />
            <button type="submit" data-testid="topup-submit-button" className="w-full klein py-2.5 text-sm font-bold uppercase tracking-wider">
              Add credits
            </button>
            <p className="text-xs text-zinc-500 mt-3 font-mono">Demo mode: credits added instantly without payment.</p>
          </form>

          <div className="mt-6 border border-black/15 p-6 bg-zinc-50">
            <div className="overline mb-3">Pricing</div>
            <ul className="space-y-2 text-sm font-mono">
              <li className="flex justify-between"><span>OTP</span><span className="font-semibold">$0.10</span></li>
              <li className="flex justify-between"><span>Transactional</span><span className="font-semibold">$0.15</span></li>
              <li className="flex justify-between"><span>Promotional</span><span className="font-semibold">$0.20</span></li>
            </ul>
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="overline mb-3">Transactions</div>
          <div className="border border-black/15">
            <table className="w-full text-sm" data-testid="transactions-table">
              <thead className="bg-zinc-50 border-b border-black/15">
                <tr>
                  <th className="text-left px-4 py-3 overline">Date</th>
                  <th className="text-left px-4 py-3 overline">Kind</th>
                  <th className="text-left px-4 py-3 overline">Note</th>
                  <th className="text-right px-4 py-3 overline">Amount</th>
                </tr>
              </thead>
              <tbody>
                {txs.length === 0 && (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-zinc-500 font-mono">No transactions</td></tr>
                )}
                {txs.map((t) => (
                  <tr key={t.id} className="border-b border-black/10 hover:bg-zinc-50">
                    <td className="px-4 py-2.5 font-mono text-xs">{new Date(t.created_at).toLocaleString()}</td>
                    <td className="px-4 py-2.5 font-mono text-xs uppercase">{t.kind.replace(/_/g, " ")}</td>
                    <td className="px-4 py-2.5">{t.note}</td>
                    <td className={`px-4 py-2.5 text-right font-mono font-semibold tabular ${t.amount >= 0 ? "text-[#002FA7]" : "text-[#FF3B30]"}`}>
                      {t.amount >= 0 ? "+" : ""}{t.amount.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
