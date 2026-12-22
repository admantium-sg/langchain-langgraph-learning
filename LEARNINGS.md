# LangGraph

## Persistence

### State

- Refs
  - [State](https://docs.langchain.com/oss/javascript/langgraph/graph-api#state)
  - [Define state](https://docs.langchain.com/oss/javascript/langgraph/graph-api-state#define-state)
- Context
  - Shared data that nodes read and update
  - Implemented as channels, named keys of the state object
  - Nodes return partial state updates, invoke defined reducers, and update the state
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
  - Save the execution state of each graph node's execution
  - Features
    - Human in the Loop: Inspect, interrupt, approve state graphs
    - Time Travel: Replay prior graph executions, fork graph state
    - Fault tolerance: Restart graph from failed nodes
    - Continuation: State is persisted in successful nodes, and runs can continue from the failed node
- Concepts
  - Threads: Unique identifier, passed as `{configurable: {thread_id: 'name'}}`
  - Checkpointers: Ephemeral/Durable storage, one of `MemorySaver`, `SqliteSaver`, `PostgresSaver`, `MongoDBSaver`, `RedisSaver`, passed during `graph.compile({ checkpointer: new MemorySaver() })`
  - Super-steps: The process of executing all nodes scheduled for execution (linear: one, parallel: many); super-steps and the nodes they execute persist their state separately
  - Durability: Eagerness of checkpoint persistence
    - `exit`: after complete graph execution
    - `async`: prior step while current super-step is executed
    - `sync`: Wait for pending checkpoint writes until run finishes (technically: await the promise resolution)
- Implementation
  - Read single state with `await graph.getState(config)`, with config including `thread_id` and `checkpoint_id`
  - Read complete state with `await graph.getStateHistory(config)`, with config including `thread_id`
  - Filter checkpoints, e.g. `history.find((cp) => cp.metadata.step === 2)`
  - List all threads `[await checkpointer.list({})]`
  - Update state with `graph.updateState()`
- Process
  - For a checkpoint to be generated, an object `{ configurable: { thread_id: "uuid" }}` must be passed. With this object, the checkpoints and their data can be accessed.

### Steps

- Context
  - Steps are units of execution inside a graph, processing nodes starting with the special node `__start__` and stopping with `__end__`
  - Checkpoints are written at the end of each step, and they persist the graph state that is governed by the nodes' output
- Process
  - step -1: A "non-step" that does not execute the graph, but forwards `invoke` input data to be processed in the next step. It produces an `input` checkpoint
  - step 0: the genesis node `__start__` processes passed input, filtered by the input schema, and writes the state. It produces a `loop` checkpoint
  - step 1..?: All following nodes can return data that directly changes the internal state, which is governed by the state schema. Plain fields of the channel are overwritten, while fields with reducers accumulate or compute their state data
    - Take care: reducer fields with no initial value will be overwritten with the reducer's return value
  - step ?: From the final node, the graph's last edge points to the special virtual node `END`, which finishes graph execution
- Rules
  - An input schema is only applied to data passed to `invoke`
  - The output schema is applied to the internal state and filters what the graph returns
  - The internal state schema can be updated by the return values of all intermediate nodes

### Fault Tolerance

- Refs
  - [Fault Tolerance](https://docs.langchain.com/oss/javascript/langgraph/fault-tolerance)
- Context
  - Node execution might result in errors, and the graph cannot continue
  - Several mechanisms help to ensure state persistence and/or continuation of graph execution
- Concepts
  - Retries: Automatic retries triggered by defined exceptions and with specific backoff settings
  - Timeouts: Absolute limit that a node might spend executing
  - Error handling: Explicit behavior that's executed when retries are exhausted
  - Idempotency Key: A value external to a node execution, which provides reproducibility across resumes and retries of failed node executions
- Retries implementation
  - Retry configuration with `retryPolicy`

  ```js
  .addNode("callApi", callApi, {retryPolicy: {max_attempts: 3}})
  ```

  - Also exposes a `retryOn` property that holds a conditional function to check whether a retry should be made
  - The `runtime` object keeps track of how often a retry was attempted, which can be checked with `if ((runtime.executionInfo?.nodeAttempt ?? 1) > 1)`
- Timeouts implementation
  - Timeouts are added with an object defining `runTimeout` and `idleTimeout`
  - Use `refreshOn: heartbeat` to control idle time
  - Retry runs the entire node function again; failed runs are not persisted in the state, which ensures idempotency of the run
- Error Handling
  - An error handler has the signature `(state, error)`
  - Configured by the property `errorHandler: functionName` at a node
  - The received `NodeError` class includes the concrete error
  - `StateGraphs` can receive a `.setNodeDefaults()`
- Error Handling Strategy
  - Temporary: `retryPolicy`
  - Recoverable errors: `errorHandler`
  - LLM: `errorHandler` with `Command` router
  - User: `interrupt`
