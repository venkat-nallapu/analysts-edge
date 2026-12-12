// Shared loader for the retrieval tests.
import { readJson } from "./helpers.mjs";

export const corpus = readJson("data/rag/corpus.json");
export const lexicon = readJson("data/rag/lexicon.json");
export const queries = readJson("data/rag/queries.json");
export const rerankScores = readJson("data/rag/rerank.json");
export const q = (id) => queries.find((x) => x.id === id);
