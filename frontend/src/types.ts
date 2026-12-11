export interface DatasetInfo {
  positive_rating_threshold: number;
  split_strategy: string;
  n_users: number;
  n_items: number;
  n_positive_interactions: number;
  n_train: number;
  n_validation: number;
  n_test: number;
  seed: number;
}

export interface BestConfig {
  selected_by: string;
  best_run: string;
  embedding_dim: number;
  n_layers: number;
  "best_validation_ndcg@20": number;
  "test_recall@20": number;
  "test_ndcg@20": number;
  training_config: {
    epochs: number;
    batch_size: number;
    eval_every: number;
    patience: number;
    lr: number;
    reg: number;
    embedding_dim: number;
    n_layers: number;
  };
}

export interface MetricsSummary {
  dataset: string;
  positive_rating_threshold: number;
  evaluation: string;
  k: number;
  MF: {
    "recall@20": number;
    "ndcg@20": number;
    n_eval_users: number;
  };
  LightGCN_best: {
    run: string;
    embedding_dim: number;
    n_layers: number;
    "recall@20": number;
    "ndcg@20": number;
    n_eval_users: number;
  };
  error_analysis: {
    n_test_users: number;
    hits_at_20: number;
    misses_at_20: number;
    miss_rate_at_20: number;
    interpretation: string;
  };
}

export interface DatasetStatsResponse {
  dataset_info: DatasetInfo;
  best_config: BestConfig;
  metrics: MetricsSummary;
}

export interface ModelInfo {
  id: "bpr_mf" | "lightgcn";
  name: string;
  display_name: string;
  model_type: string;
  embedding_dim: number;
  n_layers: number;
  checkpoint: string;
  loaded: boolean;
  description: string;
}

export interface UserSummary {
  user_id: number;
  user_idx: number;
  train_interactions: number;
}

export interface UserHistoryItem {
  movie_id: number;
  item_idx: number;
  title: string;
  genres: string;
  rating: number;
  timestamp: number;
}

export interface UserHistoryResponse {
  user_id: number;
  user_idx: number;
  total_interactions: number;
  interactions: UserHistoryItem[];
}

export interface RecommendationItem {
  rank: number;
  movie_id: number;
  item_idx: number;
  title: string;
  genres: string;
  genres_list: string[];
  score: number;
  train_interactions: number;
}

export interface RecommendationResponse {
  user_id: number;
  user_idx: number;
  model: string;
  model_display_name: string;
  score_type: string;
  top_k: number;
  excluded_train_interactions: number;
  recommendations: RecommendationItem[];
}

export interface ExperimentRow {
  run_name: string;
  model: string;
  study: string;
  embedding_dim: number;
  n_layers: number;
  best_epoch: number;
  "val_recall@20": number;
  "val_ndcg@20": number;
  "test_recall@20": number;
  "test_ndcg@20": number;
  train_seconds: number;
}

export interface ExperimentsResponse {
  experiments: ExperimentRow[];
  best_config: BestConfig;
  embedding_study: ExperimentRow[];
  layer_study: ExperimentRow[];
}

export interface ComparisonResponse {
  metrics_summary: MetricsSummary;
  best_lightgcn_config: BestConfig;
  bpr_mf: ExperimentRow | null;
  lightgcn_best: ExperimentRow | null;
  notes: {
    selection_criterion: string;
    test_comparison: string;
  };
}

export interface DiversityMetrics {
  total_movies: number;
  recommended_unique_movies: number;
  catalog_coverage: number;
  top_10_percent_movie_share: number;
  recommended_avg_train_interactions: number;
  catalog_avg_train_interactions: number;
  popularity_ratio: number;
}

export interface ErrorAnalysisResponse {
  summary: {
    n_test_users: number;
    hits_at_20: number;
    misses_at_20: number;
    miss_rate_at_20: number;
    interpretation: string;
  };
  diversity: DiversityMetrics;
  target_rank_distribution: { rank: number; count: number }[];
  most_frequently_recommended: {
    movie_id: number;
    title: string;
    genres: string;
    recommended_count: number;
    user_coverage_pct: number;
    train_interactions: number;
  }[];
  sample_hits: {
    user_id: number;
    target_movie_id: number;
    target_movie_title: string;
    target_rank: number;
    hit_at_20: boolean;
  }[];
  sample_misses: {
    user_id: number;
    target_movie_id: number;
    target_movie_title: string;
    hit_at_20: boolean;
    error_type: string;
  }[];
  limitations: string[];
}

export interface GraphNode {
  id: string;
  label: string;
  type: "user" | "movie" | "neighbor_user";
  is_target?: boolean;
  genres?: string;
  rating?: number;
  degree: number;
}

export interface GraphEdge {
  source: string;
  target: string;
  rating: number;
  type: "rated" | "co_rated";
}

export interface UserGraphResponse {
  user_id: number;
  total_user_interactions: number;
  shown_movies: number;
  nodes: GraphNode[];
  edges: GraphEdge[];
}
