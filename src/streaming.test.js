import { workflow } from "./streaming";
import { test, expect } from "vitest";

test("workflow", async () => {
  const debugOutput = await Array.fromAsync(
    await workflow.stream( {}, { streamMode: "updates"} )
  );

  const outputArray = Object.entries(debugOutput);
  expect(outputArray.length).toBe(3);

  const [, update] = outputArray[1];
  expect(update).to.have.property('agent1');
  expect(update.agent1.messages.content).toBe("Sure. LangGraph provides deterministic workflows");
  expect(update.agent1.topic).toBe("LangGraph");
});
