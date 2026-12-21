import {
  StateSchema,
  MessagesValue,
  StateGraph,
  START,
  END
} from "@langchain/langgraph";

import * as z from "zod";
import { MemorySaver } from "@langchain/langgraph";
import { v4 as uuidv4 } from 'uuid';

import { HumanMessage, AIMessage } from "@langchain/core/messages";

import { inspect } from "node:util";

const log = (msg) => {
  console.log(inspect(msg, {color: true, depth: null}));
};

const Checkpointer = new MemorySaver();

const State = new StateSchema({
  messages: MessagesValue,
  pr: z.string().default("")
});

const send = (msg) => {
  return () => {
    return {
      messages: msg
    };
  };
};

let attempt = 0;

const fetchGithubPR = () => {
  if (attempt < 5) {
    attempt++;
    throw new Error("API not reachable");
  }
};

const workflow = new StateGraph(State)
  .addNode("a", send(new AIMessage("I'm Eda. How can I help you?")))
  .addNode("b", send(new AIMessage("I want to merge pr #4 of langchain-langgraph-learning")))
  .addNode("c", send(new HumanMessage("Ok, let me fetch the PR.")))
  .addNode("d", fetchGithubPR, { 
    retryPolicy: {
      maxAttempts: 6,
      initialInterval: 500,
      backoffFactor: 1.2
    }
  })
  .addNode("e", send(new AIMessage("Still processing. Please stand by.")))
  .addNode("f", send(new AIMessage("The PR is merged. Nothing to do.")))
  .addEdge(START, "a")
  .addEdge("a", "b")
  .addEdge("b", "c")
  .addEdge("c", "d")
  .addEdge("c", "e")
  .addEdge("d", "f")
  .addEdge("f", END)
  .compile({checkpointer: Checkpointer});

const checkpointDef = { configurable: { thread_id: uuidv4() }};

try {
  await workflow.invoke(
    {messages: [], pr: "#4"},
    checkpointDef
  );
} catch (error) {
  console.log(error)
}

const invocation = await workflow.getState(checkpointDef);
log(invocation)