import json
from collections import Counter
from typing import Any

import pandas as pd
import torch

from .config import DATA_DIR, MODEL_REGISTRY, RESULTS_DIR
from .models import BPRMF, LightGCN


class RecommenderService:
    """Loads MovieLens 1M artifacts, caches PyTorch models, and serves live inference & analytics."""

    def __init__(self) -> None:
        self.user2idx: dict[int, int] = {}
        self.idx2user: dict[int, int] = {}
        self.movie2idx: dict[int, int] = {}
        self.idx2movie: dict[int, int] = {}

        self.movies_df: pd.DataFrame = pd.DataFrame()
        self.movie_meta: dict[int, dict[str, Any]] = {}
        self.item_idx_to_meta: dict[int, dict[str, Any]] = {}

        self.train_df: pd.DataFrame = pd.DataFrame()
        self.val_df: pd.DataFrame = pd.DataFrame()
        self.test_df: pd.DataFrame = pd.DataFrame()

        self.user_train_items: dict[int, list[int]] = {}
        self.user_train_history: dict[int, list[dict[str, Any]]] = {}
        self.item_popularity: dict[int, int] = {}

        self.dataset_info: dict[str, Any] = {}
        self.best_config: dict[str, Any] = {}
        self.metrics: dict[str, Any] = {}
        self.experiment_results: list[dict[str, Any]] = []
        self.error_summary: dict[str, Any] = {}
        self.diversity_metrics: dict[str, Any] = {}
        self.error_analysis_payload: dict[str, Any] = {}

        self.norm_adj: torch.Tensor | None = None
        self.loaded_models: dict[str, dict[str, Any]] = {}
        self._initialized = False

    def initialize(self) -> None:
        if self._initialized:
            return

        with open(DATA_DIR / "user_mapping.json", "r", encoding="utf-8") as f:
            raw_u = json.load(f)
        self.user2idx = {int(k): int(v) for k, v in raw_u.items()}
        self.idx2user = {int(v): int(k) for k, v in raw_u.items()}

        with open(DATA_DIR / "movie_mapping.json", "r", encoding="utf-8") as f:
            raw_m = json.load(f)
        self.movie2idx = {int(k): int(v) for k, v in raw_m.items()}
        self.idx2movie = {int(v): int(k) for k, v in raw_m.items()}

        self.movies_df = pd.read_csv(DATA_DIR / "movies.csv")
        for row in self.movies_df.itertuples(index=False):
            genres_list = str(row.genres).split("|") if pd.notna(row.genres) else []
            meta = {
                "movie_id": int(row.movie_id),
                "item_idx": int(row.item_idx),
                "title": str(row.title),
                "genres": str(row.genres),
                "genres_list": genres_list,
            }
            self.movie_meta[int(row.movie_id)] = meta
            self.item_idx_to_meta[int(row.item_idx)] = meta

        self.train_df = pd.read_csv(DATA_DIR / "train_interactions.csv")
        self.val_df = pd.read_csv(DATA_DIR / "validation_interactions.csv")
        self.test_df = pd.read_csv(DATA_DIR / "test_interactions.csv")

        pop_counts = self.train_df["movie_id"].value_counts().to_dict()
        self.item_popularity = {int(k): int(v) for k, v in pop_counts.items()}

        for uid, grp in self.train_df.groupby("user_id"):
            uid_int = int(uid)
            self.user_train_items[uid_int] = grp["item_idx"].astype(int).tolist()
            grp_sorted = grp.sort_values(by=["rating", "timestamp"], ascending=[False, False])
            self.user_train_history[uid_int] = [
                {
                    "movie_id": int(r.movie_id),
                    "item_idx": int(r.item_idx),
                    "title": self.movie_meta.get(int(r.movie_id), {}).get("title", f"Movie {r.movie_id}"),
                    "genres": self.movie_meta.get(int(r.movie_id), {}).get("genres", ""),
                    "rating": float(r.rating),
                    "timestamp": int(r.timestamp),
                }
                for r in grp_sorted.itertuples(index=False)
            ]

        with open(DATA_DIR / "dataset_info.json", "r", encoding="utf-8") as f:
            self.dataset_info = json.load(f)
        with open(RESULTS_DIR / "best_config.json", "r", encoding="utf-8") as f:
            self.best_config = json.load(f)
        with open(RESULTS_DIR / "metrics.json", "r", encoding="utf-8") as f:
            self.metrics = json.load(f)
        with open(RESULTS_DIR / "error_analysis_summary.json", "r", encoding="utf-8") as f:
            self.error_summary = json.load(f)
        with open(RESULTS_DIR / "diversity_popularity_metrics.json", "r", encoding="utf-8") as f:
            self.diversity_metrics = json.load(f)

        exp_df = pd.read_csv(RESULTS_DIR / "experiment_results.csv")
        self.experiment_results = exp_df.to_dict(orient="records")

        self._build_error_analysis_payload()
        self._build_normalized_adjacency()
        self._load_all_models()
        self._initialized = True

    def _build_normalized_adjacency(self) -> None:
        n_users = len(self.user2idx)
        n_items = len(self.movie2idx)
        n_nodes = n_users + n_items

        u_idx = torch.tensor(self.train_df["user_idx"].values, dtype=torch.long)
        i_idx = torch.tensor(self.train_df["item_idx"].values, dtype=torch.long) + n_users

        row = torch.cat([u_idx, i_idx])
        col = torch.cat([i_idx, u_idx])
        deg = torch.bincount(row, minlength=n_nodes).float()
        deg_inv_sqrt = torch.pow(deg.clamp(min=1e-12), -0.5)
        deg_inv_sqrt[deg == 0] = 0.0
        vals = deg_inv_sqrt[row] * deg_inv_sqrt[col]

        self.norm_adj = torch.sparse_coo_tensor(
            torch.stack([row, col]), vals, (n_nodes, n_nodes)
        ).coalesce()

    def _load_all_models(self) -> None:
        for model_key, cfg in MODEL_REGISTRY.items():
            ckpt = torch.load(cfg["checkpoint"], map_location="cpu", weights_only=False)
            n_users = int(ckpt["n_users"])
            n_items = int(ckpt["n_items"])
            emb_dim = int(ckpt["config"]["embedding_dim"])

            if cfg["model_type"] == "mf":
                model = BPRMF(n_users=n_users, n_items=n_items, embedding_dim=emb_dim)
                model.load_state_dict(ckpt["state_dict"])
                model.eval()
                with torch.no_grad():
                    u_emb, i_emb = model.get_embeddings()
                    u_emb = u_emb.clone()
                    i_emb = i_emb.clone()
            elif cfg["model_type"] == "lightgcn":
                n_layers = int(ckpt["config"]["n_layers"])
                model = LightGCN(
                    n_users=n_users,
                    n_items=n_items,
                    embedding_dim=emb_dim,
                    n_layers=n_layers,
                    norm_adj=self.norm_adj,
                )
                model.load_state_dict(ckpt["state_dict"])
                model.eval()
                with torch.no_grad():
                    u_emb, i_emb = model.propagate()
            else:
                raise ValueError(f"Unsupported model type: {cfg['model_type']}")

            self.loaded_models[model_key] = {
                "config": cfg,
                "checkpoint_config": ckpt["config"],
                "model": model,
                "user_embeddings": u_emb,
                "item_embeddings": i_emb,
            }

    def _build_error_analysis_payload(self) -> None:
        err_df = pd.read_csv(RESULTS_DIR / "test_error_analysis.csv")
        hits_df = err_df[err_df["hit_at_20"] == True]  # noqa: E712

        rank_counts = Counter(hits_df["target_rank"].dropna().astype(int).tolist())
        rank_distribution = [
            {"rank": r, "count": rank_counts.get(r, 0)} for r in range(1, 21)
        ]

        top20_df = pd.read_csv(RESULTS_DIR / "test_user_top20_recommendations.csv")
        freq_series = top20_df["movie_id"].value_counts().head(20)
        n_test_users = int(self.error_summary.get("n_test_users", 6035))
        most_frequent = []
        for mid, cnt in freq_series.items():
            mid_int = int(mid)
            meta = self.movie_meta.get(mid_int, {})
            most_frequent.append(
                {
                    "movie_id": mid_int,
                    "title": meta.get("title", f"Movie {mid_int}"),
                    "genres": meta.get("genres", ""),
                    "recommended_count": int(cnt),
                    "user_coverage_pct": round((int(cnt) / n_test_users) * 100, 2),
                    "train_interactions": self.item_popularity.get(mid_int, 0),
                }
            )

        sample_hits = hits_df.head(5)[
            ["user_id", "target_movie_id", "target_movie_title", "target_rank", "hit_at_20"]
        ].to_dict(orient="records")
        sample_misses = err_df[err_df["hit_at_20"] == False].head(5)[  # noqa: E712
            ["user_id", "target_movie_id", "target_movie_title", "hit_at_20", "error_type"]
        ].to_dict(orient="records")

        self.error_analysis_payload = {
            "summary": self.error_summary,
            "diversity": self.diversity_metrics,
            "target_rank_distribution": rank_distribution,
            "most_frequently_recommended": most_frequent,
            "sample_hits": sample_hits,
            "sample_misses": sample_misses,
            "limitations": [
                "High full-catalog miss rate (88.78% at K=20): predicting a single held-out positive item among 3,533 candidates is difficult without session or side-channel context.",
                "Strong popularity concentration: the top 10% most recommended movies account for 72.43% of all Top-20 recommendation slots, and recommended movies average 8.22x more training interactions than the catalog average.",
                "Limited catalog coverage: only 1,115 of 3,533 movies (31.56%) ever appear in any user's Top-20 recommendations.",
                "Pure collaborative filtering: neither BPR-MF nor LightGCN uses movie genres, release year, or user demographics, which limits cold-start and niche-item recall.",
                "Shallow propagation advantage: LightGCN-E64-L1 (1 layer) outperforms deeper 2-4 layer LightGCN variants on validation NDCG@20, indicating over-smoothing on dense MovieLens-1M interactions, yet still trails BPR-MF slightly on test Recall@20 (0.1122 vs 0.1138) and test NDCG@20 (0.0444 vs 0.0448).",
            ],
        }

    def get_models_info(self) -> list[dict[str, Any]]:
        result = []
        for key, entry in self.loaded_models.items():
            cfg = entry["config"]
            result.append(
                {
                    "id": key,
                    "name": cfg["name"],
                    "display_name": cfg["display_name"],
                    "model_type": cfg["model_type"],
                    "embedding_dim": cfg["embedding_dim"],
                    "n_layers": cfg["n_layers"],
                    "checkpoint": cfg["checkpoint"].name,
                    "loaded": True,
                    "description": cfg["description"],
                }
            )
        return result

    def list_users(self, search: str | None = None, limit: int = 50, offset: int = 0) -> dict[str, Any]:
        all_user_ids = sorted(self.user2idx.keys())
        if search:
            q = search.strip()
            all_user_ids = [uid for uid in all_user_ids if q in str(uid)]
        total = len(all_user_ids)
        sliced = all_user_ids[offset : offset + limit]
        items = [
            {
                "user_id": uid,
                "user_idx": self.user2idx[uid],
                "train_interactions": len(self.user_train_items.get(uid, [])),
            }
            for uid in sliced
        ]
        return {"total": total, "limit": limit, "offset": offset, "users": items}

    def get_user_history(self, user_id: int, limit: int = 100) -> dict[str, Any]:
        if user_id not in self.user2idx:
            raise KeyError(f"User ID {user_id} was not found in user_mapping.json.")
        history = self.user_train_history.get(user_id, [])
        if not history:
            raise ValueError(f"User ID {user_id} has no training interactions.")
        return {
            "user_id": user_id,
            "user_idx": self.user2idx[user_id],
            "total_interactions": len(history),
            "interactions": history[:limit],
        }

    def recommend(self, user_id: int, model_name: str = "bpr_mf", top_k: int = 20) -> dict[str, Any]:
        model_key = model_name.strip().lower()
        if model_key in ("mf", "bpr-mf", "bpr_mf", "mf_best"):
            model_key = "bpr_mf"
        elif model_key in ("lightgcn", "light_gcn", "lightgcn_best", "lightgcn-e64-l1"):
            model_key = "lightgcn"

        if model_key not in self.loaded_models:
            raise ValueError(
                f"Unknown model '{model_name}'. Supported models: {list(self.loaded_models.keys())}."
            )

        if user_id not in self.user2idx:
            raise KeyError(f"User ID {user_id} was not found in user_mapping.json.")

        seen_items = self.user_train_items.get(user_id, [])
        if not seen_items:
            raise ValueError(
                f"User ID {user_id} has no training interactions; cannot generate personalized predictions."
            )

        if top_k < 1 or top_k > 100:
            raise ValueError("top_k must be between 1 and 100.")

        user_idx = self.user2idx[user_id]
        entry = self.loaded_models[model_key]
        u_emb = entry["user_embeddings"][user_idx]
        i_emb = entry["item_embeddings"]

        with torch.no_grad():
            scores = torch.matmul(i_emb, u_emb).clone()
            scores[seen_items] = -1e9
            top_scores, top_indices = torch.topk(scores, k=top_k)

        recommendations = []
        for rank_idx, (score_val, item_idx_val) in enumerate(
            zip(top_scores.tolist(), top_indices.tolist()), start=1
        ):
            meta = self.item_idx_to_meta.get(int(item_idx_val), {})
            mid = meta.get("movie_id", self.idx2movie.get(int(item_idx_val)))
            recommendations.append(
                {
                    "rank": rank_idx,
                    "movie_id": mid,
                    "item_idx": int(item_idx_val),
                    "title": meta.get("title", f"Movie {mid}"),
                    "genres": meta.get("genres", ""),
                    "genres_list": meta.get("genres_list", []),
                    "score": round(float(score_val), 6),
                    "train_interactions": self.item_popularity.get(int(mid), 0),
                }
            )

        return {
            "user_id": user_id,
            "user_idx": user_idx,
            "model": model_key,
            "model_display_name": entry["config"]["display_name"],
            "score_type": "live_prediction_score",
            "top_k": top_k,
            "excluded_train_interactions": len(seen_items),
            "recommendations": recommendations,
        }

    def get_movie(self, movie_id: int) -> dict[str, Any]:
        if movie_id not in self.movie_meta:
            raise KeyError(f"Movie ID {movie_id} was not found.")
        meta = dict(self.movie_meta[movie_id])
        meta["train_interactions"] = self.item_popularity.get(movie_id, 0)
        return meta

    def get_user_graph(self, user_id: int, max_movies: int = 20, max_neighbors: int = 5) -> dict[str, Any]:
        """Return a bounded user-item bipartite subgraph for the selected user."""
        if user_id not in self.user2idx:
            raise KeyError(f"User ID {user_id} was not found in user_mapping.json.")
        history = self.user_train_history.get(user_id, [])
        if not history:
            raise ValueError(f"User ID {user_id} has no training interactions.")

        selected_movies = history[:max_movies]
        nodes: list[dict[str, Any]] = [
            {
                "id": f"user:{user_id}",
                "label": f"User {user_id}",
                "type": "user",
                "is_target": True,
                "degree": len(history),
            }
        ]
        edges: list[dict[str, Any]] = []
        seen_movie_ids = set()

        for item in selected_movies:
            mid = item["movie_id"]
            seen_movie_ids.add(mid)
            nodes.append(
                {
                    "id": f"movie:{mid}",
                    "label": item["title"],
                    "genres": item["genres"],
                    "type": "movie",
                    "rating": item["rating"],
                    "degree": self.item_popularity.get(mid, 0),
                }
            )
            edges.append(
                {
                    "source": f"user:{user_id}",
                    "target": f"movie:{mid}",
                    "rating": item["rating"],
                    "type": "rated",
                }
            )

        # Find a small sample of co-interacting neighbor users for 2-hop context
        if max_neighbors > 0 and seen_movie_ids:
            top_anchor_movies = [m["movie_id"] for m in selected_movies[:5]]
            co_df = self.train_df[
                (self.train_df["movie_id"].isin(top_anchor_movies))
                & (self.train_df["user_id"] != user_id)
            ]
            neighbor_counts = co_df["user_id"].value_counts().head(max_neighbors)
            for n_uid in neighbor_counts.index.tolist():
                n_uid_int = int(n_uid)
                nodes.append(
                    {
                        "id": f"user:{n_uid_int}",
                        "label": f"User {n_uid_int}",
                        "type": "neighbor_user",
                        "is_target": False,
                        "degree": len(self.user_train_items.get(n_uid_int, [])),
                    }
                )
                n_edges = co_df[co_df["user_id"] == n_uid_int]
                for r in n_edges.itertuples(index=False):
                    if int(r.movie_id) in seen_movie_ids:
                        edges.append(
                            {
                                "source": f"user:{n_uid_int}",
                                "target": f"movie:{int(r.movie_id)}",
                                "rating": float(r.rating),
                                "type": "co_rated",
                            }
                        )

        return {
            "user_id": user_id,
            "total_user_interactions": len(history),
            "shown_movies": len(selected_movies),
            "nodes": nodes,
            "edges": edges,
        }


recommender_service = RecommenderService()
