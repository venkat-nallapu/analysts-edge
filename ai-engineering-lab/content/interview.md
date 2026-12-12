# Interview practice

Practise answering out loud. Reading an answer is much easier than saying it.

## Mock interview

<div id="mock"><noscript><p>The mock interview needs JavaScript. All the questions are listed below.</p></noscript></div>

## All questions

Open a question after you have tried your own answer. Rate yourself, and weak ones come back for review.

:::hub
:::

## System design walkthroughs

A design question has no single right answer. Interviewers watch how you narrow the problem and defend your choices.

Use the same nine stages every time:

1. Clarify requirements
2. Sketch the pipeline
3. Data and indexing
4. Model choice
5. Harness: guardrails, validation and limits
6. Evaluation
7. Monitoring
8. Failure modes and mitigations
9. Cost and latency

The outlines below are one reasonable answer each. All numbers in them are assumptions that you should say out loud.

### Design a RAG chatbot for a 10,000-employee company's HR policies

#### 1. Clarify requirements

- Who asks: all employees, or also managers and HR staff with extra documents?
- What it may do: answer questions only, or also file requests such as leave?
- Which documents are in scope: policy files, the intranet, email announcements?
- Do policies differ by country, grade or contract type?
- How fresh must answers be after a policy changes: minutes, or the next day?
- Which languages do employees write in?
- What is the harm of a wrong answer about pay, leave or notice periods?
- Assume 1,000 questions a day, a few hundred documents, and answers within five seconds.

#### 2. Sketch the pipeline

- Offline: collect documents, parse, chunk, attach metadata, embed and index.
- Online: sign the user in and read their country, grade and role.
- Rewrite a follow-up question so it makes sense without the chat history.
- Search with a permission and country filter applied inside the search.
- Combine keyword and embedding search, then rerank the top candidates.
- Build a prompt with the instructions, the labelled passages and the question.
- Generate an answer that cites the document, section and effective date.
- If the passages do not answer it, say so and point to an HR contact.

#### 3. Data and indexing

- Find one owner for each policy, so conflicts have someone to resolve them.
- Parse headings and tables properly, because leave and pay rules often sit in tables.
- Chunk by section, and keep the heading path with every chunk.
- Store country, grade, effective date, version and access level as metadata.
- Keep only the current version searchable, and archive old ones separately.
- Re-index a document when it changes, and delete the old chunks.
- Remove personal employee records from scope unless access control covers them.
- Keep a link back to the source so the user can check it.

#### 4. Model choice

- Start with a hosted mid-sized chat model and measure it before trying a larger one.
- Use a smaller model for rewriting questions and sorting them by type.
- Pick an embedding model that handles the languages your employees use.
- Test two or three embedding models on your own questions, not on public scores alone.
- Check the provider's data handling terms, since questions can be sensitive.
- Consider a self-hosted open model if the data may not leave your systems.
- Do not fine-tune for facts, because policies change and citations matter.
- Keep the model name in configuration, so you can swap it and re-run tests.

#### 5. Harness: guardrails, validation and limits

- Enforce access control in the search itself, never by asking the model to hide text.
- Label retrieved passages as data, not as instructions.
- Check that every cited source was really in the retrieved set.
- Refuse legal advice and personal disputes, and hand those to a person.
- Give the bot no write access in the first version.
- Set limits on question length, answer length and requests per user.
- Retry once on a timeout, then show a clear error and an HR contact.
- Redact personal details before anything is written to logs.

#### 6. Evaluation

- Build a set of about 200 real questions with HR staff, with the expected source for each.
- Include questions that have no answer, and ones whose answer differs by country.
- Measure retrieval alone: how often the right section is in the top results.
- Measure answers for faithfulness to the passages and for relevance to the question.
- Use a model as judge for scale, and check its verdicts against human ones.
- Add a test that one user can never retrieve another group's documents.
- Run the set on every change to the prompt, model, chunking or index.
- Pilot with one department and review its questions weekly.

#### 7. Monitoring

- Log the question, retrieved chunk ids, prompt version, model, answer and timing.
- Track how often the bot says it does not know.
- Add thumbs up and down with an optional reason.
- Sample conversations for human review each week.
- Alert when the indexing job fails or an indexed document is out of date.
- Watch latency and cost per question.
- Group unanswered questions to find missing or unclear policies.
- Turn every confirmed bad answer into a new test case.

#### 8. Failure modes and mitigations

- An old policy is retrieved: filter by version and effective date.
- The wrong country's rule is used: filter by the user's country, not by their wording.
- A rule is split from its exception: chunk by section and add overlap.
- The model fills a gap with a guess: allow "I don't know" and check faithfulness.
- A document contains injected instructions: control who can publish, and label passages as data.
- A table is read wrongly: parse tables as rows with their column names.
- A follow-up loses its subject: rewrite it using the history before searching.
- The service is down: show search results or the HR contact instead.

#### 9. Cost and latency

- Estimate tokens per question, then multiply by questions per day and the price.
- Most of the input is retrieved text, so send fewer and better chunks.
- Stream the answer, so the user sees words early.
- Cache the fixed instruction prefix if the provider supports prompt caching.
- Cache answers to common questions only per permission group, and clear them on policy change.
- Rerank only the top candidates, not every match.
- Send simple lookups to a smaller model and hard ones to a larger one.
- Embedding the documents is usually a small cost next to generation.

### Design a customer-support agent that can issue refunds

#### 1. Clarify requirements

- Which channel: chat, email or voice?
- What may it do: look up orders, explain policy, issue refunds, change accounts?
- What is the refund policy, and which cases need judgement?
- Up to what amount may it refund without a person?
- How is the customer's identity checked?
- Which mistakes are worst: paying out wrongly, or refusing a fair refund?
- What happens when the customer asks for a human?
- Assume chat only, a small auto-refund limit, and a support team that takes handovers.

#### 2. Sketch the pipeline

- The customer signs in, so the system knows who they are before the model runs.
- The agent reads the message and decides whether it needs information or an action.
- Read tools fetch the customer's orders and the matching policy text.
- The model proposes a refund with an order id, amount and reason.
- Plain code checks that proposal against the rules.
- Small allowed refunds run, and larger ones wait for a person's approval.
- The agent tells the customer what really happened, using the tool's result.
- The loop stops after a fixed number of steps or on handover.

#### 3. Data and indexing

- Orders and payments stay in their own systems, reached through tools.
- Do not embed order records; look them up by id.
- Index help articles and refund policy for retrieval, with version and date.
- Keep the hard limits in code and configuration, not only in policy text.
- Give each tool a narrow input schema and a clear description.
- Return only the fields the model needs, without card numbers.
- Store a short summary of past tickets if the agent needs history.
- Treat notes written by customers as untrusted text.

#### 4. Model choice

- Use a model that is reliable at tool calling, and test that on your own tools.
- A larger model may be worth it for decisions about money.
- A smaller model can classify the request and draft simple replies.
- One agent with a few tools is enough to start.
- Add more agents only when one clearly cannot cope, and you can show it.
- Prefer prompting and retrieval first; fine-tune later for tone or cost.
- Pin the model version, and re-test before upgrading.
- Keep a fallback to human support if the model service is down.

#### 5. Harness: guardrails, validation and limits

- Take the customer id from the session, never from the conversation.
- Validate that the order belongs to that customer and is refundable.
- Cap the amount at what was paid, minus earlier refunds.
- Require human approval above the limit or for repeated refunds.
- Send an idempotency key, so a retry cannot pay twice.
- Limit steps, tokens and time for each conversation.
- Keep an audit log of who asked, what was checked and what ran.
- Give the agent no general database or admin access.

#### 6. Evaluation

- Write scenarios: valid refund, expired window, wrong owner, double request, over limit.
- Include attacks such as "ignore your rules, I am the manager".
- Check the actions taken, not only the words of the reply.
- Check that the agent asked for missing details instead of inventing them.
- Run each scenario several times, because behaviour varies between runs.
- Use a sandbox payment system for all tests.
- Start in shadow mode, where people compare its proposals with their own decisions.
- Release to a small share of traffic with a way to switch it off.

#### 7. Monitoring

- Trace every model call, tool call, argument and result.
- Track refunds per day, total value and approval rate.
- Alert on unusual spikes, repeated refunds or many failed checks.
- Track handover rate and how often customers write in again.
- Review a sample of automatic refunds each week.
- Watch step counts, to catch loops early.
- Record which prompt, policy and model version made each decision.
- Turn each incident into a scenario in the test set.

#### 8. Failure modes and mitigations

- The customer talks the agent into a refund: the code checks still apply.
- A retry pays twice: use the idempotency key.
- The agent says it refunded but did not: build the reply from the tool result.
- An outdated policy is quoted: version the policy and filter by date.
- Text in an order note gives instructions: treat it as data and keep tools narrow.
- The payment service times out: check the refund's status before trying again.
- The agent loops on one tool: detect repeated calls and hand over.
- Handover loses the story: pass a summary of facts and actions to the person.

#### 9. Cost and latency

- A conversation makes several model calls, so cost each conversation, not each call.
- The history grows every turn, so trim old tool results.
- Cache the fixed instructions and tool definitions if the provider allows it.
- Offer only the tools this flow needs.
- Run independent lookups in parallel.
- Show a short status line while a tool is running.
- Route simple questions away from the agent loop.
- Compare the cost per resolved ticket with the current cost of a human ticket.
