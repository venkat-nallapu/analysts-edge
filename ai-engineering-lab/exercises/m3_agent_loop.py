"""An agent loop with a step limit

Task:
Run a loop between a model and some tools. The model is a function that takes the list of messages and returns either {"tool": name, "args": {...}} or {"answer": text}. Run the named tool and append {"role": "tool", "content": result}. Return the answer and a status. Stop after max_steps model calls. Never run the same tool with the same arguments twice: append an error message instead. An unknown tool or a tool that raises an error also becomes a message.

Signature:
def run_agent(model, tools: dict, question: str, max_steps: int = 8) -> tuple[str, str]

Example:
The model asks for add(a=2, b=3), then answers with what it read.
run_agent(model, {"add": lambda a, b: a + b}, "2+3?")
# ('5', 'done')

Hints:
- Arguments arrive as a dict. What can you build from it that goes into a set and ignores key order?
- Loop over range(max_steps). What should happen when the loop ends without an answer?

What interviewers check:
- The limit is enforced by your code, not by asking the model nicely.
- Errors go back to the model as messages, so the run does not crash.
- You can say what else you would add: a cost budget, timeouts and confirmation for side effects.
"""

# --- solution ---
import json


def run_agent(model, tools: dict, question: str, max_steps: int = 8) -> tuple[str, str]:
    messages = [{"role": "user", "content": question}]
    seen = set()
    for _ in range(max_steps):
        reply = model(messages)
        if "answer" in reply:
            return reply["answer"], "done"
        name, args = reply["tool"], reply["args"]
        key = (name, json.dumps(args, sort_keys=True))
        if name not in tools:
            result = f"Error: unknown tool {name}"
        elif key in seen:
            result = "Error: repeated call. Change the arguments or answer."
        else:
            seen.add(key)
            try:
                result = str(tools[name](**args))
            except Exception as error:
                result = f"Error: {error}"
        messages.append({"role": "tool", "content": result})
    return "I could not finish within the step limit.", "step_limit"


# --- tests ---
import unittest


def scripted(*replies):
    """A fake model that returns the given replies and records what it saw."""
    queue, seen = list(replies), []

    def model(messages):
        seen.append(messages[-1]["content"])
        reply = queue.pop(0) if len(queue) > 1 else queue[0]
        return reply(messages) if callable(reply) else reply

    model.seen = seen
    return model


ADD = {"tool": "add", "args": {"a": 2, "b": 3}}


class TestRunAgent(unittest.TestCase):
    def test_example(self):
        model = scripted(ADD, lambda messages: {"answer": messages[-1]["content"]})
        self.assertEqual(run_agent(model, {"add": lambda a, b: a + b}, "2+3?"), ("5", "done"))

    def test_step_limit_and_repeats(self):
        runs = []
        model = scripted(ADD)
        answer, status = run_agent(model, {"add": lambda a, b: runs.append(1)}, "q", max_steps=4)
        self.assertEqual(status, "step_limit")
        self.assertEqual(len(runs), 1)
        self.assertEqual(len(model.seen), 4)
        self.assertIn("repeated", model.seen[-1])

    def test_unknown_tool(self):
        model = scripted({"tool": "nope", "args": {}}, {"answer": "ok"})
        self.assertEqual(run_agent(model, {}, "q"), ("ok", "done"))
        self.assertIn("unknown tool", model.seen[-1])

    def test_tool_error_becomes_a_message(self):
        model = scripted({"tool": "divide", "args": {"a": 1}}, {"answer": "ok"})
        self.assertEqual(run_agent(model, {"divide": lambda a: a / 0}, "q"), ("ok", "done"))
        self.assertTrue(model.seen[-1].startswith("Error"))


if __name__ == "__main__":
    unittest.main()
