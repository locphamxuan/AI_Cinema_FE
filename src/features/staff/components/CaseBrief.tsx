import type { SupportCase } from '@/types/support';
import { caseBrief } from '../caseSummary';

/** The case at a glance: one short labelled row per fact, instead of a box of running text for each. */
export function CaseBrief({ c }: { c: SupportCase }) {
  const rows = caseBrief(c);
  if (!rows.length) return null;
  return (
    <dl aria-label="Tóm tắt yêu cầu" className="divide-y divide-border rounded-lg border border-border bg-card px-3 text-xs">
      {rows.map(({ label, lines }) => (
        <div key={label} className="grid gap-x-3 gap-y-0.5 py-2 sm:grid-cols-[7rem_1fr]">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 space-y-0.5 leading-relaxed break-words text-foreground">
            {lines.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}
