import {
  StateSchema,
  MessagesValue,
  StateGraph,
  interrupt,
  isInterrupted,
  Command,
  START,
  END
} from "@langchain/langgraph";

import { v4 as uuidv4 } from 'uuid';

import { HumanMessage, AIMessage } from "@langchain/core/messages";
import { MemorySaver } from "@langchain/langgraph";

import * as z from 'zod';
import { log } from './utils.js';

const interruptSchema =  z.object({approved: z.boolean().default(false), note: z.string().default("")});

const graph = new StateGraph(new StateSchema({ messages: MessagesValue }))
  .addNode("user",  () => { 
    return {messages: [new HumanMessage("Whats 42*2?")]};
  })
  .addNode("agent",  () => { 
    return {messages: [new AIMessage("Am I allowed to use a tool?")]};
  })
  .addNode("allow",  () => { 
    return {messages: [new AIMessage("Tool allowed, thanks. 42*2=84. exit")]};
  })
  .addNode("cancel",  () => { 
    return {messages: [new AIMessage("Tool disallowed. exit")]};
  })
  .addNode("interrupt", () => {
    const isApproved = interrupt(
      { question: "Allow tool call?", hello: "true "}, 
      { responseSchema: interruptSchema }
    );
    return new Command({goto: isApproved.approved? "allow" : "cancel"});
    },
    { ends: ["allow", "cancel"] }
  )
  .addEdge(START, "user")
  .addEdge("user", "agent")
  .addEdge("agent", "interrupt")
  .addEdge("cancel", END)
  .addConditionalEdges("allow", async(state) => {
    return /exit/i.test(state.messages.at(-1).content) ? END : "user";
  })
  .compile({checkpointer: new MemorySaver()});

const thread = uuidv4();

const checkpoints = { configurable: { thread_id: thread }};

for await (const [mode, chunk ] of await graph.stream(
   {messages: []}, {...checkpoints, streamMode: ["updates"]})) {
   if (mode === "updates") {
    if (isInterrupted(chunk)) {
      log(chunk);
    }
  }
};

await graph.invoke(
  new Command({resume: { approved: false, note: "Approved by operator"} }),
  checkpoints
);

const finalState = await graph.getState(checkpoints);
log(finalState);

console.assert(finalState.next.length === 0); 