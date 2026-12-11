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
import { AlertTriangle } from "lucide-react";
import { api } from "../api";
import type { ErrorAnalysisResponse } from "../types";
import {
  ErrorState,
  LoadingState,
  MetricKindBadge,
  StatCard,
} from "../components/UiPrimitives";

export function ErrorAnalysisPage() {
  const [data, setData] = useState<ErrorAnalysisResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getErrorAnalysis()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load error analysis"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState message="Loading error & diversity analysis..." />;
  if (error || !data) return <ErrorState message={error ?? "Missing error analysis"} />;

  const { summary, diversity, target_rank_distribution, most_frequently_recommended, limitations } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-50">Error Analysis & Popularity Bias</h1>
          <p className="mt-1 text-sm text-slate-400">
            Diagnostics from LightGCN-E64-L1 Top-20 test predictions across {summary.n_test_users.toLocaleString()} evaluated users.
          </p>
        </div>
        <MetricKindBadge kind="test" />
      </div>

      {/* Hit / Miss & Diversity Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Hits @ 20"
          value={summary.hits_at_20.toLocaleString()}
          subtext={`Hit rate: ${((summary.hits_at_20 / summary.n_test_users) * 100).toFixed(2)}%`}
        />
        <StatCard
          label="Misses @ 20"
          value={summary.misses_at_20.toLocaleString()}
          subtext={`Miss rate: ${(summary.miss_rate_at_20 * 100).toFixed(2)}%`}
        />
        <StatCard
          label="Catalog Coverage"
          value={`${(diversity.catalog_coverage * 100).toFixed(2)}%`}
          subtext={`${diversity.recommended_unique_movies.toLocaleString()} / ${diversity.total_movies.toLocaleString()} movies`}
        />
        <StatCard
          label="Top 10% Concentration"
          value={`${(diversity.top_10_percent_movie_share * 100).toFixed(2)}%`}
          subtext="Share of all Top-20 slots"
        />
        <StatCard
          label="Popularity Ratio"
          value={`${diversity.popularity_ratio.toFixed(2)}x`}
          subtext={`${Math.round(diversity.recommended_avg_train_interactions)} vs ${Math.round(diversity.catalog_avg_train_interactions)} avg train`}
        />
      </div>

      {/* Target Rank Distribution */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-100">
            Target Rank Distribution (Among {summary.hits_at_20} Test Hits)
          </h2>
          <MetricKindBadge kind="test" />
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={target_rank_distribution}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="rank" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0f172a",
                  borderColor: "#334155",
                  borderRadius: "8px",
                  color: "#f8fafc",
                }}
              />
              <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Most Frequently Recommended Movies */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
        <h2 className="mb-4 text-base font-semibold text-slate-100">
          Top 20 Most Frequently Recommended Movies (Offline Test Top-20)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-3 py-2.5">#</th>
                <th className="px-3 py-2.5">Title</th>
                <th className="px-3 py-2.5">Genres</th>
                <th className="px-3 py-2.5">Rec Count</th>
                <th className="px-3 py-2.5">% of Test Users</th>
                <th className="px-3 py-2.5">Train Interactions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {most_frequently_recommended.map((m, idx) => (
                <tr key={m.movie_id} className="hover:bg-slate-800/30">
                  <td className="px-3 py-2 font-mono text-slate-400">{idx + 1}</td>
                  <td className="px-3 py-2 font-medium text-slate-100">{m.title}</td>
                  <td className="px-3 py-2 text-xs text-slate-400">{m.genres}</td>
                  <td className="px-3 py-2 font-mono text-indigo-300">
                    {m.recommended_count.toLocaleString()}
                  </td>
                  <td className="px-3 py-2 font-mono text-amber-300">{m.user_coverage_pct}%</td>
                  <td className="px-3 py-2 font-mono text-slate-300">
                    {m.train_interactions.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Model Limitations */}
      <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-5">
        <div className="flex items-center gap-2 text-base font-semibold text-amber-200">
          <AlertTriangle className="h-5 w-5 text-amber-400" />
          Key Model Limitations
        </div>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-300">
          {limitations.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
