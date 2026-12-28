import {
  StateGraph,
  MessagesValue,
  StateSchema,
  ReducedValue,
  START,
  END
} from "@langchain/langgraph";

import * as z from "zod";

import { ChatOpenRouter } from "@langchain/openrouter";
import { MODEL_ID, BASE_URL, getApiKey, log } from "./utils.js";

const State = new StateSchema({
  messages: MessagesValue,
  task: z.string().default(""),
  topic: z.string().default(""),
  answer: z.string().default(""),
  grade: z.enum(["superficial", "hallucinated", "factful"]).default("superficial"),
  feedback: z.string().default(""),
  evalCount: new ReducedValue(
    z.number().default(0),
    { reducer: (a,b) => a + b}
  )
});

const feedbackSchema = z.object({
  grade: z.enum(["superficial", "hallucinated", "factful"]),
  feedback: z.string().default("")
});

const model = new ChatOpenRouter({
  baseUrl: BASE_URL,
  model: MODEL_ID,
  apiKey: getApiKey()
});

const evaluatorModel = model.withStructuredOutput(feedbackSchema);

const llmWorkerNode = async(state) => {
  let msg;
  if (state.feedback) {
    msg = await model.invoke(
      `Apply ${state.feedback} to refine this task: ${state.task}`
    );
  } else {
    msg = await model.invoke(`Topic: ${state.topic}. Your task: ${state.task}`);
  }
  return { messages: [{ role: "assistant", content: msg.content }], answer: msg.content };
}; 

const llmEvaluatorNode = async(state) => {
  const {grade, feedback}= await evaluatorModel.invoke(
    `Provide a grade regarding the following
     Topic: ${state.topic}
     Answer: ${state.answer}
     `);
  return {grade, feedback, evalCount: 1};
}; 

const workflow = new StateGraph(State)
  .addNode("user", (state) => ({role: "user", messages: [state.task]}))
  .addNode("llmWorkerNode", llmWorkerNode)
  .addNode("llmEvaluatorNode", llmEvaluatorNode)
  .addEdge(START, "user")
  .addEdge("user", "llmWorkerNode")
  .addEdge("llmWorkerNode", "llmEvaluatorNode")
  .addConditionalEdges("llmEvaluatorNode",  (state) => {
    return (state.grade === "factful" || state.evalCount >= 3) ? END : "llmWorkerNode";
  })
  .compile();

const state = await workflow.invoke({task: "Explain the main use cases.", topic: "LangChain"});
log(state);

