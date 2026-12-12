# 1.1 Indexing: chunks and embeddings

By the end you can explain how a pile of documents becomes something a computer can search by meaning.

## In one minute

Think of the index at the back of a textbook. Before anyone asks a question, you cut the book into short passages and note what each one is about. Later you jump straight to the right passages. A retrieval system does the same: it cuts documents into pieces, turns each piece into numbers, and stores them. This preparation is the first half of [[retrieval-augmented generation]], or RAG.

## Build the index

Press Next to build the index for a made-up mobile network, Tinkerbird Mobile, one step at a time.

:::sim m1-chunking
:::

## What the words mean

- [[Chunking]] means cutting documents into smaller pieces that can be searched on their own.
- An [[embedding]] is a list of numbers that stands for the meaning of a piece of text.
- A [[vector store]] is a database that keeps those lists and finds the closest ones to a question.
- [[Chunk overlap]] means repeating a little text between neighbouring chunks, so a thought is not cut in half.

:::note interview
Interviewers often ask how you would choose a chunk size. They listen for a trade-off and for measuring it, not for one magic number.
:::

## Break it

Predict what goes wrong, run it, then fix it.

:::breaks m1-chunking
:::

## Check yourself

:::quiz
Q: Why does a RAG system split documents into chunks?
- To save disk space
* So search can fetch only the parts that matter and fit them in the context window
- Because embedding models cannot read punctuation
A: Whole documents waste space and blur the match. Small pieces let the system pick what is relevant.
Q: What is the main risk of very small chunks?
* A fact gets separated from its condition
- Search becomes impossible
- The embedding has fewer dimensions
A: The rule and its exception can land in different chunks, and only one may be fetched.
Q: What is the main risk of very large chunks?
- They cannot be embedded at all
* Each one mixes many ideas, so the match is blurry and space is wasted
- They remove the metadata
A: One vector has to stand for everything in the chunk.
Q: Why store a date with each chunk?
- To make the vector longer
* So old versions can be filtered out later
- Because search needs it to compute similarity
A: You cannot filter on information you threw away.
Q: What does a vector store search by?
- Exact matching words
* How close the question's vector is to each chunk's vector
- The order the documents were added
A: It ranks chunks by vector closeness, often with an approximate index for speed.
:::

## Interview questions

:::interview m1 page=m1-rag-indexing
:::

## Say it in 30 seconds

"Indexing happens before any question. I extract the text, split it into chunks along sentences or headings, and keep metadata such as source and date. Each chunk goes through an embedding model and into a vector store. Chunk size is a trade-off between precision and context, so I test it with real questions."

Next: [1.2 Answering a question](m1-rag-query.html).
