import { useEffect, useMemo, useState } from "react";
import { Network, RefreshCw } from "lucide-react";
import { api } from "../api";
import type { GraphNode, UserGraphResponse } from "../types";
import { ErrorState, LoadingState } from "../components/UiPrimitives";

export function GraphVisualizationPage() {
  const [userIdInput, setUserIdInput] = useState<string>("1");
  const [maxMovies, setMaxMovies] = useState<number>(16);
  const [maxNeighbors, setMaxNeighbors] = useState<number>(4);
  const [graph, setGraph] = useState<UserGraphResponse | null>(null);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadGraph = async (uidStr = userIdInput, moviesLimit = maxMovies, neighLimit = maxNeighbors) => {
    const uid = Number(uidStr.trim());
    if (!Number.isInteger(uid) || uid <= 0) {
      setError("Enter a valid positive integer User ID.");
      return;
    }
    setLoading(true);
    setError(null);
    setSelectedNode(null);
    try {
      const res = await api.getUserGraph(uid, moviesLimit, neighLimit);
      setGraph(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load user graph");
      setGraph(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGraph("1", 16, 4);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const layout = useMemo(() => {
    if (!graph) return { positions: new Map<string, { x: number; y: number }>() };
    const positions = new Map<string, { x: number; y: number }>();

    const targetUser = graph.nodes.find((n) => n.type === "user");
    const movies = graph.nodes.filter((n) => n.type === "movie");
    const neighbors = graph.nodes.filter((n) => n.type === "neighbor_user");

    const width = 900;
    const height = 560;

    if (targetUser) {
      positions.set(targetUser.id, { x: 130, y: height / 2 });
    }

    movies.forEach((m, idx) => {
      const y = ((idx + 1) / (movies.length + 1)) * (height - 40) + 20;
      positions.set(m.id, { x: width * 0.5, y });
    });

    neighbors.forEach((u, idx) => {
      const y = ((idx + 1) / (neighbors.length + 1)) * (height - 120) + 60;
      positions.set(u.id, { x: width - 130, y });
    });

    return { positions };
  }, [graph]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-50">Bipartite User-Item Graph</h1>
        <p className="mt-1 text-sm text-slate-400">
          Scalable local ego-graph visualization showing a selected user&apos;s training interactions and 2-hop co-rating neighbor users (capped to avoid full-graph rendering).
        </p>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-end gap-4 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div>
          <label className="block text-xs font-medium uppercase text-slate-400">User ID</label>
          <input
            type="text"
            value={userIdInput}
            onChange={(e) => setUserIdInput(e.target.value)}
            className="mt-1 w-32 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase text-slate-400">
            Max Movies ({maxMovies})
          </label>
          <input
            type="range"
            min={5}
            max={30}
            value={maxMovies}
            onChange={(e) => setMaxMovies(Number(e.target.value))}
            className="mt-2 w-36 accent-indigo-500"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase text-slate-400">
            2-Hop Neighbors ({maxNeighbors})
          </label>
          <input
            type="range"
            min={0}
            max={8}
            value={maxNeighbors}
            onChange={(e) => setMaxNeighbors(Number(e.target.value))}
            className="mt-2 w-36 accent-indigo-500"
          />
        </div>
        <button
          onClick={() => loadGraph(userIdInput, maxMovies, maxNeighbors)}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 transition cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" />
          Render Subgraph
        </button>
      </div>

      {error && <ErrorState message={error} />}
      {loading && <LoadingState message="Building user-item subgraph..." />}

      {!loading && graph && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 xl:col-span-9">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>
                Showing {graph.shown_movies} of {graph.total_user_interactions} training movies for User {graph.user_id}
              </span>
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" /> Target User
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Rated Movie
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> 2-Hop Neighbor User
                </span>
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950">
              <svg viewBox="0 0 900 560" className="h-[520px] w-full min-w-[700px]">
                {/* Edges */}
                {graph.edges.map((e, idx) => {
                  const src = layout.positions.get(e.source);
                  const dst = layout.positions.get(e.target);
                  if (!src || !dst) return null;
                  const isPrimary = e.type === "rated";
                  return (
                    <line
                      key={`${e.source}-${e.target}-${idx}`}
                      x1={src.x}
                      y1={src.y}
                      x2={dst.x}
                      y2={dst.y}
                      stroke={isPrimary ? "#6366f1" : "#f59e0b"}
                      strokeOpacity={isPrimary ? 0.55 : 0.28}
                      strokeWidth={isPrimary ? (e.rating >= 5 ? 2.2 : 1.3) : 1}
                    />
                  );
                })}

                {/* Nodes */}
                {graph.nodes.map((n) => {
                  const pos = layout.positions.get(n.id);
                  if (!pos) return null;
                  const fill =
                    n.type === "user"
                      ? "#6366f1"
                      : n.type === "movie"
                        ? "#10b981"
                        : "#f59e0b";
                  const r = n.type === "user" ? 18 : n.type === "neighbor_user" ? 12 : 8;
                  const isSelected = selectedNode?.id === n.id;

                  return (
                    <g
                      key={n.id}
                      onClick={() => setSelectedNode(n)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r={r}
                        fill={fill}
                        stroke={isSelected ? "#ffffff" : "#0f172a"}
                        strokeWidth={isSelected ? 3 : 1.5}
                      />
                      <text
                        x={n.type === "user" ? pos.x - 24 : pos.x + r + 8}
                        y={pos.y + 4}
                        textAnchor={n.type === "user" ? "end" : "start"}
                        className="fill-slate-200 text-[11px]"
                      >
                        {n.label.length > 34 ? `${n.label.slice(0, 32)}…` : n.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Node Inspector */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 xl:col-span-3">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3 text-sm font-semibold text-slate-100">
              <Network className="h-4 w-4 text-indigo-400" />
              Node Inspector
            </div>
            {selectedNode ? (
              <div className="mt-4 space-y-2.5 text-sm">
                <div>
                  <p className="text-xs text-slate-400">Node</p>
                  <p className="font-semibold text-slate-100">{selectedNode.label}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Type</p>
                  <p className="capitalize text-indigo-300">{selectedNode.type.replace("_", " ")}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Training Graph Degree</p>
                  <p className="font-mono text-slate-200">{selectedNode.degree}</p>
                </div>
                {selectedNode.genres && (
                  <div>
                    <p className="text-xs text-slate-400">Genres</p>
                    <p className="text-slate-300">{selectedNode.genres}</p>
                  </div>
                )}
                {selectedNode.rating !== undefined && (
                  <div>
                    <p className="text-xs text-slate-400">User Rating</p>
                    <p className="font-mono text-amber-300">{selectedNode.rating.toFixed(1)}</p>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-4 text-xs text-slate-400">
                Click any user or movie node in the graph to inspect its degree, genres, and interaction rating.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
