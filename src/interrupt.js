import {
  StateSchema,
  MessagesValue,
  StateGraph,
  interrupt,
  Command,
  START,
  END
} from "@langchain/langgraph";

import { v4 as uuidv4 } from 'uuid';

import { HumanMessage, AIMessage } from "@langchain/core/messages";
import { MemorySaver } from "@langchain/langgraph";

import { log } from './utils.js';

const graph = new StateGraph(new StateSchema({ messages: MessagesValue }))
  .addNode("user",  () => { 
    return {messages: [new HumanMessage("Whats 42*2?")]};
  })
  .addNode("agent",  () => { 
    return {messages: [new AIMessage("Am I allowed to use a tool?")]};
  })
  .addNode("agent2",  () => { 
    return {messages: [new AIMessage("Tool allowed, thanks. 42*2=84. exit")]};
  })
  .addNode("interrupt", (state) => {
    const question = state.messages.at(-1);
    log(question);
    const answer = interrupt("Allow tool call?");
    log(answer);
    return { answer };
  })
  .addEdge(START, "user")
  .addEdge("user", "agent")
  .addEdge("agent", "interrupt")
  .addEdge("interrupt", "agent2")
  .addConditionalEdges("agent2", async(state) => {
    return /exit/i.test(state.messages.at(-1).content) ? END : "user";
  })
  .compile({checkpointer: new MemorySaver()});

const thread = uuidv4();

const checkpoints = { configurable: { thread_id: thread }};

await graph.invoke(
  {messages: []},
  checkpoints
);

const run2 = await graph.invoke(
  new Command({resume: true}),
  checkpoints
);

log(run2);

const finalState = await graph.getState(checkpoints);
log(finalState);

console.assert(finalState.next.length === 0); 