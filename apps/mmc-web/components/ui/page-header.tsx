import React from 'react';

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 lg:mb-8">
      <div className="min-w-0">
        {eyebrow ? <p className="mb-1 text-xs font-semibold uppercase tracking-[0.08em] text-[#7A6E8F]">{eyebrow}</p> : null}
        <h1 className="text-2xl sm:text-[28px] font-bold tracking-[-0.025em] text-[#25005B]">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-[#5C5170] max-w-2xl leading-relaxed">{subtitle}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
