import {
  StateSchema,
  StateGraph,
  MessagesValue,
  START,
  END
} from "@langchain/langgraph";

import * as z from "zod";

const State = new StateSchema({
  messages: MessagesValue,
  topic: z.string().default("")
});

function userMsg(message) { 
  return {messages: [message] };
};

function agentMsg (message,topic) {
  return {messages: message, topic: topic};
};

const workflow = new StateGraph(State)
  .addNode("user1", () => userMsg("Hello. I need info about langgraph") ) 
  .addNode("agent1", () => agentMsg("Sure. LangGraph provides deterministic workflows", "LangGraph"))
  .addNode("user2", () => userMsg("Thanks"))
  .addEdge(START, "user1")
  .addEdge("user1", "agent1")
  .addEdge("agent1", "user2")
  .addEdge("user2", END)
  .compile();

export { workflow };
