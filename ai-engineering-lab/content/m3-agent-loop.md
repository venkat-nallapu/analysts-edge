# 3.1 The agent loop

By the end you can explain what an agent does at each step, and how to stop it going wrong.

## In one minute

A chatbot answers. An agent acts. Think of a helper with your phone: they check something, look at the result, decide what to do next and repeat. They stop when the job is done, or when you tell them to stop.

## Follow one run

Press Next to follow one request. Then pick another scenario in "Settings for this simulation", and switch its guard on and off.

:::sim m3-loop
:::

## What the words mean

- An [[agent]] is a model in a loop that chooses actions and reads the results.
- [[Tool calling]] means the model asks your program to run a function.
- The [[ReAct]] pattern repeats three things: reason, act, observe.
- A [[guardrail]] is a check that blocks or changes unsafe actions.

The loop has four parts:

1. The model reads the conversation and the tool definitions.
2. It writes either a tool request or a final answer.
3. Your code checks the request, runs the tool and adds the result.
4. Repeat until there is an answer or a limit is reached.

:::note interview
"Who runs the tool?" is a quick filter question. Your code does. The model only writes the request.
:::

## Break it

:::breaks m3-loop
:::

## Check yourself

:::quiz
Q: What does the model produce when it wants to use a tool?
- The tool's result
* A structured request with the tool name and arguments
- Python code that runs on your server by itself
A: Your code reads the request and decides whether to run it.
Q: How is an agent different from a fixed workflow?
* The model chooses the next step while it runs
- It always uses more than one model
- It never calls tools
A: A workflow has its steps decided in advance.
Q: An agent repeats one search many times. What stops it reliably?
- A longer system prompt
* A step limit and a repeated-call check in your code
- A larger context window
A: Instructions help, but code enforces.
Q: A tool fails. What should the harness do?
- Return an empty result
* Retry if it makes sense, then tell the model what failed
- End the program without a word
A: A gap invites the model to invent an answer.
Q: Which actions should ask the user first?
- Reading the weather
* Booking and paying
- Counting tokens
A: Confirm actions that spend money or change something.
:::

## Interview questions

:::interview m3 page=m3-agent-loop
:::

## Say it in 30 seconds

"An agent is a model in a loop. It gets tool definitions, asks for a tool with arguments, my code validates and runs it, and the result goes back until the model answers. I add a step limit, repeated-call detection, argument checks, confirmation for side effects, and I trim large results."

Next: [3.2 Tool calling and MCP](m3-agent-tools.html).
