import { useEffect, useState } from "react";
import { Film, History, Search, Sparkles, Star } from "lucide-react";
import { api } from "../api";
import type {
  ModelInfo,
  RecommendationResponse,
  UserHistoryResponse,
  UserSummary,
} from "../types";
import {
  ErrorState,
  LoadingState,
  MetricKindBadge,
} from "../components/UiPrimitives";

function extractYear(title: string): string | null {
  const match = title.match(/\((\d{4})\)\s*$/);
  return match ? match[1] : null;
}

const POSTER_PALETTES = [
  "from-indigo-600/40 to-slate-900 border-indigo-500/30",
  "from-emerald-600/35 to-slate-900 border-emerald-500/30",
  "from-amber-600/35 to-slate-900 border-amber-500/30",
  "from-sky-600/35 to-slate-900 border-sky-500/30",
  "from-rose-600/35 to-slate-900 border-rose-500/30",
];

export function RecommendationsPage() {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>("bpr_mf");
  const [userIdInput, setUserIdInput] = useState<string>("1");
  const [topK, setTopK] = useState<number>(20);

  const [userSearch, setUserSearch] = useState<string>("");
  const [userOptions, setUserOptions] = useState<UserSummary[]>([]);

  const [recData, setRecData] = useState<RecommendationResponse | null>(null);
  const [historyData, setHistoryData] = useState<UserHistoryResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getModels().then((res) => setModels(res.models)).catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      api
        .getUsers(userSearch, 30, 0)
        .then((res) => setUserOptions(res.users))
        .catch(() => {});
    }, 150);
    return () => clearTimeout(timer);
  }, [userSearch]);

  const runInference = async (uidStr = userIdInput, model = selectedModel, k = topK) => {
    const uid = Number(uidStr.trim());
    if (!Number.isInteger(uid) || uid <= 0) {
      setError("Please enter a valid positive integer User ID.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [recs, hist] = await Promise.all([
        api.getRecommendations(uid, model, k),
        api.getUserHistory(uid, 40),
      ]);
      setRecData(recs);
      setHistoryData(hist);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Recommendation request failed");
      setRecData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runInference("1", "bpr_mf", 20);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-50">Live Movie Recommendations</h1>
          <p className="mt-1 text-sm text-slate-400">
            Real-time PyTorch Top-K scoring over 3,533 movies with training interactions automatically excluded.
          </p>
        </div>
        <MetricKindBadge kind="live" />
      </div>

      {/* Controls */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-3">
            <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
              User ID
            </label>
            <input
              type="text"
              value={userIdInput}
              onChange={(e) => setUserIdInput(e.target.value)}
              placeholder="e.g. 1, 42, 6040"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
              Browse Users
            </label>
            <div className="relative mt-1.5">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Filter user IDs..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-8 pr-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
              Model Checkpoint
            </label>
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              {models.length > 0 ? (
                models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.display_name}
                  </option>
                ))
              ) : (
                <>
                  <option value="bpr_mf">BPR-MF (E64)</option>
                  <option value="lightgcn">LightGCN-E64-L1 (Best)</option>
                </>
              )}
            </select>
          </div>

          <div className="md:col-span-1">
            <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
              Top-K
            </label>
            <select
              value={topK}
              onChange={(e) => setTopK(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              {[5, 10, 15, 20, 30, 50].map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end md:col-span-2">
            <button
              onClick={() => runInference(userIdInput, selectedModel, topK)}
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50 transition cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              Recommend
            </button>
          </div>
        </div>

        {/* Quick user pills */}
        {userOptions.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400 mr-1">Quick select:</span>
            {userOptions.slice(0, 12).map((u) => (
              <button
                key={u.user_id}
                onClick={() => {
                  const idStr = String(u.user_id);
                  setUserIdInput(idStr);
                  runInference(idStr, selectedModel, topK);
                }}
                className={`rounded-md border px-2 py-0.5 text-xs transition cursor-pointer ${
                  String(u.user_id) === userIdInput
                    ? "border-indigo-500 bg-indigo-500/20 text-indigo-200"
                    : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500"
                }`}
              >
                #{u.user_id} ({u.train_interactions})
              </button>
            ))}
          </div>
        )}
      </div>

      {error && <ErrorState message={error} />}
      {loading && <LoadingState message="Running PyTorch inference..." />}

      {!loading && recData && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Recommendations */}
          <div className="space-y-4 xl:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3">
              <div className="text-sm text-slate-200">
                Showing Top <span className="font-semibold text-white">{recData.top_k}</span> for{" "}
                <span className="font-semibold text-indigo-300">User {recData.user_id}</span> using{" "}
                <span className="font-semibold text-emerald-300">{recData.model_display_name}</span>
              </div>
              <span className="text-xs text-slate-400">
                Excluded {recData.excluded_train_interactions} seen training movies
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {recData.recommendations.map((item) => {
                const year = extractYear(item.title);
                const palette = POSTER_PALETTES[item.movie_id % POSTER_PALETTES.length];
                return (
                  <div
                    key={item.movie_id}
                    className="flex gap-3.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 hover:border-slate-700 transition"
                  >
                    {/* Clean fallback poster */}
                    <div
                      className={`flex h-24 w-16 shrink-0 flex-col items-center justify-between rounded-lg border bg-gradient-to-b p-2 ${palette}`}
                    >
                      <span className="text-[10px] font-bold text-slate-200">
                        #{item.rank}
                      </span>
                      <Film className="h-5 w-5 text-slate-200/80" />
                      <span className="text-[10px] font-mono text-slate-300">
                        {year ?? "Movie"}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="truncate text-sm font-semibold text-slate-100" title={item.title}>
                          {item.title}
                        </h3>
                        <span className="shrink-0 rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-xs font-semibold text-sky-300">
                          {item.score.toFixed(4)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        ID: {item.movie_id} · Train pop: {item.train_interactions}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {item.genres_list.map((g) => (
                          <span
                            key={g}
                            className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300"
                          >
                            {g}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* User Interaction History */}
          <div className="xl:col-span-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                  <History className="h-4 w-4 text-indigo-400" />
                  Training History (User {historyData?.user_id})
                </div>
                <span className="text-xs text-slate-400">
                  {historyData?.total_interactions ?? 0} total
                </span>
              </div>
              <div className="mt-3 max-h-[600px] space-y-2 overflow-y-auto pr-1">
                {historyData?.interactions.map((h) => (
                  <div
                    key={h.movie_id}
                    className="flex items-start justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/60 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-slate-200" title={h.title}>
                        {h.title}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">{h.genres}</p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium text-amber-300">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      {h.rating.toFixed(0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
