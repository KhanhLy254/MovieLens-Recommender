import type {
  ComparisonResponse,
  DatasetStatsResponse,
  ErrorAnalysisResponse,
  ExperimentsResponse,
  ModelInfo,
  RecommendationResponse,
  UserGraphResponse,
  UserHistoryResponse,
  UserSummary,
} from "./types";

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) {
        message = String(errBody.detail);
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getDatasetStats: () => fetchJson<DatasetStatsResponse>("/api/dataset/stats"),
  getModels: () => fetchJson<{ models: ModelInfo[] }>("/api/models"),
  getUsers: (search = "", limit = 40, offset = 0) =>
    fetchJson<{ total: number; users: UserSummary[] }>(
      `/api/users?search=${encodeURIComponent(search)}&limit=${limit}&offset=${offset}`
    ),
  getUserHistory: (userId: number, limit = 50) =>
    fetchJson<UserHistoryResponse>(`/api/users/${userId}/history?limit=${limit}`),
  getRecommendations: (userId: number, model: string, topK: number) =>
    fetchJson<RecommendationResponse>(
      `/api/recommendations/${userId}?model=${encodeURIComponent(model)}&top_k=${topK}`
    ),
  getComparison: () => fetchJson<ComparisonResponse>("/api/models/comparison"),
  getExperiments: () => fetchJson<ExperimentsResponse>("/api/experiments"),
  getErrorAnalysis: () => fetchJson<ErrorAnalysisResponse>("/api/analytics/error-analysis"),
  getUserGraph: (userId: number, maxMovies = 18, maxNeighbors = 4) =>
    fetchJson<UserGraphResponse>(
      `/api/graph/${userId}?max_movies=${maxMovies}&max_neighbors=${maxNeighbors}`
    ),
};
