import {
  StateSchema,
  StateGraph,
  MessagesValue,
  MemorySaver,
  START,
  END
} from "@langchain/langgraph";

import { ChatOpenRouter } from "@langchain/openrouter";

import * as z from "zod";

import { MODEL_ID, BASE_URL, getApiKey, log } from "./utils.js";

const Checkpointer = new MemorySaver();

const State = new StateSchema({
  messages: MessagesValue,
  topic: z.string().default("undefined")
});

const checkpointDef = { configurable: {thread_id: "1"}}

const model = new ChatOpenRouter({
  baseUrl: BASE_URL,
  model: MODEL_ID,
  apiKey: getApiKey()
})

const workflow = new StateGraph(State)
  .addNode("user", async (state) => {})
  .addNode("agent", async (state) => {
    const answer = await model.invoke(state.messages)
    return { messages: [answer] }
  })
  .addEdge(START, "user")
  .addEdge("user", "agent")
  .addEdge("agent", END)
  .compile({Checkpointer})

for await (const [chunk, metadata] of await workflow.stream(
  { messages: ["What is LangGraph"], topic: "LangGraph"},
  { ...checkpointDef, streamMode: "messages"}
)) {
  if (chunk.content) {
    log(chunk.content + "/")
  }
}
