# Design review: studying for long hours

Target: The Analyst's Edge book site (`build.py`, `assets/style.css`, `assets/app.js`), commit a000fcc, 2026-12-11.
Evidence: screenshots of chapter 9, home and flashcards (desktop light, desktop dark, phone) and a read of the source. No code was changed.

**Step 0 rating: 5/10.** The site is clean and calm. It shows a chapter well but does little to help you get through one. A 10 lets you resume where you stopped, see how far is left, adjust the page to your eyes, and test yourself in the flow.

**Update 2026-12-11:** F1–F4 were approved and built. The scores and "today" descriptions below are from before that change. F5–F10 are still proposals.

## Proposed improvements, most useful first

| # | Improvement | Problem today | What to build | Effort (Claude) |
|---|---|---|---|---|
| F1 | Comfortable reading column | About 81 characters per line, pushed left with empty space on the right | Cap text at 68 characters, centre the column, 18px text, line height 1.65. Code and tables may be wider than the text | 15 min |
| F2 | "On this page" and progress | Chapter 9 is about 21 screens and 21 sections with no section list | Section list on the right (collapsed at the top on narrow screens), current section highlighted, thin progress bar, "about 12 min left" | 30 min |
| F3 | Resume where you left off | Closing the tab loses your place | Save chapter and section in the browser. Home page leads with one button: "Continue: 9.6 Running totals" | 20 min |
| F4 | Comfort menu ("Aa") | Dark mode only follows the computer setting; text size is fixed | Theme: Auto, Light, Sepia (`#f4ecd8` / `#3b3226`), Dark. Text size: three steps. Choice is remembered | 30 min |
| F5 | Quiet sidebar and focus mode | 40 chapters always visible; the current one can be off screen | Show only the current part expanded, scroll to the current chapter, press `f` to hide the sidebar | 25 min |
| F6 | Flashcards that remember | Always starts at card 1 of 320, in order | Pick a chapter or all, shuffle, "Got it" / "Again" buttons (missed cards come back sooner), Space and arrow keys | 45 min |
| F7 | Test yourself first | Interview answers are visible under each question | Hide each answer behind "Show answer" so you try before reading | 15 min |
| F8 | Quiz feedback | Right and wrong are shown by colour alone; no score, no retry | Add ✓ / ✗ and words, "4 of 5 correct", "Try again" | 20 min |
| F9 | Phone and accessibility basics | Sidebar links are under 30px tall; search has only placeholder text for a label; visited links look unvisited | 44px touch targets, labelled search, `aria-expanded` on the menu, close menu with Escape, visited link colour | 20 min |
| F10 | Type and small details | Default system font; no copy button on code | A readable typeface such as Atkinson Hyperlegible (self-hosted), a copy button on code blocks, equal-width digits in tables | 20 min |

**Suggested first batch: F1, F2, F3, F4.** They address eye strain and losing your place, which matter most over long sessions.

## Proposed chapter layout (desktop)

```
┌──────────────────────────────────────────────────────────────────┐
│ ☰  The Analyst's Edge     Flashcards        Search          Aa   │
│ ▓▓▓▓▓▓▓▓▓▓▓░░░░░░░░░░░░░░░░░░░░░░░░░  progress                  │
├───────────────┬──────────────────────────────┬───────────────────┤
│ Part II  ▾    │  Chapter 9 · 12 min left     │ On this page      │
│  5 SELECT     │  Window functions            │  9.1 The problem  │
│  ...          │                              │ ▸9.6 Running total│
│  9 Windows ●  │  text, 68 characters wide    │  9.7 LAG          │
│ Part III ▸    │                              │  Concept check    │
└───────────────┴──────────────────────────────┴───────────────────┘
Phone: one column. "On this page" is a fold-out under the title.
```

What you should see first: the text. Second: where you are. Third: everything else.

## The seven checks

| Check | Score | Why | A 10 needs |
|---|---|---|---|
| 1. Information architecture | 5/10 | Clear book and chapter structure; nothing within a chapter | F2, F3, F5 |
| 2. Interaction states | 5/10 | Quiz and empty search are handled; resume, retry and finished states are missing | F3, F6, F8 |
| 3. Study journey | 3/10 | No support for coming back, pacing or reviewing | F3, F6, F7 |
| 4. Generic or intentional | 7/10 | No clutter or template patterns; default system font and browser styling | F10 |
| 5. Design system | 3/10 | Six colour variables only; no type or spacing scale, no DESIGN.md | F1, F4, F10, then write DESIGN.md |
| 6. Phone and accessibility | 5/10 | Layout adapts and text contrast looks adequate; small targets, colour-only feedback | F8, F9 |

Classification: chapters are a reading surface; quizzes and flashcards are a tool surface. No hard rejections apply. The main reading rules broken are line width (F1) and wayfinding (F2).

Litmus: product clear on first screen, yes. One visual anchor, yes (the title). Scannable by headings, yes. One job per section, yes. Cards needed, yes (only the flashcard). Motion helps, none present. Works without shadows, yes.

### Interaction states

| Feature | Loading | Empty | Error | Success | Partial |
|---|---|---|---|---|---|
| Chapter | Instant (static) | "Not written yet" (exists) | Browser default | Finished tick (exists) | **Missing:** saved position (F3) |
| Search | Instant | "No matches" (exists) | None specified | Result list (exists) | Opens chapter top, not the matching section |
| Quiz | Instant | n/a | n/a | **Missing:** score (F8) | **Missing:** retry (F8) |
| Flashcards | Instant | "No cards yet" (exists) | n/a | **Missing:** "Deck done" (F6) | **Missing:** resume (F6) |
| Saved progress | n/a | Part shows 0/4 (exists) | Storage blocked: fails silently | Tick in sidebar (exists) | n/a |

### Study journey

| Step | You do | You likely feel | Supported today? |
|---|---|---|---|
| 1 | Open the site | "Where was I?" | No (F3) |
| 2 | Start a chapter | "How long is this?" | Partly: reading time only (F2) |
| 3 | Read for 20 minutes | Eyes tiring | Partly: dark mode follows the system (F1, F4) |
| 4 | Take a break, return | Lost | No (F3) |
| 5 | Reach the quiz | "Did I get it?" | Partly: per question (F8) |
| 6 | Review next week | "What did I forget?" | No (F6) |

First 5 seconds: calm and readable. After 5 minutes: hard to tell how far you've come. Over months: nothing brings back what you got wrong.

## What already exists (reuse it)

- Colour variables in `style.css`: a theme picker only needs more sets of them.
- `localStorage` progress in `app.js`: resume and settings can use the same approach.
- Every heading already has an `id`: the section list can be built from them.
- Flashcard data already carries its chapter number: filtering is cheap.

## Not in scope

- Accounts or syncing across devices: needs a server.
- Streaks, badges, timers: they add noise, against the goal of a quiet page.
- Full spaced-repetition scheduling: "Got it / Again" covers most of the need.
- Rewriting chapter content.

## Implementation Tasks

No tasks yet: nothing has been approved. Pick items from F1–F10 and they become the task list.

## Design Review Completion Summary

| Item | Result |
|---|---|
| System audit | No DESIGN.md; reading, quiz, flashcard and search UI |
| Step 0 | 5/10 |
| Pass 1 Information architecture | 5/10, unchanged (nothing approved) |
| Pass 2 Interaction states | 5/10, unchanged |
| Pass 3 Journey | 3/10, unchanged |
| Pass 4 Generic or intentional | 7/10, unchanged |
| Pass 5 Design system | 3/10, unchanged |
| Pass 6 Responsive and accessibility | 5/10, unchanged |
| Pass 7 Decisions | 0 resolved, 10 pending |
| Mockups and outside reviewers | Skipped: you asked for the plan without further questions |
| Overall (lowest pass) | 3/10 |

## GSTACK REVIEW REPORT

| Review | Trigger | Why | Runs | Status | Findings |
|--------|---------|-----|------|--------|----------|
| CEO Review | `/plan-ceo-review` | Scope & strategy | 0 | not run | none |
| Outside Review | codex | Independent 2nd opinion | 0 | skipped | none |
| Eng Review | `/plan-eng-review` | Architecture & tests (required) | 0 | not run | none |
| Design Review | `/plan-design-review` | UI/UX gaps | 1 | issues open | score: 3/10 → 3/10, 0 decisions |
| DX Review | `/plan-devex-review` | Developer experience gaps | 0 | not run | none |

- **OUTSIDE COVERAGE:** design phase skipped; no external or second-model review ran.
- **VERDICT:** No review cleared. Eng review required before shipping under gstack's default gate.

**UNRESOLVED DECISIONS:**
- F1 Comfortable reading column
- F2 "On this page" and progress
- F3 Resume where you left off
- F4 Comfort menu
- F5 Quiet sidebar and focus mode
- F6 Flashcards that remember
- F7 Hide interview answers
- F8 Quiz feedback
- F9 Phone and accessibility basics
- F10 Type and small details
