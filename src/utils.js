import { inspect } from "node:util";

export const log = (msg) => {
  console.log(inspect(msg, {color: true, depth: null}));
};

export const MODEL_ID = "mistralai/mistral-5-nano";
export const BASE_URL = "https://openrouter.ai/api/v1";

export function getApiKey() {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("Missing OPENROUTER_API_KEY");
  return key;
};
