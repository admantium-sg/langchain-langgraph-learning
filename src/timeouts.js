import {
  StateGraph,
  StateSchema,
  MessagesValue,
  MemorySaver,
  START,
  END
} from "@langchain/langgraph";

import { log } from './utils.js';

const State = new StateSchema({
  messages: MessagesValue,
});

async function requestApi(ms) {
  function sleep(ms) {
    return new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  };
  await sleep(ms);
  return {messages: "API call succeeded"};
};

const workflow = new StateGraph(State)
  .addNode("a", () => requestApi(21_00), {
    timeout: {
      runTimeout: 26_00
    }
  })
  .addEdge(START,"a")
  .addEdge("a",END)
  .compile({checkpointer: new MemorySaver()});

const checkpointDef = { configurable: { thread_id: "1" }};
await workflow.invoke({}, checkpointDef);

const invocation = await workflow.getState(checkpointDef);
log(invocation);