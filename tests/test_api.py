"""Integration tests for Movie Finder Pro (52k+ catalog, Hybrid ML, and Live APIs)."""

from __future__ import annotations

import unittest

from fastapi.testclient import TestClient

from backend.main import app


class MovieFinderProIntegrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls._ctx = TestClient(app)
        cls.client = cls._ctx.__enter__()

    @classmethod
    def tearDownClass(cls) -> None:
        cls._ctx.__exit__(None, None, None)

    def test_health_endpoint(self) -> None:
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["status"], "ok")
        self.assertGreater(body["total_movies"], 50000)
        self.assertGreaterEqual(body["neural_indexed_movies"], 2000)

    def test_genres_endpoint(self) -> None:
        res = self.client.get("/api/genres")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertIn("Action", body["genres"])
        self.assertIn("Science Fiction", body["genres"])
        self.assertGreater(body["total_movies"], 50000)

    def test_hybrid_search_masked_avenger(self) -> None:
        res = self.client.post(
            "/api/search",
            json={
                "query": "a masked avenger",
                "min_rating": 7.38,
                "genre": "Action",
                "era": "all",
                "top_k": 6,
            },
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["query"], "a masked avenger")
        self.assertEqual(len(body["results"]), 6)

        titles = [m["title"] for m in body["results"]]
        self.assertEqual(len(set(titles)), 6)

        for movie in body["results"]:
            self.assertGreaterEqual(movie["imdb_rating"], 7.38)
            self.assertIn("Action", movie["genres"])
            self.assertIsNotNone(movie["similarity_score"])

    def test_discover_catalog_pagination(self) -> None:
        res = self.client.get("/api/discover?genre=Science%20Fiction&min_rating=8.0&sort=popular&page=1&limit=6")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertGreater(body["total"], 10)
        self.assertEqual(len(body["results"]), 6)
        for movie in body["results"]:
            self.assertGreaterEqual(movie["imdb_rating"], 8.0)

    def test_search_no_matches_returns_empty(self) -> None:
        res = self.client.post(
            "/api/search",
            json={
                "query": "a masked avenger",
                "min_rating": 9.9,
                "genre": "Western",
                "era": "2020s",
                "top_k": 3,
            },
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["total_matching_filters"], 0)
        self.assertEqual(body["results"], [])

    def test_frontend_served_at_root(self) -> None:
        res = self.client.get("/")
        self.assertEqual(res.status_code, 200)
        self.assertIn("Movie Finder", res.text)
        self.assertIn("/assets/", res.text)


if __name__ == "__main__":
    unittest.main()
