"""Reciprocal rank fusion

Task:
Merge two ranked lists of document ids into one. A document scores 1 / (k + rank) in each list that holds it, with rank starting at 1, and its scores are added. Return the ids from highest to lowest score. Equal scores keep the order in which the ids first appear, reading the first list and then the second.

Signature:
def rrf(first: list[str], second: list[str], k: int = 60) -> list[str]

Example:
rrf(["a", "b", "c"], ["c", "a", "d"])
# ['a', 'c', 'b', 'd']

Hints:
- A dictionary from id to running score is enough. Python dictionaries remember the order in which keys were added.
- sorted() is stable, so equal scores stay in the order you added them.

What interviewers check:
- You use ranks, not raw scores, and can say why: BM25 and cosine scores are on different scales.
- A document found by only one search still appears.
- Ties give the same order on every run.
"""

# --- solution ---
def rrf(first: list[str], second: list[str], k: int = 60) -> list[str]:
    scores: dict[str, float] = {}
    for ranking in (first, second):
        for rank, doc in enumerate(ranking, start=1):
            scores[doc] = scores.get(doc, 0.0) + 1 / (k + rank)
    return sorted(scores, key=scores.get, reverse=True)


# --- tests ---
import unittest


class TestRRF(unittest.TestCase):
    def test_example(self):
        self.assertEqual(rrf(["a", "b", "c"], ["c", "a", "d"]), ["a", "c", "b", "d"])

    def test_found_twice_beats_found_once(self):
        self.assertEqual(rrf(["a", "b"], ["b"])[0], "b")

    def test_ties_keep_first_seen_order(self):
        self.assertEqual(rrf(["x", "y"], ["y", "x"]), ["x", "y"])
        self.assertEqual(rrf(["p"], ["q"]), ["p", "q"])

    def test_one_empty_list(self):
        self.assertEqual(rrf([], ["a", "b"]), ["a", "b"])
        self.assertEqual(rrf([], []), [])


if __name__ == "__main__":
    unittest.main()
