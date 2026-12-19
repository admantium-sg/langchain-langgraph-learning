export const MODEL = "mistralai/mistral-5-nano";
export const BASE_URL = "https://openrouter.ai/api/v1";

import { ChatOpenAI } from "@langchain/openai";
import { tool } from "@langchain/core/tools";
import * as z from "zod";

const add = tool(({i, j}) => i + j, {
  name: "add",
  description: "add two numbers",
  schema: z.object({
    i: z.number(),
    j: z.number()
  })
});

const sub = tool(({i, j}) => i - j, {
  name: "sub",
  description: "sub two numbers",
  schema: z.object({
    i: z.number(),
    j: z.number()
  })
});

const mult = tool(({i, j}) => i * j, {
  name: "mult",
  description: "mult two numbers",
  schema: z.object({
    i: z.number(),
    j: z.number()
  })
});

const div = tool(({i, j}) => i / j, {
  name: "div",
  description: "div two numbers",
  schema: z.object({
    i: z.number(),
    j: z.number()
  })
});

let model = new ChatOpenAI({
  model: MODEL,
  maxRetries: 2,
  apiKey: process.env.OPENROUTER_API_KEY,
  configuration: {
    baseURL: BASE_URL
  },
});

model = model.bindTools([add, sub, mult, div]);

const mathTask = await model.invoke("Whats 42*2? Whats 21+21?");
console.log(mathTask);
