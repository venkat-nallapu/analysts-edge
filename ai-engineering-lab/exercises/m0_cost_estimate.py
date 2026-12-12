"""Monthly cost of an LLM feature

Task:
Estimate the monthly bill from the number of requests a day, the input and output tokens per request, and the prices per million tokens. A share of the input tokens may be cached and charged at a lower price. Ignore any extra charge for writing to a cache. A month is 30 days unless you are told otherwise. Reject a cached share outside 0 to 1.

Signature:
def monthly_cost(requests_per_day: float, input_tokens: float, output_tokens: float, input_price: float, output_price: float, cached_share: float = 0.0, cached_price: float = 0.0, days: int = 30) -> float

Example:
monthly_cost(1000, 2000, 500, 1.0, 4.0)            # 120.0
monthly_cost(1000, 2000, 500, 1.0, 4.0, 0.5, 0.1)  # 93.0

Hints:
- Work out the cost of one request first, then multiply by requests and days.
- Split the input tokens into a cached part and a fresh part. Prices are per million tokens.

What interviewers check:
- You keep input and output prices apart, because output usually costs more.
- You get the units right: tokens divided by one million, times the price.
- You can name ways to cut the bill: caching, shorter context, output limits, a smaller model.
"""

# --- solution ---
def monthly_cost(requests_per_day: float, input_tokens: float, output_tokens: float,
                 input_price: float, output_price: float, cached_share: float = 0.0,
                 cached_price: float = 0.0, days: int = 30) -> float:
    if not 0 <= cached_share <= 1:
        raise ValueError("cached_share must be between 0 and 1")
    cached = input_tokens * cached_share
    fresh = input_tokens - cached
    per_request = (fresh * input_price + cached * cached_price + output_tokens * output_price) / 1_000_000
    return per_request * requests_per_day * days


# --- tests ---
import unittest


class TestMonthlyCost(unittest.TestCase):
    def test_no_cache(self):
        self.assertAlmostEqual(monthly_cost(1000, 2000, 500, 1.0, 4.0), 120.0)

    def test_half_cached(self):
        self.assertAlmostEqual(monthly_cost(1000, 2000, 500, 1.0, 4.0, 0.5, 0.1), 93.0)

    def test_all_cached_and_free(self):
        self.assertAlmostEqual(monthly_cost(1000, 2000, 0, 1.0, 4.0, 1.0, 0.0), 0.0)

    def test_other_month_length(self):
        self.assertAlmostEqual(monthly_cost(1, 1_000_000, 0, 2.0, 0.0, days=31), 62.0)

    def test_bad_share(self):
        with self.assertRaises(ValueError):
            monthly_cost(1, 1, 1, 1, 1, cached_share=1.5)


if __name__ == "__main__":
    unittest.main()
