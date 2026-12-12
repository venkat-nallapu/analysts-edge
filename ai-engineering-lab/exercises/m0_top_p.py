"""Top-p filtering

Task:
You get the probability of each candidate token. Keep the smallest set of the most likely tokens whose probabilities add up to at least p, then rescale the kept ones to add up to 1. p is greater than 0 and at most 1. Equal probabilities keep their input order.

Signature:
def top_p(probs: dict[str, float], p: float) -> dict[str, float]

Example:
top_p({"a": 0.5, "b": 0.3, "c": 0.2}, 0.7)
# {'a': 0.625, 'b': 0.375}

Hints:
- Sort by probability, highest first, and add them up one by one.
- Include the token that takes the total to p or past it. Floating point sums can land a tiny bit below p, so allow for that.

What interviewers check:
- You include the token that crosses the line, so the set is never empty.
- You rescale the survivors before sampling.
- You can compare this with top-k.
"""

# --- solution ---
def top_p(probs: dict[str, float], p: float) -> dict[str, float]:
    if not 0 < p <= 1:
        raise ValueError("p must be above 0 and at most 1")
    kept, total = {}, 0.0
    for token, prob in sorted(probs.items(), key=lambda item: item[1], reverse=True):
        kept[token] = prob
        total += prob
        if total >= p - 1e-9:
            break
    return {token: prob / total for token, prob in kept.items()}


# --- tests ---
import unittest


class TestTopP(unittest.TestCase):
    def test_example(self):
        kept = top_p({"a": 0.5, "b": 0.3, "c": 0.2}, 0.7)
        self.assertEqual(list(kept), ["a", "b"])
        self.assertAlmostEqual(kept["a"], 0.625)

    def test_small_p_keeps_the_top_token(self):
        self.assertEqual(top_p({"a": 0.2, "b": 0.8}, 0.1), {"b": 1.0})

    def test_exact_boundary(self):
        self.assertEqual(list(top_p({"a": 0.7, "b": 0.2, "c": 0.1}, 0.9)), ["a", "b"])

    def test_p_one_keeps_everything(self):
        self.assertEqual(len(top_p({"a": 0.5, "b": 0.3, "c": 0.2}, 1.0)), 3)

    def test_bad_p(self):
        for p in (0, 1.5):
            with self.assertRaises(ValueError):
                top_p({"a": 1.0}, p)


if __name__ == "__main__":
    unittest.main()
