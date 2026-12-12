"""Cosine similarity and top-k search

Task:
Given a query vector and a list of vectors, return the positions and scores of the k vectors closest to the query by cosine similarity, best first. A vector of all zeros has similarity 0 with everything. When two scores are equal, the earlier vector comes first.

Signature:
def cosine(a: list[float], b: list[float]) -> float
def top_k(query: list[float], vectors: list[list[float]], k: int) -> list[tuple[int, float]]

Example:
top_k([1, 0], [[0, 1], [2, 0], [1, 1]], 2)
# [(1, 1.0), (2, 0.7071067811865475)]

Hints:
- Cosine similarity is the dot product divided by the product of the two lengths. Check for a length of zero before you divide.
- Sort pairs of (position, score) by score, highest first. Python's sort keeps equal items in their original order.

What interviewers check:
- You handle a zero vector without dividing by zero.
- You can give the cost: O(n·d) to score, then O(n log n) to sort, or O(n log k) with a heap.
- You know that large systems use an approximate index instead of comparing every vector.
"""

# --- solution ---
import math


def cosine(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    lengths = math.hypot(*a) * math.hypot(*b)
    return dot / lengths if lengths else 0.0


def top_k(query: list[float], vectors: list[list[float]], k: int) -> list[tuple[int, float]]:
    scored = [(i, cosine(query, v)) for i, v in enumerate(vectors)]
    scored.sort(key=lambda pair: pair[1], reverse=True)
    return scored[:max(k, 0)]


# --- tests ---
import unittest


class TestCosineTopK(unittest.TestCase):
    def test_same_direction_ignores_length(self):
        self.assertAlmostEqual(cosine([1, 2], [2, 4]), 1.0)

    def test_right_angle_and_opposite(self):
        self.assertAlmostEqual(cosine([1, 0], [0, 3]), 0.0)
        self.assertAlmostEqual(cosine([1, 0], [-2, 0]), -1.0)

    def test_zero_vector_is_safe(self):
        self.assertEqual(cosine([0, 0], [1, 1]), 0.0)
        self.assertEqual(top_k([0, 0], [[1, 1]], 1), [(0, 0.0)])

    def test_best_first(self):
        found = top_k([1, 0], [[0, 1], [2, 0], [1, 1]], 2)
        self.assertEqual([i for i, _ in found], [1, 2])

    def test_ties_keep_input_order(self):
        self.assertEqual([i for i, _ in top_k([1, 0], [[0, 1], [3, 0], [1, 0]], 3)], [1, 2, 0])

    def test_k_out_of_range(self):
        self.assertEqual(len(top_k([1], [[1], [2]], 10)), 2)
        self.assertEqual(top_k([1], [[1]], 0), [])


if __name__ == "__main__":
    unittest.main()
