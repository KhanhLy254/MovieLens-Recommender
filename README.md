# MovieLens 1M Recommendation System

Full-stack MovieLens 1M implicit-feedback recommendation system powered by pretrained PyTorch **BPR-MF** and **LightGCN** models, a **FastAPI** inference & analytics backend, and a **React + TypeScript + Tailwind CSS** interactive dashboard.

---

## 1. Project Overview

This application serves live Top-K movie recommendations and offline experimental analytics from pretrained Google Colab checkpoints stored in `./artifacts/`. All recommendation scores are computed directly from the loaded PyTorch model weights and normalized bipartite graph structure—no precomputed CSVs or hardcoded predictions are used for live inference.

---

## 2. Dataset Description

- **Dataset**: MovieLens 1M (implicit feedback, positive rating threshold $\ge 4.0$)
- **Split strategy**: Per-user chronological leave-two-out (train / validation / test)
- **Users**: `6,038`
- **Movies**: `3,533`
- **Positive interactions**: `575,281`
  - Training: `563,211`
  - Validation: `6,035`
  - Test: `6,035`

---

## 3. Model Descriptions

### BPR-MF (`mf_best.pth`)
- **Architecture**: Matrix Factorization (`user_embedding`: `6038 x 64`, `item_embedding`: `3533 x 64`) trained with Bayesian Personalized Ranking (BPR) loss.
- **Scoring**: Dot product $\hat{y}_{u,i} = e_u^\top e_i$ over all 3,533 items, excluding items seen by user $u$ in the training set.

### LightGCN (`lightgcn_best.pth` / `LightGCN-E64-L1`)
- **Architecture**: Light Graph Convolution Network (`embedding`: `9571 x 64` for users + items, `n_layers = 1`).
- **Propagation**: Symmetric normalized bipartite adjacency $\hat{A} = D^{-1/2} A D^{-1/2}$ built from `train_interactions.csv`. Layer embeddings $E^{(0)}, E^{(1)}$ are averaged: $E = \frac{1}{L+1}\sum_{l=0}^{L} E^{(l)}$.
- **Selection Criterion**: `LightGCN-E64-L1` was selected as the best LightGCN configuration based on **highest validation NDCG@20** (`0.048810`).

---

## 4. Architecture

```
MovieLens-Recommender/
├── artifacts/                  # Pretrained PyTorch checkpoints, embeddings, splits, results, plots
├── backend/
│   ├── config.py               # Artifact paths and model registry
│   ├── models.py               # PyTorch BPRMF and LightGCN nn.Module definitions
│   ├── service.py              # Checkpoint loader, graph builder, live inference & analytics
│   ├── main.py                 # FastAPI application & REST endpoints
│   ├── test_api.py             # Automated API & inference test suite
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── api.ts              # Typed REST client
    │   ├── types.ts            # TypeScript interfaces
    │   ├── components/         # Shared UI primitives
    │   └── pages/              # Dashboard, Recommendations, Comparison, Experiment Lab, Graph, Error Analysis
    ├── vite.config.ts          # Proxies /api/* -> http://127.0.0.1:8000
    └── package.json
```

---

## 5. Installation

### Backend (Python 3.12+)
```bash
pip install -r backend/requirements.txt
```

### Frontend (Node.js 20+)
```bash
cd frontend
npm install
```

---

## 6. Running the Application

### Start Backend (FastAPI)
From the project root (`MovieLens-Recommender/`):
```bash
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

### Start Frontend (Vite)
From `frontend/`:
```bash
npm run dev -- --port 5173
```
Open `http://127.0.0.1:5173/` in your browser. Vite automatically proxies `/api/*` requests to `http://127.0.0.1:8000`.

---

## 7. API Documentation

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check and loaded model status |
| `GET` | `/api/dataset/stats` | Dataset counts, best validation config, and summary metrics |
| `GET` | `/api/models` | List loaded PyTorch models (`bpr_mf`, `lightgcn`) |
| `GET` | `/api/users?search=&limit=50&offset=0` | Search and paginate user IDs |
| `GET` | `/api/users/{user_id}/history` | User's training interaction history |
| `GET` | `/api/recommendations/{user_id}?model=bpr_mf&top_k=20` | Live Top-K PyTorch recommendations (excludes seen training movies) |
| `GET` | `/api/models/comparison` | BPR-MF vs LightGCN validation & test comparison |
| `GET` | `/api/experiments` | All 8 runs from `experiment_results.csv` |
| `GET` | `/api/analytics/diversity` | Catalog coverage, concentration, and popularity ratio |
| `GET` | `/api/analytics/error-analysis` | Hit/miss stats, rank distribution, top recommended movies, limitations |
| `GET` | `/api/movies/{movie_id}` | Movie metadata and training popularity |
| `GET` | `/api/graph/{user_id}?max_movies=20&max_neighbors=5` | Bounded bipartite ego-graph for a user |

---

## 8. How to Switch Models

- **In the UI**: Go to **Movie Recommendations**, select either `BPR-MF (E64)` or `LightGCN-E64-L1 (Best)` in the **Model Checkpoint** dropdown, and click **Recommend**.
- **Via API**: Pass `?model=bpr_mf` or `?model=lightgcn` to `GET /api/recommendations/{user_id}`.

---

## 9. Experimental Results (Offline Evaluation)

Evaluated on `6,035` test users with full-catalog ranking (excluding training + validation interactions during offline evaluation):

| Model | Embedding Dim | Layers | Val Recall@20 | Val NDCG@20 | Test Recall@20 | Test NDCG@20 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **BPR-MF (`MF-64`)** | 64 | 0 | 0.130075 | 0.050866 | **0.113836** | **0.044790** |
| **LightGCN (`LightGCN-E64-L1`)** | 64 | 1 | 0.121790 | **0.048810** | 0.112179 | 0.044401 |

- **BPR-MF** achieves slightly higher offline test Recall@20 (`0.113836` vs `0.112179`) and test NDCG@20 (`0.044790` vs `0.044401`).
- **LightGCN-E64-L1** is the best configuration among the tested LightGCN variants based on **validation NDCG@20** (`0.048810`).

### Diversity & Popularity Metrics (LightGCN-E64-L1 Test Top-20)
- **Catalog coverage**: `31.56%` (`1,115` of `3,533` movies recommended)
- **Top 10% recommendation concentration**: `72.43%`
- **Popularity ratio**: `8.22x` (`1,310.39` avg train interactions for recommended movies vs `159.41` catalog average)

---

## 10. Known Limitations

1. **High Full-Catalog Miss Rate (`88.78%` at $K=20$)**: Predicting a single held-out movie among 3,533 candidates without session context or content metadata results in `677` hits and `5,358` misses across `6,035` test users.
2. **Popularity Bias**: Both collaborative filtering models favor popular movies (`8.22x` popularity ratio; `72.43%` concentration in the top 10% of movies).
3. **No Cold-Start or Content Features**: Predictions rely solely on historical user-item interaction IDs; movie genres and user demographics are not used in scoring.
4. **Over-Smoothing with Deeper GNN Layers**: Increasing LightGCN layers from 1 to 4 degrades validation and test metrics on this dense bipartite graph.
