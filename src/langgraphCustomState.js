import {
  MemorySaver,
  StateSchema,
  ReducedValue,
  UntrackedValue,
  StateGraph,
  START,
  END
} from "@langchain/langgraph";

import { AIMessage, HumanMessage } from "@langchain/core/messages";

import { inspect } from "node:util";
import { v4 as uuidv4 } from 'uuid';
import * as z from 'zod';

const log = (msg) => {
  console.log(inspect(msg, {color: true, depth: null}))
}

const Checkpointer = new MemorySaver();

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
    z.array(z.string()), // type
    {
      inputSchema: z.string(),
      reducer: (current, next) => [...current, next] // append next to array
    }
  )
}

const workflow = new StateGraph(
  {
    state: new StateSchema(schemaDefinitions),
    input: new StateSchema({ message: schemaDefinitions.message }),
    output: new StateSchema({ step: schemaDefinitions.step })
  })
  .addNode("a", async () => {
    return await { message: new AIMessage("I'm Eda. How can I help you?")}
  })
  .addNode("b", async () => {
    return await { message: new AIMessage("I want to merge pr #4 of langchain-langgraph-learning")}
  })
  .addNode("c", async () => {
    return await { message: new AIMessage("Ok, let me fetch the PR.")}
  })
  .addNode("d", async () => {
    return await { message: new AIMessage("The PR is merged. Nothing to do.")}
  })
  .addEdge(START, "a")
  .addEdge("a", "b")
  .addEdge("b", "c")
  .addEdge("c", "d")
  .addEdge("d", END)
  .compile({Checkpointer});

log(workflow)