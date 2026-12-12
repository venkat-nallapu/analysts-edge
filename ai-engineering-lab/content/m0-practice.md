# M0 Practice: code it and build it

By the end you will have coded sampling and cost estimates, and planned a small tool you can show.

## Code it

These three problems use only the Python standard library. Write your own answer before you open a hint.

To test your answer, put it in place of the code under `# --- solution ---` in the exercise file. Then run the command shown.

:::exercise m0_softmax_temp
:::

:::exercise m0_top_p
:::

:::exercise m0_cost_estimate
:::

## Real code walkthrough

This script shows the ideas from this module on a real model. It counts tokens, prints the most likely next tokens, and then calls a chat model and reports the tokens used.

:::note warn
Not run by this site. Library APIs change, so check the documentation for the versions you install.
:::

Install the libraries. These versions are a minimum, as of 2026:

```
pip install "transformers>=4.45" "torch>=2.4" "openai>=1.40"
```

To run the last part for free, install [Ollama](https://ollama.com) and download a small model:

```
ollama pull llama3.2
```

Model names change quickly. Pick a current equivalent if one is gone.

Save this as `peek.py`:

```
import os

import torch
from openai import OpenAI
from transformers import AutoModelForCausalLM, AutoTokenizer

llm_client = OpenAI(
    base_url=os.getenv("LLM_BASE_URL", "http://localhost:11434/v1"),
    api_key=os.getenv("LLM_API_KEY", "ollama"),  # Ollama ignores the key
)
MODEL = os.getenv("LLM_MODEL", "llama3.2")


def llm(messages, tools=None, **options):
    """One call to any OpenAI-compatible endpoint. Returns the reply message."""
    extra = {"tools": tools} if tools else {}
    reply = llm_client.chat.completions.create(model=MODEL, messages=messages, **extra, **options)
    if reply.usage:
        print(f"[{reply.usage.prompt_tokens} tokens in, {reply.usage.completion_tokens} out]")
    return reply.choices[0].message


SMALL = "HuggingFaceTB/SmolLM2-135M"  # small enough for a laptop CPU
tokenizer = AutoTokenizer.from_pretrained(SMALL)
model = AutoModelForCausalLM.from_pretrained(SMALL)


def show_tokens(text):
    ids = tokenizer.encode(text)
    print(len(ids), "tokens:", tokenizer.convert_ids_to_tokens(ids))


def show_next(prompt, temperatures=(0.5, 1.0, 1.5), k=5):
    inputs = tokenizer(prompt, return_tensors="pt")
    with torch.no_grad():
        logits = model(**inputs).logits[0, -1]  # scores for the next token only
    for t in temperatures:
        best = torch.softmax(logits / t, dim=-1).topk(k)
        row = [f"{tokenizer.decode(int(i))!r} {p.item():.0%}" for p, i in zip(best.values, best.indices)]
        print(f"temperature {t}:", ", ".join(row))


if __name__ == "__main__":
    show_tokens("Refunds take 5–7 working days.")
    show_tokens("मेरा रिचार्ज नहीं हुआ")
    show_next("Your refund will arrive in")
    question = [{"role": "user", "content": "Explain a context window in two sentences."}]
    print(llm(question, temperature=0).content)
```

Run it:

```
python3 peek.py
```

Three things to notice:

1. The pieces can look odd. Spaces and non-English characters are shown with special symbols.
2. The small model is a base model for seeing probabilities. Do not expect good answers from it.
3. The chat model's token counts include the hidden chat template, so they exceed your own words.

## Build it for real

### Project: token and cost profiler

**Goal.** A command-line tool that reads a prompt file, counts its tokens with a real tokenizer and shows what it would cost.

**What you will learn.** Tokenizers, pricing per million tokens, prompt caching and writing a small, tested command-line tool.

### Milestones

Each one is about a weekend evening or less.

1. Read a text file and count its tokens with `tiktoken` or a Hugging Face tokenizer.
2. Add three price sheets as a small JSON file, and print the cost of one call under each.
3. Add requests per day and output length, and print the monthly cost.
4. Split the prompt into a fixed part and a changing part, and show what prompt caching would save.
5. Write tests, and a README with one worked example and your eval table.

Use invented prices first. Then copy real ones from provider pages, and write down the date.

**Stretch goal.** Compare the token counts of one paragraph in English and in two other languages.

### How to measure it

Call a model with ten different prompts. Compare your counts with the usage the provider reports. Put a table like this in your README.

| Prompt | Your count | Provider's count | Difference |
|---|---|---|---|
| Short English | | | |
| Long English | | | |
| Another language | | | |

Explain any gap. The chat template and a different tokenizer are the usual causes.

### Free ways to run it

1. Tokenizers run on your laptop, so counting and cost need no API at all.
2. For real usage figures, call a model in Ollama, or use a provider's free tier if it has one.

### How to talk about it in an interview

Fill this outline with what really happened. Do not quote numbers you did not measure.

1. **Situation:** it was hard to know what a prompt would cost before shipping it.
2. **Task:** build a tool that estimates tokens and monthly cost.
3. **Action:** say which tokenizer you used, how you handled caching and how you tested it.
4. **Result:** give the gap between your counts and the provider's, and one thing that surprised you.

Likely follow-up questions:

1. "Why did your count differ from the bill?" See [Tokens](m0-foundations.html#m0-tokens).
2. "How would you cut this cost?" See [The context window](m0-foundations.html#m0-context).
3. "Which part of latency does a long prompt affect?" See [Inference](m0-inference.html#m0-inference).
