from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
ARTIFACTS_DIR = BASE_DIR / "artifacts"

MODELS_DIR = ARTIFACTS_DIR / "models"
EMBEDDINGS_DIR = ARTIFACTS_DIR / "embeddings"
DATA_DIR = ARTIFACTS_DIR / "data"
RESULTS_DIR = ARTIFACTS_DIR / "results"
PLOTS_DIR = ARTIFACTS_DIR / "plots"

MODEL_REGISTRY = {
    "bpr_mf": {
        "id": "bpr_mf",
        "name": "BPR-MF",
        "display_name": "BPR-MF (E64)",
        "checkpoint": MODELS_DIR / "mf_best.pth",
        "model_type": "mf",
        "embedding_dim": 64,
        "n_layers": 0,
        "description": "Bayesian Personalized Ranking Matrix Factorization with 64-dim user and item embeddings.",
    },
    "lightgcn": {
        "id": "lightgcn",
        "name": "LightGCN",
        "display_name": "LightGCN-E64-L1 (Best)",
        "checkpoint": MODELS_DIR / "lightgcn_best.pth",
        "model_type": "lightgcn",
        "embedding_dim": 64,
        "n_layers": 1,
        "description": "Light Graph Convolution Network (64-dim, 1 propagation layer), selected by highest validation NDCG@20.",
    },
}
