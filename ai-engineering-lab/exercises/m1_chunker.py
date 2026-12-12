"""Fixed-size chunker with overlap

Task:
Split a text into chunks of at most size characters. Each chunk after the first starts with the last overlap characters of the chunk before it. No part of the text may be lost. An empty text gives no chunks. Reject a size below 1, and an overlap that is negative or not smaller than the size.

Signature:
def chunk_text(text: str, size: int, overlap: int = 0) -> list[str]

Example:
chunk_text("abcdefghij", 4, 1)
# ['abcd', 'defg', 'ghij']

Hints:
- Each new chunk starts size - overlap characters after the last one. What happens if that step is zero?
- Stop as soon as a chunk reaches the end of the text, or you will add a tail that only repeats characters.

What interviewers check:
- You reject bad arguments, because overlap equal to size would loop forever.
- You show that nothing is lost: the first chunk plus the rest without their overlap rebuilds the text.
- You can say what you would do next: split on sentences or headings, and count tokens instead of characters.
"""

# --- solution ---
def chunk_text(text: str, size: int, overlap: int = 0) -> list[str]:
    if size < 1 or not 0 <= overlap < size:
        raise ValueError("need size >= 1 and 0 <= overlap < size")
    chunks = []
    for start in range(0, len(text), size - overlap):
        chunks.append(text[start:start + size])
        if start + size >= len(text):
            break
    return chunks


# --- tests ---
import unittest


class TestChunker(unittest.TestCase):
    def test_example(self):
        self.assertEqual(chunk_text("abcdefghij", 4, 1), ["abcd", "defg", "ghij"])

    def test_nothing_is_lost(self):
        text = "Refunds take five days. Plans renew monthly."
        for size in range(1, 20):
            for overlap in range(size):
                chunks = chunk_text(text, size, overlap)
                self.assertEqual(chunks[0] + "".join(c[overlap:] for c in chunks[1:]), text)
                self.assertTrue(all(len(c) <= size for c in chunks))

    def test_short_and_empty_text(self):
        self.assertEqual(chunk_text("hi", 10, 3), ["hi"])
        self.assertEqual(chunk_text("", 10), [])

    def test_no_tail_of_repeats(self):
        self.assertEqual(chunk_text("abcd", 4, 2), ["abcd"])

    def test_bad_arguments(self):
        for size, overlap in ((0, 0), (4, 4), (4, -1)):
            with self.assertRaises(ValueError):
                chunk_text("abc", size, overlap)


if __name__ == "__main__":
    unittest.main()
