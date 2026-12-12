# 3.2 Tool calling and MCP

By the end you can explain how a model uses a tool, and what MCP adds.

## In one minute

Think of ordering at a counter. You do not cook. You say what you want in a clear form, and the kitchen makes it. A model does the same with tools. MCP is like one standard order form that every kitchen accepts.

## Walk through it

Press Next to see a tool definition, one tool call and then MCP.

:::sim m3-tools
:::

## What the words mean

- [[Tool calling]] means the model asks your program to run a function, with arguments.
- [[JSON Schema]] describes which arguments a tool accepts.
- [[MCP]], the Model Context Protocol, is an open standard for connecting apps to tools and data.
- An [[MCP server]] offers tools (actions), resources (data to read) and prompts (templates).
- [[Tool poisoning]] hides harmful instructions in a tool's description.

MCP has three roles. The **host** is the app you use. It runs one **client** for each **server**.

:::note warn
MCP changes quickly. The 2026-07-28 revision removed the older initialize handshake. Each request now states its protocol version. Check the current specification before you build.
:::

:::note interview
"What problem does MCP solve?" Say that N apps and M tools no longer need N × M integrations.
:::

## Break it

:::breaks m3-tools
:::

## Check yourself

:::quiz
Q: What does the model use to decide which tool to call?
- The tool's source code
* The tool's name, description and parameters
- The speed of each tool
A: Those words are all it sees.
Q: In MCP, what does the host do?
* It is the app, and runs a client for each server
- It is the database behind a tool
- It trains the model
A: One client talks to one server.
Q: Which is not something an MCP server offers?
- Tools
- Resources
* Model weights
A: Servers offer tools, resources and prompts.
Q: Which transport suits a server on your own machine?
* stdio
- Email
- Only Streamable HTTP
A: A local server is usually started as a process and spoken to over standard input and output.
Q: Why not connect every server you can find?
- Servers cannot run together
* Tool lists cost context, confuse the choice and widen what can go wrong
- MCP allows only one server
A: Connect what the task needs, from sources you trust.
:::

## Interview questions

:::interview m3 page=m3-agent-tools
:::

## Say it in 30 seconds

"The model never runs a tool. It gets names, descriptions and JSON Schemas, and returns a structured call that my code validates and runs. MCP standardises the connection: a host runs a client per server, and servers offer tools, resources and prompts over stdio or Streamable HTTP. I only connect trusted servers, with least privilege."

Next: [3.3 Orchestration patterns](m3-agent-patterns.html).
