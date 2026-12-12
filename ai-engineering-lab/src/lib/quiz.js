// Quizzes and "predict first" prompts. Right and wrong are marked in words, not only colour.
import { h } from "./svg.js";

function mark(button, cls, label) {
  button.classList.add(cls);
  button.append(h("span", { class: "mark" }, label).toDOM());
}

/** Page quizzes rendered by the build (.quiz > .q > button[data-ok]). One try each, with a retry. */
export function initQuizzes(root, onAnswer = () => {}) {
  let number = 0; // counts across every quiz on the page, for saved progress
  root.querySelectorAll(".quiz").forEach((quiz) => {
    const questions = [...quiz.querySelectorAll(".q")];
    const score = h("p", { class: "score", role: "status" }).toDOM();
    quiz.append(score);
    const reset = () => {
      score.replaceChildren();
      for (const q of questions) {
        delete q.dataset.picked;
        q.querySelector(".why").hidden = true;
        q.querySelectorAll("button").forEach((b) => {
          b.classList.remove("right", "wrong");
          b.removeAttribute("aria-disabled");
          b.querySelector(".mark")?.remove();
        });
      }
      questions[0].querySelector("button").focus();
    };
    for (const q of questions) {
      const index = ++number;
      q.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
        if (q.dataset.picked) return;
        const right = b.dataset.ok === "1";
        q.dataset.picked = right ? "right" : "wrong";
        if (right) mark(b, "right", "✓ Correct");
        else {
          mark(b, "wrong", "✗ Your answer");
          mark(q.querySelector('button[data-ok="1"]'), "right", "✓ Correct answer");
        }
        q.querySelectorAll("button").forEach((x) => x.setAttribute("aria-disabled", "true"));
        q.querySelector(".why").hidden = false;
        onAnswer(index, q.dataset.picked);
        if (questions.every((x) => x.dataset.picked)) {
          const count = questions.filter((x) => x.dataset.picked === "right").length;
          const again = h("button", {}, "Try again").toDOM();
          again.addEventListener("click", reset);
          score.replaceChildren(`${count} of ${questions.length} correct `, again);
        }
      }));
    }
  });
}

/**
 * A prediction: options as buttons, then right or wrong plus `reveal`.
 * With `onSkip`, a Skip button is offered until an option is chosen.
 */
export function predict({ prompt, options, answer, reveal = "", onAnswer = () => {}, onSkip }) {
  const root = h("div", { class: "predict" }, h("p", {}, h("strong", {}, prompt))).toDOM();
  const choices = h("div", { class: "choices" }).toDOM();
  const result = h("p", { role: "status" }).toDOM();
  const skip = onSkip ? h("button", {}, "Skip").toDOM() : null;
  let done = false;
  const buttons = options.map((label, i) => {
    const b = h("button", {}, label).toDOM();
    b.addEventListener("click", () => {
      if (done) return;
      done = true;
      const right = i === answer;
      mark(b, right ? "right" : "wrong", right ? "✓ Correct" : "✗ Your guess");
      if (!right) mark(buttons[answer], "right", "✓ Answer");
      buttons.forEach((x) => x.setAttribute("aria-disabled", "true"));
      result.textContent = `${right ? "Right." : "Not quite."} ${reveal}`.trim();
      skip?.remove();
      onAnswer(right);
    });
    return b;
  });
  choices.append(...buttons);
  root.append(choices, result);
  if (skip) {
    skip.addEventListener("click", onSkip);
    root.append(skip);
  }
  return root;
}

/** A copy button on every code block inside `root`. */
export function copyButtons(root) {
  root.querySelectorAll("pre").forEach((pre) => {
    if (pre.parentElement.classList.contains("code")) return;
    const wrapper = h("div", { class: "code" }).toDOM();
    const button = h("button", { class: "copy" }, "Copy").toDOM();
    pre.replaceWith(wrapper);
    wrapper.append(pre, button);
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(pre.textContent);
        button.textContent = "Copied";
      } catch {
        getSelection().selectAllChildren(pre);
        button.textContent = "Press Ctrl+C";
      }
      setTimeout(() => (button.textContent = "Copy"), 2000);
    });
  });
}
