import unittest
from unittest.mock import patch, Mock
from backend.main import SearchRequest, search_movies, live_title_search, _live_title_cache, _normalize_title

class SearchBehaviorTests(unittest.TestCase):
    def test_unrestricted_defaults_and_exact_title(self):
        request = SearchRequest(query="The Shawshank Redemption")
        self.assertEqual(request.genre, "All Genres")
        self.assertEqual(request.min_rating, 0)
        response = search_movies(request)
        self.assertTrue(response.results)
        self.assertEqual(response.results[0].title, "The Shawshank Redemption")
        self.assertEqual(response.results[0].source_stage, "exact_title")

    def test_punctuation_is_ignored(self):
        self.assertEqual(_normalize_title("Spider-Man: Brand New Day"), _normalize_title("spider man brand new day"))

    def test_explicit_filters_are_respected(self):
        response = search_movies(SearchRequest(query="The Shawshank Redemption", genre="Western", min_rating=9.9))
        self.assertEqual(response.results, [])

    @patch("backend.main.requests.get")
    def test_live_recent_title_and_cache(self, get):
        _live_title_cache.clear()
        get.return_value = Mock(json=lambda: {"d":[{"id":"tt1234567","l":"Spider-Man: Brand New Day","y":2026,"qid":"movie"},{"id":"tt7654321","l":"TV show","qid":"tvSeries"}]})
        result = live_title_search("spider man brand new day")
        self.assertEqual(result["status"], "ok")
        self.assertEqual(len(result["results"]), 1)
        self.assertTrue(result["results"][0]["exact"])
        live_title_search("spider man brand new day")
        self.assertEqual(get.call_count, 1)

    @patch("backend.main.requests.get")
    def test_provider_failure_is_explicit(self, get):
        import requests
        _live_title_cache.clear()
        get.side_effect = requests.Timeout()
        self.assertEqual(live_title_search("test")["status"], "unavailable")

if __name__ == "__main__": unittest.main()
