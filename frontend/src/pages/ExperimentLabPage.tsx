import { useEffect, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Award } from "lucide-react";
import { api } from "../api";
import type { ExperimentsResponse } from "../types";
import { ErrorState, LoadingState, MetricKindBadge } from "../components/UiPrimitives";

export function ExperimentLabPage() {
  const [data, setData] = useState<ExperimentsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getExperiments()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load experiments"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState message="Loading experiment results..." />;
  if (error || !data) return <ErrorState message={error ?? "Missing experiment data"} />;

  const { experiments, best_config, embedding_study, layer_study } = data;

  const embChart = [...embedding_study]
    .sort((a, b) => a.embedding_dim - b.embedding_dim)
    .map((r) => ({
      dim: `E${r.embedding_dim}`,
      "Val NDCG@20": Number(r["val_ndcg@20"].toFixed(6)),
      "Test NDCG@20": Number(r["test_ndcg@20"].toFixed(6)),
      "Test Recall@20": Number(r["test_recall@20"].toFixed(6)),
    }));

  const layerChart = [...layer_study]
    .sort((a, b) => a.n_layers - b.n_layers)
    .map((r) => ({
      layers: `L${r.n_layers}`,
      "Val NDCG@20": Number(r["val_ndcg@20"].toFixed(6)),
      "Test NDCG@20": Number(r["test_ndcg@20"].toFixed(6)),
      "Test Recall@20": Number(r["test_recall@20"].toFixed(6)),
    }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-50">Experiment Lab</h1>
          <p className="mt-1 text-sm text-slate-400">
            Ablation studies from <code className="text-indigo-300">experiment_results.csv</code> across embedding dimensions (16, 32, 64, 128) and LightGCN propagation layers (1, 2, 3, 4).
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-950/25 px-3 py-2 text-xs text-amber-200">
          <Award className="h-4 w-4 text-amber-400" />
          Best LightGCN: <strong className="font-mono">{best_config.best_run}</strong> (selected by {best_config.selected_by})
        </div>
      </div>

      {/* Ablation Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-100">
              Embedding Dimension Study (L=3)
            </h2>
            <MetricKindBadge kind="validation" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={embChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="dim" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    borderRadius: "8px",
                    color: "#f8fafc",
                  }}
                />
                <Legend />
                <Line type="monotone" dataKey="Val NDCG@20" stroke="#f59e0b" strokeWidth={2} />
                <Line type="monotone" dataKey="Test NDCG@20" stroke="#6366f1" strokeWidth={2} />
                <Line type="monotone" dataKey="Test Recall@20" stroke="#10b981" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-100">
              LightGCN Layer Depth Study (E=64)
            </h2>
            <MetricKindBadge kind="validation" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={layerChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="layers" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    borderRadius: "8px",
                    color: "#f8fafc",
                  }}
                />
                <Legend />
                <Line type="monotone" dataKey="Val NDCG@20" stroke="#f59e0b" strokeWidth={2} />
                <Line type="monotone" dataKey="Test NDCG@20" stroke="#6366f1" strokeWidth={2} />
                <Line type="monotone" dataKey="Test Recall@20" stroke="#10b981" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Full Experiment Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/70">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase text-slate-400">
            <tr>
              <th className="px-4 py-3">Run Name</th>
              <th className="px-4 py-3">Model</th>
              <th className="px-4 py-3">Study</th>
              <th className="px-4 py-3">Dim</th>
              <th className="px-4 py-3">Layers</th>
              <th className="px-4 py-3">Val Recall@20</th>
              <th className="px-4 py-3">Val NDCG@20</th>
              <th className="px-4 py-3">Test Recall@20</th>
              <th className="px-4 py-3">Test NDCG@20</th>
              <th className="px-4 py-3">Time (s)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {experiments.map((r) => {
              const isBestLgcn = r.run_name === best_config.best_run;
              const isMf = r.run_name === "MF-64";
              return (
                <tr
                  key={r.run_name}
                  className={isBestLgcn ? "bg-amber-950/20" : "hover:bg-slate-800/30"}
                >
                  <td className="px-4 py-3 font-mono font-medium text-slate-100">
                    {r.run_name}
                    {isBestLgcn && (
                      <span className="ml-2 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                        Best LightGCN
                      </span>
                    )}
                    {isMf && (
                      <span className="ml-2 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                        Baseline (Top Test)
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-300">{r.model}</td>
                  <td className="px-4 py-3 text-slate-400">{r.study}</td>
                  <td className="px-4 py-3 font-mono text-slate-300">{r.embedding_dim}</td>
                  <td className="px-4 py-3 font-mono text-slate-300">{r.n_layers}</td>
                  <td className="px-4 py-3 font-mono text-amber-300">{r["val_recall@20"].toFixed(6)}</td>
                  <td className="px-4 py-3 font-mono text-amber-300">{r["val_ndcg@20"].toFixed(6)}</td>
                  <td className="px-4 py-3 font-mono text-emerald-300">{r["test_recall@20"].toFixed(6)}</td>
                  <td className="px-4 py-3 font-mono text-emerald-300">{r["test_ndcg@20"].toFixed(6)}</td>
                  <td className="px-4 py-3 font-mono text-slate-400">{r.train_seconds.toFixed(1)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
