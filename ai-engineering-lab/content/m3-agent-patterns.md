# 3.3 Orchestration patterns

By the end you can name five patterns, and say when each one is worth its cost.

## In one minute

One person can write a report alone. A team can split the research, then one person writes it up. A reviewer can send it back for changes. Teams can be faster or better, but they cost more and can pass mistakes along.

## Compare the patterns

Press Next to see a pattern's shape, timeline and bill. Change the pattern on step 1 or in "Settings for this simulation".

:::sim m3-patterns
:::

## The five patterns

| Pattern | What it does | Good for |
|---|---|---|
| Single agent with tools | One model decides each step | Most tasks |
| Prompt chain | Fixed steps, one after another | Known, repeatable work |
| Router | Classifies the request and picks a path | Clearly different kinds of request |
| Orchestrator and workers | A planner splits work, workers run in parallel | Independent sub-tasks |
| Evaluator and optimiser | A critic reviews and the writer revises | Clear quality rules |

- A [[router]] sends each request down one of several paths.
- A [[workflow]] has steps you decide in advance. An [[agent]] chooses them as it goes.

:::note interview
"Single agent or multi-agent?" Start with one. Add agents only for parallel or clearly separate work, and say what it costs.
:::

## Break it

:::breaks m3-patterns
:::

## Check yourself

:::quiz
Q: A task always needs the same three steps in the same order. What fits?
* A prompt chain
- A free agent loop
- Five agents that talk to each other
A: Fixed steps need no decisions about order.
Q: When do parallel workers save the most time?
- When each needs the previous result
* When the sub-tasks are independent
- When there is only one sub-task
A: Dependent work cannot overlap.
Q: What must an evaluator and optimiser loop have?
- A second critic
* A maximum number of rounds and a clear pass rule
- A longer prompt
A: Without them it can run on and on.
Q: A worker returns a wrong figure. What protects the final answer?
- A more confident writer
- More workers on the same source
* A check against sources before writing
A: Errors flow downstream unless something tests them.
Q: A multi-agent design costs four times more for the same quality. What now?
- Keep it, since it looks advanced
* Use the simpler design
- Add one more agent
A: Cost without gain is waste.
:::

## Interview questions

:::interview m3 page=m3-agent-patterns
:::

## Say it in 30 seconds

"I start with a single agent with tools. If the steps are fixed I use a prompt chain, and if requests differ I route them. Orchestrator and workers suit independent sub-tasks, and an evaluator loop suits clear quality rules. Each adds cost and failure points, so I compare on the same tests."

Next: [M3 Practice](m3-practice.html).
