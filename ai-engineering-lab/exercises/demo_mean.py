"""Average of a list

Task:
Return the average of a list of numbers. An empty list has an average of 0.

Signature:
def mean(numbers: list[float]) -> float

Example:
mean([2, 4, 6])  # 4.0
mean([])         # 0.0

Hints:
- What should happen when there is nothing to divide by?
- sum() and len() do most of the work.

What interviewers check:
- You handle the empty list without being told twice.
- You say the time cost: one pass over the list.
"""

# --- solution ---
def mean(numbers: list[float]) -> float:
    return sum(numbers) / len(numbers) if numbers else 0.0


# --- tests ---
import unittest


class TestMean(unittest.TestCase):
    def test_whole_numbers(self):
        self.assertEqual(mean([2, 4, 6]), 4.0)

    def test_one_number(self):
        self.assertEqual(mean([5]), 5.0)

    def test_negative(self):
        self.assertEqual(mean([-1, 1]), 0.0)

    def test_empty(self):
        self.assertEqual(mean([]), 0.0)


if __name__ == "__main__":
    unittest.main()
