"""Pick a tool by keyword overlap

Task:
Choose which tool fits a request before showing it to a model. Each tool has a description. Score a tool by the number of different words that appear in both the request and its description. Ignore case, punctuation and the words in STOP. Return the name with the highest score, or None if that score is below the threshold. On a tie, the tool listed first wins.

Signature:
def route(request: str, tools: dict[str, str], threshold: int = 1) -> str | None

Example:
route("Book a badminton court", {"weather": "Weather forecast for a city", "courts": "Book a badminton court"})
# 'courts'

Hints:
- Turn each text into a set of lower-case words. Which set operation gives the shared ones?
- max() returns the first of equal items. How does that help with ties?

What interviewers check:
- Returning None is a feature: an unsure router should not guess.
- You can say where this fails, such as synonyms, and what you would use instead: embeddings or a small model.
- You would measure it on labelled requests.
"""

# --- solution ---
import re

STOP = {"a", "an", "the", "for", "of", "to", "in", "on", "me", "my", "is", "it", "and"}


def words(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9]+", text.lower())) - STOP


def route(request: str, tools: dict[str, str], threshold: int = 1) -> str | None:
    if not tools:
        return None
    wanted = words(request)
    scores = {name: len(wanted & words(description)) for name, description in tools.items()}
    best = max(scores, key=scores.get)
    return best if scores[best] >= threshold else None


# --- tests ---
import unittest

TOOLS = {
    "weather": "Get the weather forecast: rain and temperature for a city",
    "courts": "Search and book a badminton court",
    "calendar": "Add an event to the calendar",
}


class TestRoute(unittest.TestCase):
    def test_picks_the_best(self):
        self.assertEqual(route("Will it RAIN in the city?", TOOLS), "weather")
        self.assertEqual(route("book a court, please", TOOLS), "courts")

    def test_below_threshold(self):
        self.assertIsNone(route("tell me a joke", TOOLS))
        self.assertIsNone(route("book a room", TOOLS, threshold=2))

    def test_stop_words_do_not_count(self):
        self.assertIsNone(route("a an the for to", TOOLS))

    def test_tie_goes_to_the_first(self):
        self.assertEqual(route("rain calendar", TOOLS), "weather")

    def test_no_tools(self):
        self.assertIsNone(route("book", {}))


if __name__ == "__main__":
    unittest.main()
