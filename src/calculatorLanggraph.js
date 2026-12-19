export const MODEL = "mistralai/mistral-5-nano";
export const BASE_URL = "https://openrouter.ai/api/v1";

import { ChatOpenAI } from "@langchain/openai";
import { tool } from "@langchain/core/tools";
import * as z from "zod";

const model = new ChatOpenAI({
  model: MODEL,
  maxRetries: 2,
  apiKey: process.env.OPENROUTER_API_KEY,
  configuration: {
    baseURL: BASE_URL
  }
});

const completion = await model.invoke("Hi");
console.log(completion)
