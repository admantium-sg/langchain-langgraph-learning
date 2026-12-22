import {
  Command,
  StateSchema,
  MessagesValue,
  StateGraph,
  START,
  END
} from "@langchain/langgraph";

import * as z from "zod";
import { MemorySaver } from "@langchain/langgraph";

import { HumanMessage, AIMessage } from "@langchain/core/messages";

import { log } from './utils.js';

const Checkpointer = new MemorySaver();

const State = new StateSchema({
  messages: MessagesValue,
  pr: z.string().default(""),
  pr_status: z.string().default("")
});

function send(msg) {
  return () => {
    return {
      messages: msg
    };
  };
};

function sendAndSetState(msg, update = {}) {
  return () => {
    return {
      messages: msg,
      ...update
    };
  };
};

let attempt = 0;

function fetchGithubPr() {
  if (attempt < 6) {
    attempt++;
    throw new Error("API not reachable");
  }
};

function githubPrErrorHandler(state, error) {
  log(error);
  log(`Node ${error.node}`);
  log("Continuing graph execution");
  return new Command({
    update: {  pr_status: "not_merged"},
    goto: "g"
  });
};

const workflow = new StateGraph(State)
  .addNode("a", send(new AIMessage("I'm Eda. How can I help you?")))
  .addNode("b", send(new AIMessage("I want to merge pr #4 of langchain-langgraph-learning")))
  .addNode("c", send(new HumanMessage("Ok, let me fetch the PR.")))
  .addNode("d", fetchGithubPr, { 
    retryPolicy: {
      maxAttempts: 4,
      initialInterval: 500,
      backoffFactor: 1.2
    },
    errorHandler: githubPrErrorHandler
  })
  .addNode("e", send(new AIMessage("Still processing. Please stand by.")))
  .addNode("f", sendAndSetState(
    new AIMessage("The PR is merged. Nothing to do.")),
    { pr_status: "merged"}
  )
  .addNode("g", send(new AIMessage("Error during merge, aborting")))
  .addEdge(START, "a")
  .addEdge("a", "b")
  .addEdge("b", "c")
  .addEdge("c", "d")
  .addEdge("c", "e")
  .addEdge("d", "f")
  .addEdge("f", END)
  .addEdge("g", END)
  .compile({checkpointer: Checkpointer});

export { workflow };