from fastapi.testclient import TestClient

from backend.main import app


def run_tests() -> None:
    with TestClient(app) as client:
        # 1. Health
        r = client.get("/api/health")
        assert r.status_code == 200, r.text
        health = r.json()
        assert health["status"] == "ok"
        assert set(health["loaded_models"]) == {"bpr_mf", "lightgcn"}
        assert health["n_users"] == 6038
        assert health["n_movies"] == 3533

        # 2. Models
        r = client.get("/api/models")
        assert r.status_code == 200
        models = r.json()["models"]
        assert len(models) == 2

        # 3. Users & history
        r = client.get("/api/users?search=1&limit=10")
        assert r.status_code == 200
        assert r.json()["total"] > 0

        r = client.get("/api/users/1/history")
        assert r.status_code == 200
        hist = r.json()
        assert hist["user_id"] == 1
        assert hist["total_interactions"] > 0
        seen_movie_ids = {item["movie_id"] for item in hist["interactions"]}

        # 4. Recommendations & model switching & seen exclusion
        for uid in [1, 6, 42, 6040]:
            r_mf = client.get(f"/api/recommendations/{uid}?model=bpr_mf&top_k=15")
            r_lg = client.get(f"/api/recommendations/{uid}?model=lightgcn&top_k=15")
            assert r_mf.status_code == 200, r_mf.text
            assert r_lg.status_code == 200, r_lg.text

            mf_data = r_mf.json()
            lg_data = r_lg.json()
            assert mf_data["model"] == "bpr_mf"
            assert lg_data["model"] == "lightgcn"
            assert len(mf_data["recommendations"]) == 15
            assert len(lg_data["recommendations"]) == 15

            mf_ids = [m["movie_id"] for m in mf_data["recommendations"]]
            lg_ids = [m["movie_id"] for m in lg_data["recommendations"]]
            assert mf_ids != lg_ids, f"Expected different rankings for user {uid}"

            # Check seen exclusion
            full_hist = client.get(f"/api/users/{uid}/history?limit=500").json()
            if full_hist["total_interactions"] <= 500:
                uid_seen = {m["movie_id"] for m in full_hist["interactions"]}
                assert uid_seen.isdisjoint(set(mf_ids))
                assert uid_seen.isdisjoint(set(lg_ids))

        # 5. Invalid user / model handling
        assert client.get("/api/recommendations/999999?model=bpr_mf").status_code == 404
        assert client.get("/api/recommendations/1?model=unknown_model").status_code == 400
        assert client.get("/api/users/999999/history").status_code == 404
        assert client.get("/api/movies/999999").status_code == 404

        # 6. Comparison, experiments, diversity, error analysis, movie, graph
        assert client.get("/api/models/comparison").status_code == 200
        exp = client.get("/api/experiments").json()
        assert len(exp["experiments"]) == 8

        div = client.get("/api/analytics/diversity").json()
        assert abs(div["catalog_coverage"] - 0.315595810925559) < 1e-9

        err = client.get("/api/analytics/error-analysis").json()
        assert err["summary"]["hits_at_20"] == 677
        assert len(err["target_rank_distribution"]) == 20
        assert len(err["most_frequently_recommended"]) == 20

        mov = client.get("/api/movies/1").json()
        assert mov["title"] == "Toy Story (1995)"

        graph = client.get("/api/graph/1?max_movies=15&max_neighbors=3").json()
        assert graph["user_id"] == 1
        assert len(graph["nodes"]) > 1
        assert len(graph["edges"]) > 0

        print("ALL BACKEND TESTS PASSED!")


if __name__ == "__main__":
    run_tests()
