# 0.2 Inference under the hood

By the end you can explain why the first word is slow, why long chats eat GPU memory, and what helps.

## In one minute

Think of a cook with a long order slip. First they read the whole slip. Then they make the dishes one at a time. They keep notes beside them, so they never reread the slip. More notes need more counter space.

## Follow one request

Press Next to follow a request. Then change precision, prompt length and users in "Settings for this simulation". All figures are illustrative.

:::sim m0-inference
:::

## What the words mean

- [[Prefill]] is the phase where the model processes your whole prompt.
- [[Decode]] is the phase where it writes the reply, one token at a time.
- [[TTFT]], time to first token, is how long you wait before the first word.
- The [[KV cache]] stores keys and values for earlier tokens, so they are not computed again.
- [[Quantisation]] stores the model's numbers in fewer bits.
- [[Continuous batching]] lets new requests join a running batch as others finish.

:::note interview
"Estimate the KV cache" is a real interview task. Say the formula, then multiply by tokens and by users.
:::

## Break it

:::breaks m0-inference
:::

## Check yourself

:::quiz
Q: Which phase mainly sets the time to first token?
* Prefill
- Decode
- Tokenizing the reply
A: The whole prompt must be processed before the first output token.
Q: What does the KV cache save?
- GPU memory
* Recomputing keys and values for earlier tokens
- The model's weights
A: It spends memory to save work.
Q: Which of these doubles the KV cache memory?
- Halving the number of users
- Turning on streaming
* Doubling the number of tokens in the context
A: The cache grows in a straight line with tokens.
Q: Why can a smaller number format make decode faster?
* Fewer bytes must be read from GPU memory for every token
- The model has fewer layers
- The prompt gets shorter
A: Decode is limited by how fast memory can be read.
Q: What happens as you batch more users together?
- Each user gets faster
* Total throughput rises while each user's speed falls
- Memory use stays the same
A: The GPU is shared, and each user adds their own cache.
:::

## Interview questions

:::interview m0 page=m0-inference
:::

## Say it in 30 seconds

"Inference has two phases: prefill processes the prompt and sets time to first token, then decode writes one token at a time. The KV cache avoids redoing earlier tokens but grows with context and users, so it often limits capacity. Quantisation and batching improve memory use and throughput, at some cost in quality or per-user speed."

Next: [M0 Practice](m0-practice.html).
