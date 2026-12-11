import type { ReactNode } from "react";
import { AlertCircle, Loader2 } from "lucide-react";

export function StatCard({
  label,
  value,
  subtext,
  badge,
  icon,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  badge?: string;
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
          {label}
        </span>
        {icon && <span className="text-indigo-400">{icon}</span>}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-2xl font-semibold text-slate-50">{value}</span>
        {badge && (
          <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-300 border border-indigo-500/30">
            {badge}
          </span>
        )}
      </div>
      {subtext && <p className="mt-1.5 text-xs text-slate-400">{subtext}</p>}
    </div>
  );
}

export function MetricKindBadge({
  kind,
}: {
  kind: "test" | "validation" | "live";
}) {
  const styles = {
    test: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    validation: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    live: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  };
  const labels = {
    test: "Offline Test Metric",
    validation: "Validation Metric",
    live: "Live Prediction Score",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${styles[kind]}`}
    >
      {labels[kind]}
    </span>
  );
}

export function LoadingState({ message = "Loading data..." }: { message?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 rounded-xl border border-slate-800 bg-slate-900/50 py-14 text-slate-300">
      <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
      <span className="text-sm">{message}</span>
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-950/30 p-4 text-rose-200">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
      <div>
        <p className="text-sm font-medium">Error</p>
        <p className="mt-0.5 text-xs text-rose-300">{message}</p>
      </div>
    </div>
  );
}
