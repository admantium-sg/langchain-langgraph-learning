import {
  StateSchema,
  StateGraph,
  MessagesValue,
  MemorySaver,
  START,
  END
} from "@langchain/langgraph";

import { tool } from "@langchain/core/tools";
import { ToolNode } from "@langchain/langgraph/prebuilt";

import { ChatOpenRouter } from "@langchain/openrouter";

import * as z from "zod";

import { MODEL_ID, BASE_URL, getApiKey, log } from "./utils.js";

const Checkpointer = new MemorySaver();

const State = new StateSchema({
  messages: MessagesValue,
  topic: z.string().default("undefined")
});

const checkpointDef = { configurable: {thread_id: "1"}};

const arithmethics = tool(
  async function* ({o,i,j}) {
    switch (o) {
      case "+":
        yield { message: `${i}+${j}=` + (i+j)}; break;
      case "-":
        yield { message: `${i}+${j}=` + (i-j)}; break;
      case "*":
        yield { message: `${i}+${j}=` + (i*j)}; break;
      case "/":
        yield { message: `${i}+${j}=` + (i/j)}; break;
    }
  },
  {
    name: "arithmethics",
    description: "add/sub/mult/div two numbers. o is one of + - * /",
    schema: z.object({
      o: z.string(),
      i: z.number(),
      j: z.number()
    }),
  }
);

const model = new ChatOpenRouter({
  baseURL: BASE_URL,
  model: MODEL_ID,
  apiKey: getApiKey()
}).bindTools([arithmethics]);

const workflow = new StateGraph(State)
  .addNode("user", async () => ({}))
  .addNode("agent", async (state) => {
    const answer = await model.invoke(state.messages);
    return { messages: [answer] };
  })
  .addNode("tools", new ToolNode([arithmethics]))
  .addEdge(START, "user")
  .addEdge("user", "agent")
  .addConditionalEdges("agent", (state) => {
    const msg = state.messages.at(-1);
    const nextNode = msg.tool_calls?.length ? "tools" : END;
    return nextNode;
  })
  .addEdge("tools", "agent")
  .compile({checkpointer: Checkpointer});

for await (const [mode, chunk ] of await workflow.stream(
  { messages: ["What is 42/2"], topic: "Math"},
  { ...checkpointDef, streamMode: ["updates", "tools"]}
)) {
  log(mode);
  if (mode === "tools") {
    log(chunk.event);
    if (chunk.input !== undefined) log(chunk.input);
    if (chunk.data !== undefined) log(chunk.data);
  }
}
