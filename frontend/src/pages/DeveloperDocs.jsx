import React from "react";
import PageHeader from "@/components/PageHeader";

const CodeBlock = ({ children, lang = "bash" }) => (
  <pre className="bg-zinc-950 text-zinc-100 p-4 font-mono text-xs overflow-x-auto border border-black">
    <div className="overline text-zinc-500 mb-2">{lang}</div>
    <code>{children}</code>
  </pre>
);

export default function DeveloperDocs() {
  const base = `${window.location.origin}/api`;
  return (
    <div>
      <PageHeader title="Developer" subtitle="API Reference" />
      <div className="px-10 py-8 max-w-4xl space-y-10">

        <section>
          <h2 className="font-display text-3xl mb-3">Quick start</h2>
          <p className="text-sm text-zinc-700 leading-relaxed mb-4">
            All developer endpoints sit under <code className="font-mono text-xs bg-zinc-100 px-1.5 py-0.5">/api/v1</code> and authenticate via the <code className="font-mono text-xs bg-zinc-100 px-1.5 py-0.5">X-API-Key</code> header. Generate a key from the API Keys page.
          </p>
          <div className="border border-black/15 p-4 bg-zinc-50">
            <div className="overline mb-1">Base URL</div>
            <code className="font-mono text-sm">{base}</code>
          </div>
        </section>

        <section>
          <h3 className="font-display text-2xl mb-3">POST /v1/send</h3>
          <p className="text-sm text-zinc-700 mb-3">Send a single SMS. Returns immediately with a job id; deliverability is tracked async.</p>
          <CodeBlock lang="curl">{`curl -X POST ${base}/v1/send \\
  -H "X-API-Key: psk_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{
    "to": "+14155551234",
    "body": "Hi Alex, your code is 482917",
    "category": "otp",
    "idempotency_key": "user-482-2026-02-15"
  }'`}</CodeBlock>
          <div className="mt-3 overline mb-1">Response · 200</div>
          <CodeBlock lang="json">{`{
  "job_id": "8f3e2c1a-...",
  "status": "queued",
  "rate": 0.10
}`}</CodeBlock>
        </section>

        <section>
          <h3 className="font-display text-2xl mb-3">GET /v1/balance</h3>
          <CodeBlock lang="curl">{`curl ${base}/v1/balance -H "X-API-Key: psk_live_..."`}</CodeBlock>
        </section>

        <section>
          <h3 className="font-display text-2xl mb-3">GET /v1/messages/{`{id}`}</h3>
          <p className="text-sm text-zinc-700 mb-3">Fetch a single message's status & provider id.</p>
          <CodeBlock lang="curl">{`curl ${base}/v1/messages/<job_id> -H "X-API-Key: psk_live_..."`}</CodeBlock>
        </section>

        <section>
          <h3 className="font-display text-2xl mb-3">Node.js SDK example</h3>
          <CodeBlock lang="javascript">{`import axios from "axios";

const pulse = axios.create({
  baseURL: "${base}",
  headers: { "X-API-Key": process.env.PULSE_API_KEY }
});

const res = await pulse.post("/v1/send", {
  to: "+14155551234",
  body: "Welcome to Acme!",
  category: "transactional"
});

console.log(res.data.job_id);`}</CodeBlock>
        </section>

        <section>
          <h3 className="font-display text-2xl mb-3">Python SDK example</h3>
          <CodeBlock lang="python">{`import os, requests

API = "${base}"
HEADERS = {"X-API-Key": os.environ["PULSE_API_KEY"]}

r = requests.post(f"{API}/v1/send", json={
    "to": "+14155551234",
    "body": "Your OTP is 482917",
    "category": "otp"
}, headers=HEADERS)
print(r.json())`}</CodeBlock>
        </section>

        <section>
          <h3 className="font-display text-2xl mb-3">Webhooks</h3>
          <p className="text-sm text-zinc-700 mb-3">Register an endpoint from the Webhooks page. Payload structure:</p>
          <CodeBlock lang="json">{`{
  "event": "message.delivered",
  "payload": {
    "message_id": "8f3e2c1a-...",
    "to": "+14155551234",
    "provider_message_id": "mock_a1b2c3"
  },
  "timestamp": "2026-02-15T12:34:56.789Z"
}`}</CodeBlock>
          <p className="text-sm text-zinc-700 mt-3">Respond with <code className="font-mono text-xs bg-zinc-100 px-1.5 py-0.5">200</code> to acknowledge. PulseSMS retries with exponential backoff on 5xx for up to 1 hour.</p>
        </section>

        <section>
          <h3 className="font-display text-2xl mb-3">Rate cards</h3>
          <table className="w-full text-sm border border-black/15">
            <thead className="bg-zinc-50">
              <tr>
                <th className="text-left px-4 py-3 overline">Category</th>
                <th className="text-left px-4 py-3 overline">Rate / msg (USD)</th>
                <th className="text-left px-4 py-3 overline">Use case</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-black/10"><td className="px-4 py-2 font-mono">otp</td><td className="px-4 py-2 font-mono font-semibold">$0.10</td><td className="px-4 py-2">2FA, password reset, authentication codes</td></tr>
              <tr className="border-t border-black/10"><td className="px-4 py-2 font-mono">transactional</td><td className="px-4 py-2 font-mono font-semibold">$0.15</td><td className="px-4 py-2">Order updates, shipping, alerts</td></tr>
              <tr className="border-t border-black/10"><td className="px-4 py-2 font-mono">promotional</td><td className="px-4 py-2 font-mono font-semibold">$0.20</td><td className="px-4 py-2">Marketing campaigns, offers</td></tr>
            </tbody>
          </table>
        </section>

        <section>
          <h3 className="font-display text-2xl mb-3">Compliance disclosures</h3>
          <div className="border border-black/15 p-5 bg-zinc-50 space-y-3 text-sm">
            <p><strong className="font-mono">Promotional:</strong> Include identifiable sender brand and an opt-out instruction (e.g., "Reply STOP to opt-out").</p>
            <p><strong className="font-mono">OTP:</strong> Never include marketing copy. Limit to verification context with a TTL.</p>
            <p><strong className="font-mono">DLT (India):</strong> Register sender ID and template body before high-volume promotional traffic.</p>
          </div>
        </section>

      </div>
    </div>
  );
}
