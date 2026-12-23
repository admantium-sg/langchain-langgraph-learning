import { test, expect } from "vitest";
import { MemorySaver } from "@langchain/langgraph";

import { workflow } from "./langgraphCustomState";

import { v4 as uuidv4 } from 'uuid';

test("workflow", async () => {
  const uid = uuidv4();
  const checkpointDef = { 
    configurable: { thread_id: uid}
  };
 
  const graph = workflow.compile(
    { checkpointer: new MemorySaver }
  );

  await graph.invoke({}, checkpointDef);

  const history = (
    await Array.fromAsync(graph.getStateHistory(checkpointDef))
  ).toReversed();

  console.log("index|step|source|next|state");
  history.forEach((s, i) => console.log(i, s.metadata.step, s.metadata.source, s.next, s.values));

  expect(history[0]).toBeDefined();
  expect(history[0].metadata?.step).toBe(-1);
  expect(history[0].next[0]).toBe('__start__'); // special start node
  
  expect(history[1].metadata?.step).toBe(0);
  expect(history[1].values?.message).to.equal(undefined);
  
  expect(history[2].metadata?.step).toBe(1);
  expect(history[2].values?.message).to.equal("I'm Eda. How can I help you?");

  expect(history[4].values?.message).to.equal("Ok, let me fetch the PR.");
  
  expect(history[5].values?.messages).to.eql([
    "I'm Eda. How can I help you?",
    "I want to merge pr #4 of langchain-langgraph-learning",
    "Ok, let me fetch the PR.",
    "The PR is merged. Nothing to do."
  ]);

  await graph.invoke({}, checkpointDef);
  const stateFollowingTwoInvocations = await graph.getState(checkpointDef);
  expect(stateFollowingTwoInvocations.metadata.step).toBe(10);

  expect(stateFollowingTwoInvocations.values?.messages).to.eql([
    "I'm Eda. How can I help you?",
    "I want to merge pr #4 of langchain-langgraph-learning",
    "Ok, let me fetch the PR.",
    "The PR is merged. Nothing to do.",
    "I'm Eda. How can I help you?",
    "I want to merge pr #4 of langchain-langgraph-learning",
    "Ok, let me fetch the PR.",
    "The PR is merged. Nothing to do."
  ]);
});
