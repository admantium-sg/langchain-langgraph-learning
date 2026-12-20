# LangGraph

## Persistence

### State

- Refs
  - [State](https://docs.langchain.com/oss/javascript/langgraph/graph-api#state)
  - [Define state](https://docs.langchain.com/oss/javascript/langgraph/graph-api-state#define-state)
- Context
  - Shared data that nodes read and update
  - Implemented as channels, named keys of the state object
  - Nodes return partial state updates, invoke defined reducers, update the state
- Concepts
  - Schema: Defines available channels
  - Reducers: Control state updates, e.g. compressing values or extending a list of values
- Implementation
  - Define state with free-form `StateSchema`, or predefined `MessagesValue`, `ReducedValue`, or `UntrackedValue`
  - `StateSchema` differentiates into node/input/output state

### Checkpoints

- Refs
  - [Checkpoints](https://docs.langchain.com/oss/javascript/langgraph/checkpointers)
- Context
  - Save execution state of each graph node's execution state
  - Features
    - Human in the Loop: Inspect, interrupt, approve state graphs
    - Time Travel: Replay prior graph executions, fork graph state
    - Fault tolerance: Restart graph from failed nodes
    - Continuation: State is persisted in successful nodes, and runs can continue from the failed node
- Concepts
  - Threads: Unique identifier, passed as `{configurable: {thread_id: 'name'}}`
  - Checkpoints: Ephemeral/Durable storage, one of `MemorySaver`, `SqliteSaver`, `PostgresSaver`, `MongoDBSaver`, `RedisSaver`, passed during `graph.compile({ checkpointer: new MemorySaver() })`
  - Super-steps: The process of executing all nodes scheduled for execution (linear: one, parallel: many); super-steps and the nodes they execute persist their state seperately
  - Durability: Eagerness of checkpoint persistence
    - `exit`: after complete graph execution
    - `async`: prior step while current super-step is executed
    - `sync`: Wait pending checkpoint writes until run finishes (technically: await the promise resolution)
- Implementation
  - Read single state with `await graph.getState(config)`, with config including `thread_id` and `checkpoint_id`
  - Read complete state with `await graph.getStateHistory(config)`, with config including `thread_id`
  - Filter checkpoints, e.g. `history.find((cp) => cp.metadata.step === 2)`
  - List all threads `[await checkpointer.list({})]`
  - Update state with `graph.updateState()`
- Todo
  - [ ] Replay a graph with user interactions and LLM calls
