import { workflow } from "./errorHandling";
import { test, expect } from "vitest";

test("workflow", async () => {
  const checkpointDef = { configurable: { thread_id: "1" }};
  
  await workflow.invoke({
    messages: [], 
    pr: "#42", 
    pr_status: "open"
    },
    checkpointDef 
  );

  const invocation = await workflow.getState(checkpointDef);

  expect(invocation.values.pr).toBe("#42");
  expect(invocation.values.pr_status).toBe("not_merged");

  const lastMsg = invocation.values.messages.length - 1;

  expect(invocation.values.messages[lastMsg].content).toBe("Error during merge, aborting");
});