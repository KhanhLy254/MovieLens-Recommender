import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, Cpu, Database, Film, Layers, Users } from "lucide-react";
import { api } from "../api";
import type { DatasetStatsResponse, ModelInfo } from "../types";
import {
  ErrorState,
  LoadingState,
  MetricKindBadge,
  StatCard,
} from "../components/UiPrimitives";

export function DashboardPage({
  onNavigate,
}: {
  onNavigate: (tab: string) => void;
}) {
  const [stats, setStats] = useState<DatasetStatsResponse | null>(null);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.getDatasetStats(), api.getModels()])
      .then(([s, m]) => {
        setStats(s);
        setModels(m.models);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState message="Loading MovieLens 1M summary..." />;
  if (error || !stats) return <ErrorState message={error ?? "Missing dataset stats"} />;

  const { dataset_info, best_config, metrics } = stats;

  const splitChartData = [
    { split: "Train", interactions: dataset_info.n_train },
    { split: "Validation", interactions: dataset_info.n_validation },
    { split: "Test", interactions: dataset_info.n_test },
  ];

  const modelTestChartData = [
    {
      model: "BPR-MF (E64)",
      "Recall@20": Number(metrics.MF["recall@20"].toFixed(6)),
      "NDCG@20": Number(metrics.MF["ndcg@20"].toFixed(6)),
    },
    {
      model: "LightGCN-E64-L1",
      "Recall@20": Number(metrics.LightGCN_best["recall@20"].toFixed(6)),
      "NDCG@20": Number(metrics.LightGCN_best["ndcg@20"].toFixed(6)),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-50">System Overview</h1>
          <p className="mt-1 text-sm text-slate-400">
            MovieLens 1M implicit-feedback recommendation system powered by pretrained PyTorch BPR-MF and LightGCN checkpoints.
          </p>
        </div>
        <button
          onClick={() => onNavigate("recommendations")}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 transition cursor-pointer"
        >
          Try Live Recommendations
        </button>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Users"
          value={dataset_info.n_users.toLocaleString()}
          subtext={`Positive rating ≥ ${dataset_info.positive_rating_threshold.toFixed(1)}`}
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          label="Movies"
          value={dataset_info.n_items.toLocaleString()}
          subtext="Catalog items in training graph"
          icon={<Film className="h-4 w-4" />}
        />
        <StatCard
          label="Training Interactions"
          value={dataset_info.n_train.toLocaleString()}
          subtext={`Split: ${dataset_info.split_strategy}`}
          icon={<Database className="h-4 w-4" />}
        />
        <StatCard
          label="Loaded Models"
          value={models.length}
          badge="PyTorch CPU"
          subtext={models.map((m) => m.display_name).join(" · ")}
          icon={<Cpu className="h-4 w-4" />}
        />
      </div>

      {/* Best Validation Config & Offline Test Scores */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Layers className="h-4 w-4 text-amber-400" />
              Best LightGCN Configuration
            </div>
            <MetricKindBadge kind="validation" />
          </div>
          <div className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-400">Run Name</span>
              <span className="font-mono font-semibold text-amber-300">{best_config.best_run}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Selection Criterion</span>
              <span className="text-slate-200">{best_config.selected_by}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Embedding Dim / Layers</span>
              <span className="font-mono text-slate-200">
                {best_config.embedding_dim} / {best_config.n_layers}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Validation NDCG@20</span>
              <span className="font-mono font-semibold text-amber-300">
                {best_config["best_validation_ndcg@20"].toFixed(6)}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Activity className="h-4 w-4 text-emerald-400" />
              BPR-MF (E64) Performance
            </div>
            <MetricKindBadge kind="test" />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-slate-950/70 p-3 border border-slate-800/80">
              <p className="text-xs text-slate-400">Test Recall@20</p>
              <p className="mt-1 font-mono text-xl font-bold text-emerald-300">
                {metrics.MF["recall@20"].toFixed(6)}
              </p>
            </div>
            <div className="rounded-lg bg-slate-950/70 p-3 border border-slate-800/80">
              <p className="text-xs text-slate-400">Test NDCG@20</p>
              <p className="mt-1 font-mono text-xl font-bold text-emerald-300">
                {metrics.MF["ndcg@20"].toFixed(6)}
              </p>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Evaluated on {metrics.MF.n_eval_users.toLocaleString()} test users (full-catalog ranking). Slightly outperforms LightGCN-E64-L1 on test metrics.
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Activity className="h-4 w-4 text-indigo-400" />
              LightGCN-E64-L1 Performance
            </div>
            <MetricKindBadge kind="test" />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-slate-950/70 p-3 border border-slate-800/80">
              <p className="text-xs text-slate-400">Test Recall@20</p>
              <p className="mt-1 font-mono text-xl font-bold text-indigo-300">
                {metrics.LightGCN_best["recall@20"].toFixed(6)}
              </p>
            </div>
            <div className="rounded-lg bg-slate-950/70 p-3 border border-slate-800/80">
              <p className="text-xs text-slate-400">Test NDCG@20</p>
              <p className="mt-1 font-mono text-xl font-bold text-indigo-300">
                {metrics.LightGCN_best["ndcg@20"].toFixed(6)}
              </p>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Evaluated on {metrics.LightGCN_best.n_eval_users.toLocaleString()} test users. Best among tested LightGCN models by validation NDCG@20.
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-100">
              Offline Test Metrics Comparison
            </h2>
            <MetricKindBadge kind="test" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={modelTestChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="model" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    borderRadius: "8px",
                    color: "#f8fafc",
                  }}
                />
                <Bar dataKey="Recall@20" fill="#6366f1" radius={[6, 6, 0, 0]} />
                <Bar dataKey="NDCG@20" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-100">
              Dataset Split Distribution (Positive Interactions)
            </h2>
            <span className="text-xs text-slate-400">
              Total: {dataset_info.n_positive_interactions.toLocaleString()}
            </span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={splitChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="split" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    borderRadius: "8px",
                    color: "#f8fafc",
                  }}
                />
                <Bar dataKey="interactions" fill="#38bdf8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
