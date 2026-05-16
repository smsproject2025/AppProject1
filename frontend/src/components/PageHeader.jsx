import React from "react";

export default function PageHeader({ title, subtitle, actions, testid = "page-header" }) {
  return (
    <div className="px-10 pt-10 pb-6 border-b border-black/15 flex flex-wrap items-end justify-between gap-4" data-testid={testid}>
      <div>
        <div className="overline mb-2">{subtitle || "Console"}</div>
        <h1 className="font-display text-4xl sm:text-5xl tracking-tighter leading-none">{title}</h1>
      </div>
      {actions && <div className="flex items-center gap-3">{actions}</div>}
    </div>
  );
}
