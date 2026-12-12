"""Softmax with temperature

Task:
Turn a list of scores (logits) into probabilities at a given temperature. A temperature of 0 gives all the probability to the highest score, the first one if several are equal. Large scores must not overflow. Reject an empty list and a negative temperature.

Signature:
def softmax(logits: list[float], temperature: float = 1.0) -> list[float]

Example:
softmax([1.0, 1.0])            # [0.5, 0.5]
softmax([3.0, 1.0], 0)         # [1.0, 0.0]
softmax([1000.0, 1000.0])      # [0.5, 0.5]

Hints:
- Handle temperature 0 first, so you never divide by zero.
- Subtract the highest score from every score before you take the exponent. It does not change the result.

What interviewers check:
- You avoid overflow and can say why subtracting the maximum is safe.
- You treat temperature 0 as argmax.
- You can say what a higher or lower temperature does to the output.
"""

# --- solution ---
import math


def softmax(logits: list[float], temperature: float = 1.0) -> list[float]:
    if not logits or temperature < 0:
        raise ValueError("need at least one logit and a temperature of 0 or more")
    top = max(logits)
    if temperature == 0:
        winner = logits.index(top)
        return [1.0 if i == winner else 0.0 for i in range(len(logits))]
    raised = [math.exp((x - top) / temperature) for x in logits]
    total = sum(raised)
    return [r / total for r in raised]


# --- tests ---
import unittest


class TestSoftmax(unittest.TestCase):
    def test_sums_to_one_and_keeps_order(self):
        probs = softmax([2.0, 1.0, -1.0])
        self.assertAlmostEqual(sum(probs), 1.0)
        self.assertTrue(probs[0] > probs[1] > probs[2])

    def test_temperature_sharpens_and_flattens(self):
        self.assertGreater(softmax([2.0, 1.0], 0.5)[0], softmax([2.0, 1.0], 2.0)[0])

    def test_zero_temperature_is_argmax(self):
        self.assertEqual(softmax([1.0, 3.0, 3.0], 0), [0.0, 1.0, 0.0])

    def test_large_scores_do_not_overflow(self):
        self.assertEqual(softmax([1000.0, 1000.0]), [0.5, 0.5])

    def test_bad_input(self):
        for logits, temperature in (([], 1.0), ([1.0], -1.0)):
            with self.assertRaises(ValueError):
                softmax(logits, temperature)


if __name__ == "__main__":
    unittest.main()
