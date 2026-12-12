// Every chart in lib/charts.js, one per step. The numbers are made up for the demo.
import { bar, line, stackedBar, tokenBudget, scatter, waterfall, chartTable } from "../lib/charts.js";

const rupees = (n) => `₹${n.toLocaleString("en-IN")}`;

const CHARTS = [
  { kind: "bar", draw: bar, title: "Bar chart",
    spec: { caption: "Made-up scores by document", items: [{ label: "Refund policy", value: 82 }, { label: "Data rollover", value: 41 }, { label: "Roaming", value: 17 }] },
    what: "Three bars compare one number across three documents." },
  { kind: "line", draw: line, title: "Line chart", play: true,
    spec: { caption: "Made-up loss by epoch", x: ["epoch 1", "epoch 2", "epoch 3", "epoch 4", "epoch 5"],
      series: [{ name: "Training loss", values: [2.4, 1.6, 1.1, 0.8, 0.6] }, { name: "Validation loss", values: [2.5, 1.8, 1.4, 1.4, 1.6] }] },
    what: "Two lines show how two numbers change over five rounds." },
  { kind: "stackedBar", draw: stackedBar, title: "Stacked bar chart",
    spec: { caption: "Made-up latency in milliseconds", unit: "ms", series: ["Retrieval", "Model", "Checks"],
      items: [{ label: "Simple question", parts: [120, 600, 80] }, { label: "Long question", parts: [180, 1400, 90] }] },
    what: "Each bar is one request, split into the parts that took time." },
  { kind: "tokenBudget", draw: tokenBudget, title: "Token budget",
    spec: { caption: "Made-up context window", limit: 8000, segments: [{ label: "System", tokens: 600 }, { label: "Tools", tokens: 900 },
      { label: "History", tokens: 2800 }, { label: "Retrieved", tokens: 1500 }, { label: "Question", tokens: 100 }] },
    what: "One bar is the context window, split into what fills it." },
  { kind: "scatter", draw: scatter, title: "Scatter plot",
    spec: { caption: "Made-up points", xLabel: "Cost", yLabel: "Quality", groups: ["Small models", "Large models"],
      points: [{ label: "A", x: 2, y: 61 }, { label: "B", x: 4, y: 68 }, { label: "C", x: 11, y: 83, group: 1 }, { label: "D", x: 15, y: 86, group: 1 }] },
    what: "Each point is one model, placed by its cost and its quality." },
  { kind: "waterfall", draw: waterfall, title: "Waterfall chart", play: true,
    spec: { caption: "Made-up daily bill", format: rupees, start: { label: "Baseline", value: 1000 },
      steps: [{ label: "Prompt caching", delta: -300 }, { label: "Longer answers", delta: 100 }, { label: "Routing", delta: -250 }], endLabel: "New bill" },
    what: "A starting bill, then each change that moves it up or down." },
];

export default {
  id: "demo-charts",
  title: "Demo: the lab's charts",
  real: "These numbers are made up to show each chart. They measure nothing.",
  init: () => ({}),
  steps: CHARTS.map(({ kind, draw, title, spec, what, play }) => ({
    id: kind.toLowerCase(),
    title,
    play,
    run: (state) => ({ ...state, chart: kind }),
    view: (state, knobs, data, progress = 1) => draw(spec, progress),
    text: () => ({ what, how: "The chart is drawn as shapes and text, so it scales to any screen.",
      why: "Select Show as table to read the same numbers as text." }),
    table: () => chartTable(kind, spec),
  })),
};
