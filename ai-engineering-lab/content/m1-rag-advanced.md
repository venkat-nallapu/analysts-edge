# 1.3 Hybrid search and reranking

By the end you can explain why meaning search alone is not enough, and what to add.

## In one minute

A librarian can help you two ways. One knows what you mean, even if you use the wrong words. The other has the exact catalogue number. You want both. Then a careful reader checks the short list and puts the best book on top.

## Compare the searches

Press Next to see one question ranked by meaning, by words, then by both together.

:::sim m1-hybrid
:::

## What the words mean

- [[BM25]] is a keyword search formula that gives rare matching words more weight.
- [[Hybrid search]] combines keyword search with embedding search.
- [[Reciprocal rank fusion]] merges two ranked lists using only each item's position.
- A [[reranker]] is a second model that reorders the first results more carefully.
- A [[cross-encoder]] reads the question and one passage together and scores the match.
- A [[bi-encoder]] embeds them separately, so passages can be embedded ahead of time.

:::note interview
"When would keyword search beat vector search?" is a common question. Name exact codes, product names and rare words, then say how you would merge the two.
:::

## Break it

:::breaks m1-hybrid
:::

## Check yourself

:::quiz
Q: Which query is vector search most likely to miss?
- "Can I use my phone abroad?"
* "What does E-4012 mean?"
- "How do I get my money back?"
A: A code carries little meaning, so an embedding barely separates it from other text.
Q: What does reciprocal rank fusion use from each list?
- The raw scores
* Each item's position
- The length of each document
A: Positions can be compared even when the two score scales cannot.
Q: Why not run a cross-encoder over every chunk?
* It needs one model run per question and chunk pair, which is too slow
- It cannot read long words
- It only works on images
A: Retrieve many cheaply, then rerank a few.
Q: With k = 60, what is the fused score of an item ranked first in both lists?
- 1/60
* 2/61
- 60/2
A: Each list adds 1 / (60 + 1).
Q: Does hybrid search always beat vector search?
- Yes, always
* No; it can help some questions and hurt others, so measure it
- No, it is never better
A: The comparison table shows it. Test on your own questions.
:::

## Interview questions

:::interview m1 page=m1-rag-advanced
:::

## Say it in 30 seconds

"Embeddings catch meaning but miss exact codes and names, so I add BM25 and merge the two lists with reciprocal rank fusion. Then a cross-encoder reranks the top candidates and I keep the best few. Reranking costs latency, so I limit how many it reads and measure recall before and after."

Next: [M1 Practice](m1-practice.html).
