import { Check } from "lucide-react";
import type { ReactNode } from "react";

export function MobilePlan({
  id,
  name,
  amount,
  period,
  daily,
  badge,
  detail,
  selected,
  disabled,
  onSelect,
}: {
  id: string;
  name: string;
  amount: string;
  period?: string;
  daily?: string;
  badge?: string;
  detail?: string;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <label
      className={`relative flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border bg-surface px-2 pb-3 pt-8 text-center shadow-sm [overflow-wrap:anywhere] focus-within:ring-2 focus-within:ring-blue-500 ${selected ? "border-blue-500 ring-1 ring-blue-500" : "border-surface-border"} ${disabled ? "opacity-70" : "cursor-pointer"}`}
    >
      <input
        className="sr-only"
        type="radio"
        name="xconnect-plan"
        value={id}
        checked={selected}
        disabled={disabled}
        onChange={onSelect}
      />
      {badge && (
        <span className="absolute left-0 top-0 max-w-[78%] truncate rounded-br-xl rounded-tl-2xl bg-orange-100 px-2 py-1 text-xs font-semibold text-orange-800">
          {badge}
        </span>
      )}
      <span
        aria-hidden
        className={`absolute right-2 top-2 grid size-5 place-items-center rounded-full border ${selected ? "border-blue-600 bg-blue-600 text-white" : "border-surface-border"}`}
      >
        {selected && <Check size={14} strokeWidth={3} />}
      </span>
      <span className="font-semibold leading-tight">{name}</span>
      <span className={selected ? "text-blue-600 dark:text-blue-400" : ""}>
        <strong className="text-2xl tabular-nums">{amount}</strong>
        <span className="text-xs">{period}</span>
      </span>
      {daily && (
        <span className="rounded-lg bg-blue-50 px-2 py-1 text-sm font-semibold text-blue-700">
          {daily}
        </span>
      )}
      {detail && (
        <span className="text-xs leading-5 text-text-muted">{detail}</span>
      )}
    </label>
  );
}

export function PlanSummary({
  zh,
  name,
  features,
}: {
  zh: boolean;
  name: string;
  features: string[];
}) {
  return (
    <section
      aria-live="polite"
      className="my-4 space-y-3 rounded-2xl border border-surface-border bg-surface p-4 shadow-sm"
    >
      <h2 className="font-bold">{zh ? "订单摘要" : "Order summary"}</h2>
      <p className="font-semibold text-blue-600 dark:text-blue-400">{name}</p>
      {features.filter(Boolean).map((item, i) => (
        <p key={i} className="flex gap-2 text-sm leading-5 text-text-muted">
          <Check
            aria-hidden
            size={17}
            className="mt-0.5 shrink-0 rounded-full bg-blue-600 p-0.5 text-white"
          />
          {item}
        </p>
      ))}
    </section>
  );
}

export function PlanBar({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-xl flex items-center justify-between gap-2 rounded-t-2xl border border-surface-border bg-surface p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgba(30,64,175,0.09)]">
      {children}
    </div>
  );
}

export function DailyPriceNote({ zh }: { zh: boolean }) {
  return (
    <p className="my-3 text-xs leading-5 text-text-muted">
      {zh
        ? "日均价按月付 30 天、年付 365 天估算，按所选周期收费。"
        : "Daily estimates use 30 days per month and 365 per year. Billed per selected period."}
    </p>
  );
}
