# 0.1 Tokens, probabilities and context

By the end you can explain what a model reads, how it picks the next word, and why long chats lose things.

## In one minute

A model is like a very good predictive keyboard. It cuts your text into small pieces called [[token]]s. It then guesses the next piece, again and again. It can only look at a limited amount of text at once.

## How text becomes tokens

Press Next to watch a sentence get cut up. Try the Hindi sentence in "Settings for this simulation".

:::sim m0-tokens
:::

- A [[tokenizer]] is the program that cuts text into tokens and turns them back into text.
- A token id is the number the model reads instead of the piece.

## How the model picks the next word

Press Next to see raw scores become chances, then change the temperature and top-p in the settings.

:::sim m0-sampling
:::

- [[Logits]] are the raw scores the model gives each possible next token.
- [[Softmax]] turns those scores into chances that add up to 100%.
- [[Temperature]] makes the chances sharper when low and flatter when high.
- [[Top-p]] keeps only the most likely tokens whose chances add up to p.

:::note interview
"Temperature or top-p?" is a favourite. Say that temperature reshapes all the chances, while top-p removes the unlikely tail.
:::

## The context window is a budget

Press Next to fill the window, then add turns until something has to go.

:::sim m0-context
:::

- The [[context window]] is the most tokens a model can handle in one call, input and reply together.
- [[Compaction]] means replacing old messages with a shorter summary to free room.

:::note warn
Going over the limit does not always raise an error. Many applications quietly cut old messages before the call.
:::

## Check yourself

:::quiz
Q: Why might the same message cost more in Hindi than in English?
- Hindi models are always more expensive
* It is often cut into more tokens, and you pay per token
- Hindi text cannot be tokenized
A: Tokenizers usually have fewer long pieces for text they saw less of.
Q: What does temperature 0 do?
- Makes every word equally likely
* Always takes the highest-scoring token
- Stops the model from answering
A: Nothing random is left in the choice.
Q: With top-p 0.9, which tokens can be picked?
- The 90 most likely tokens
- Every token with a chance above 0.9
* The most likely tokens whose chances add up to at least 0.9
A: The set can be small or large, depending on how confident the model is.
Q: A long chat overflows the window and the start is cut. What is the risk?
- The reply gets longer
* Instructions or facts from early in the chat are silently lost
- The tokenizer changes
A: The model cannot use text it was not sent.
Q: Which of these shares the context window with your question?
- Only the system prompt
* The system prompt, tool definitions, history, retrieved text and the reply
- Nothing else
A: All of it comes out of one budget.
:::

## Interview questions

:::interview m0 page=m0-foundations
:::

## Say it in 30 seconds

"A tokenizer splits text into tokens, and the model scores every possible next token. Softmax turns the scores into probabilities, temperature reshapes them, top-p cuts the tail, and one token is sampled. All input and output must fit the context window, so the application decides what to keep, drop or summarise."

Next: [0.2 Inference under the hood](m0-inference.html).
