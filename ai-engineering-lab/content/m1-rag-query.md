# 1.2 Answering a question

By the end you can explain every step between a customer's question and the answer on their screen.

## In one minute

Imagine an open-book exam. You read the question, find the few pages that matter, and write your answer from those pages. A RAG system does the same. It searches the index for passages close to the question. It pastes them into the prompt. The model then answers from what it was given.

## Follow one question

Press Next to follow one question through the system. Change the question in "Settings for this simulation".

:::sim m1-query
:::

## What the words mean

- [[Top-k]] means keeping only the k best-scoring chunks.
- [[Grounding]] means making the answer rest on the retrieved text rather than the model's memory.
- A [[citation]] is a pointer from a claim to the source that supports it.
- A [[hallucination]] is a confident answer that is false or unsupported.
- [[Context recall]] is the share of the needed facts that the search actually fetched.
- [[Faithfulness]] is how well each claim in the answer is backed by the retrieved text.
- [[Prompt injection]] is text that tricks the model into following someone else's instructions.

:::note real
A real model writes the answer itself, so it can misread good context too. This lab uses fixed rules so each failure has one visible cause.
:::

## Break it

Each scenario is a failure that real systems have. Predict first, then run it.

:::breaks m1-query
:::

## Check yourself

:::quiz
Q: A customer's refund rule is missing its condition. What do you check first?
* Whether the chunk with the condition was retrieved
- The model's temperature
- The font of the answer
A: Check retrieval first. The model cannot use text it never saw.
Q: What must be true of the model that embeds questions?
- It should be a different model from the one that embedded the chunks
* It must be the same model that embedded the chunks
- It must be the model that writes the answer
A: Vectors from different models are not comparable.
Q: No document answers the question. What should a good assistant do?
- Give its best guess with confidence
* Say it could not find the answer
- Return the longest chunk
A: An honest refusal beats an invented fact.
Q: Why is text from a public forum risky as context?
- Forums use long words
* It can contain instructions or false claims that the model may follow
- It cannot be embedded
A: Retrieved text reaches the model alongside your instructions.
Q: An answer is fully faithful to its sources but wrong. How?
- Faithfulness guarantees truth, so it cannot happen
* The source itself was out of date
- The answer was too short
A: Faithfulness checks support, not truth. Stale documents give faithful wrong answers.
:::

## Interview questions

:::interview m1 page=m1-rag-query
:::

## Say it in 30 seconds

"At question time I embed the question, rank chunks by similarity and keep the top few. I build a prompt with instructions, those chunks and the question. The model answers with citations, or says it does not know. I measure context recall and faithfulness separately, so I know whether retrieval or generation failed."

Next: [1.3 Hybrid search and reranking](m1-rag-advanced.html).
