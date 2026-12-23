import { tool } from "@langchain/core/tools";
import { ChatOpenRouter } from "@langchain/openrouter";
import {
  StateSchema,
  StateGraph,
  MessagesValue,
  START,
  END,
} from "@langchain/langgraph";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import * as z from "zod";

import { MODEL_ID, BASE_URL, getApiKey, log } from "./utils.js";

const arithmetics = tool(
  async ({ operator, i, j }) => {
    switch (operator) {
      case "+": return `${i} + ${j} = ${i + j}`;
      case "-": return `${i} - ${j} = ${i - j}`;
      case "*": return `${i} * ${j} = ${i * j}`;
      case "/": return j === 0 ? "Error: division by zero" : `${i} / ${j} = ${i / j}`;
      default:  return `Error: unknown operator "${operator}"`;
    }
  },
  {
    name: "arithmetics",
    description: "add/sub/mult/div two numbers. operator is one of + - * /",
    schema: z.object({
      operator: z.enum(["+", "-", "*", "/"]),
      i: z.number(),
      j: z.number(),
    }),
  }
);

const model = new ChatOpenRouter({
  baseURL: BASE_URL,
  model: MODEL_ID,
  apiKey: getApiKey(),
}).bindTools([arithmetics]);

const State = new StateSchema({ messages: MessagesValue });

const workflow = new StateGraph(State)
  .addNode("agent", async (state) => {
    const reply = await model.invoke(state.messages);
    return { messages: [reply] };
  })
  .addNode("tools", new ToolNode([arithmetics]))
  .addEdge(START, "agent")
  .addConditionalEdges("agent", (state) =>
    state.messages.at(-1).tool_calls?.length ? "tools" : END
  )
  .addEdge("tools", "agent")
  .compile();

for await (const chunk of await workflow.stream(
  { messages: ["What is 42/2?"] },
  { streamMode: "tools" }
)) {
  log(chunk);
}
