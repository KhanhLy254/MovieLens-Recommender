from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .config import PLOTS_DIR
from .service import recommender_service


@asynccontextmanager
async def lifespan(_: FastAPI):
    recommender_service.initialize()
    yield


app = FastAPI(
    title="MovieLens 1M Recommendation System API",
    description="Live PyTorch inference (BPR-MF & LightGCN) and experiment analytics for MovieLens 1M.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if PLOTS_DIR.exists():
    app.mount("/api/plots", StaticFiles(directory=str(PLOTS_DIR)), name="plots")


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "initialized": recommender_service._initialized,
        "loaded_models": list(recommender_service.loaded_models.keys()),
        "n_users": len(recommender_service.user2idx),
        "n_movies": len(recommender_service.movie2idx),
    }


@app.get("/api/dataset/stats")
def dataset_stats():
    return {
        "dataset_info": recommender_service.dataset_info,
        "best_config": recommender_service.best_config,
        "metrics": recommender_service.metrics,
    }


@app.get("/api/models")
def list_models():
    return {"models": recommender_service.get_models_info()}


@app.get("/api/users")
def list_users(
    search: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
):
    return recommender_service.list_users(search=search, limit=limit, offset=offset)


@app.get("/api/users/{user_id}/history")
def user_history(user_id: int, limit: int = Query(default=100, ge=1, le=500)):
    try:
        return recommender_service.get_user_history(user_id=user_id, limit=limit)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/recommendations/{user_id}")
def recommendations(
    user_id: int,
    model: str = Query(default="bpr_mf"),
    top_k: int = Query(default=20, ge=1, le=100),
):
    try:
        return recommender_service.recommend(user_id=user_id, model_name=model, top_k=top_k)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/models/comparison")
def models_comparison():
    mf_row = next(
        (r for r in recommender_service.experiment_results if r["run_name"] == "MF-64"),
        None,
    )
    lg_row = next(
        (r for r in recommender_service.experiment_results if r["run_name"] == "LightGCN-E64-L1"),
        None,
    )
    return {
        "metrics_summary": recommender_service.metrics,
        "best_lightgcn_config": recommender_service.best_config,
        "bpr_mf": mf_row,
        "lightgcn_best": lg_row,
        "notes": {
            "selection_criterion": "LightGCN-E64-L1 was selected among LightGCN configurations by highest validation NDCG@20 (0.048810).",
            "test_comparison": "On the held-out test set, BPR-MF (Recall@20 = 0.113836, NDCG@20 = 0.044790) slightly outperforms LightGCN-E64-L1 (Recall@20 = 0.112179, NDCG@20 = 0.044401).",
        },
    }


@app.get("/api/experiments")
def experiments():
    rows = recommender_service.experiment_results
    return {
        "experiments": rows,
        "best_config": recommender_service.best_config,
        "embedding_study": [r for r in rows if r["study"] == "embedding"],
        "layer_study": [r for r in rows if r["study"] in ("best_lightgcn", "layers")],
    }


@app.get("/api/analytics/diversity")
def analytics_diversity():
    return recommender_service.diversity_metrics


@app.get("/api/analytics/error-analysis")
def analytics_error_analysis():
    return recommender_service.error_analysis_payload


@app.get("/api/movies/{movie_id}")
def get_movie(movie_id: int):
    try:
        return recommender_service.get_movie(movie_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.get("/api/graph/{user_id}")
def get_user_graph(
    user_id: int,
    max_movies: int = Query(default=20, ge=5, le=50),
    max_neighbors: int = Query(default=5, ge=0, le=10),
):
    try:
        return recommender_service.get_user_graph(
            user_id=user_id, max_movies=max_movies, max_neighbors=max_neighbors
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
