import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CheckCircle2, Info } from "lucide-react";
import { api } from "../api";
import type { ComparisonResponse } from "../types";
import { ErrorState, LoadingState, MetricKindBadge } from "../components/UiPrimitives";

export function ComparisonPage() {
  const [data, setData] = useState<ComparisonResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getComparison()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load comparison"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState message="Loading model comparison..." />;
  if (error || !data) return <ErrorState message={error ?? "Missing comparison data"} />;

  const { bpr_mf, lightgcn_best, best_lightgcn_config, notes } = data;

  const recallChart = [
    {
      model: "BPR-MF (E64)",
      Validation: bpr_mf ? Number(bpr_mf["val_recall@20"].toFixed(6)) : 0,
      Test: bpr_mf ? Number(bpr_mf["test_recall@20"].toFixed(6)) : 0,
    },
    {
      model: "LightGCN-E64-L1",
      Validation: lightgcn_best ? Number(lightgcn_best["val_recall@20"].toFixed(6)) : 0,
      Test: lightgcn_best ? Number(lightgcn_best["test_recall@20"].toFixed(6)) : 0,
    },
  ];

  const ndcgChart = [
    {
      model: "BPR-MF (E64)",
      Validation: bpr_mf ? Number(bpr_mf["val_ndcg@20"].toFixed(6)) : 0,
      Test: bpr_mf ? Number(bpr_mf["test_ndcg@20"].toFixed(6)) : 0,
    },
    {
      model: "LightGCN-E64-L1",
      Validation: lightgcn_best ? Number(lightgcn_best["val_ndcg@20"].toFixed(6)) : 0,
      Test: lightgcn_best ? Number(lightgcn_best["test_ndcg@20"].toFixed(6)) : 0,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-50">Model Comparison: BPR-MF vs LightGCN</h1>
        <p className="mt-1 text-sm text-slate-400">
          Side-by-side comparison of validation selection metrics and held-out offline test metrics on MovieLens 1M.
        </p>
      </div>

      {/* Scientific accuracy banner */}
      <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/25 p-4 text-sm text-slate-200">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-indigo-400" />
          <div className="space-y-1">
            <p className="font-semibold text-indigo-200">Experimental Findings</p>
            <p className="text-xs text-slate-300">{notes.selection_criterion}</p>
            <p className="text-xs text-slate-300">{notes.test_comparison}</p>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-100">Recall@20 (Validation vs Test)</h2>
            <div className="flex gap-2">
              <MetricKindBadge kind="validation" />
              <MetricKindBadge kind="test" />
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={recallChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="model" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} domain={[0, 0.15]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    borderRadius: "8px",
                    color: "#f8fafc",
                  }}
                />
                <Legend />
                <Bar dataKey="Validation" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Test" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-100">NDCG@20 (Validation vs Test)</h2>
            <div className="flex gap-2">
              <MetricKindBadge kind="validation" />
              <MetricKindBadge kind="test" />
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ndcgChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="model" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} domain={[0, 0.06]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    borderRadius: "8px",
                    color: "#f8fafc",
                  }}
                />
                <Legend />
                <Bar dataKey="Validation" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Test" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Detailed Comparison Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/70">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase text-slate-400">
            <tr>
              <th className="px-4 py-3">Model</th>
              <th className="px-4 py-3">Dim</th>
              <th className="px-4 py-3">Layers</th>
              <th className="px-4 py-3">Val Recall@20</th>
              <th className="px-4 py-3">Val NDCG@20</th>
              <th className="px-4 py-3">Test Recall@20</th>
              <th className="px-4 py-3">Test NDCG@20</th>
              <th className="px-4 py-3">Train Time (s)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {[bpr_mf, lightgcn_best].filter(Boolean).map((row) => (
              <tr key={row!.run_name} className="hover:bg-slate-800/30">
                <td className="px-4 py-3 font-medium text-slate-100">
                  <div className="flex items-center gap-2">
                    <span>{row!.run_name}</span>
                    {row!.run_name === "MF-64" && (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" /> Higher Test Score
                      </span>
                    )}
                    {row!.run_name === best_lightgcn_config.best_run && (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-300">
                        Best LightGCN (Val NDCG@20)
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 font-mono text-slate-300">{row!.embedding_dim}</td>
                <td className="px-4 py-3 font-mono text-slate-300">{row!.n_layers}</td>
                <td className="px-4 py-3 font-mono text-amber-300">{row!["val_recall@20"].toFixed(6)}</td>
                <td className="px-4 py-3 font-mono text-amber-300">{row!["val_ndcg@20"].toFixed(6)}</td>
                <td className="px-4 py-3 font-mono font-semibold text-emerald-300">
                  {row!["test_recall@20"].toFixed(6)}
                </td>
                <td className="px-4 py-3 font-mono font-semibold text-emerald-300">
                  {row!["test_ndcg@20"].toFixed(6)}
                </td>
                <td className="px-4 py-3 font-mono text-slate-400">{row!.train_seconds.toFixed(1)}s</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
