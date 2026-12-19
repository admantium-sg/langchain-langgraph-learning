import { HumanMessage } from "@langchain/core/messages";
import { inspect } from "node:util";

import {
  StateSchema,
  MessagesValue,
  StateGraph,
  START,
  END
} from "@langchain/langgraph";

import { MemorySaver } from "@langchain/langgraph";
import { v4 as uuidv4 } from 'uuid';

const checkpointer = new MemorySaver();

const State = new StateSchema({
  messages: MessagesValue,
});

const graph = new StateGraph(State)
  .addNode("a", async () => { 
    return await {messages: [new HumanMessage("Whats 42*2? Whats 21+21?")]};
  })
  .addNode("b", async () => { 
    return await {messages: [new HumanMessage("Whats the difference between these numbers?")]};
  })
  .addEdge(START, "a")
  .addEdge("a", "b")
  .addEdge("b", END)
  .compile({checkpointer});

const checkpoints = { configurable: { thread_id: uuidv4() }};

await graph.invoke(
  {messages: []},
  checkpoints
);

const history = (
  await Array.fromAsync(graph.getStateHistory(checkpoints))
).toReversed();

for (const step of history) {
  console.log('----------------------------');
  console.log(inspect(step, { colors: true, depth: null }));
}
