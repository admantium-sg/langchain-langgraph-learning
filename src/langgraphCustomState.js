import {
  StateSchema,
  ReducedValue,
  UntrackedValue,
  StateGraph,
  START,
  END
} from "@langchain/langgraph";

import { inspect } from "node:util";
import * as z from 'zod';

const log = (msg) => {
  console.log(inspect(msg, {color: true, depth: null}));
};

const schemaDefinitions = {
  step: z.number().default(0), //no reducer, holds most recent value
  cache: new UntrackedValue(
    z.record(
      z.string(),
      z.object(
      { 
        name: z.string(),
        value: z.any()
        }
      )
    )
  ), 
  message: z.string(),
  messages: new ReducedValue(
    z.array(z.string()).default([]), // type
    {
      inputSchema: z.string(),
      reducer: (current, next) => [...current, next] // append next to array
    }
  )
};

const send = (msg) => {
  return () => {
    return {
      message: msg,
      messages: msg
    };
  };
};

const workflow = new StateGraph(
  {
    state: new StateSchema(schemaDefinitions),
    input: new StateSchema({ message: schemaDefinitions.message }),
    output: new StateSchema({ step: schemaDefinitions.step })
  })
  .addNode("a", send("I'm Eda. How can I help you?"))
  .addNode("b", send("I want to merge pr #4 of langchain-langgraph-learning"))
  .addNode("c", send("Ok, let me fetch the PR."))
  .addNode("d", send("The PR is merged. Nothing to do."))
  .addEdge(START, "a")
  .addEdge("a", "b")
  .addEdge("b", "c")
  .addEdge("c", "d")
  .addEdge("d", END);

log(workflow);

export { workflow, log };
