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

### Stores

- Context
  - Persist state across runs, extending checkpointers from short to long-term store
- Memory Implementation
  - Create a namespace tuple consisting of `userId, storeName`
  - Store with `.put(namespace, id, {facts})`, where facts are key-value pairs
  - Retrieve with `.search`, providing the `namespace` and a `{limit: number}`
  - See available namespaces with `.listNamespaces( { prefix: searchName })`
- Semantic Search
  - Configure a store with an embedding model to enable vector search

  ```js
  const store = new InMemoryStore({
    index: {
      embeddings: new OpenAIEmbeddings({model: "text-embedding-small" })
      dims: 1024
      fields: ["topic"]
    }
  })
  ```

  - When storing semantically, the embedding fields can be provided, only updating what's explicitly requested
- Usage
  - Enable both Checkpointer and MemoryStore by passing `{ configurable: {thread_id: "1"}, context: { userId} }` to graph.invoke or graph.stream

## Operations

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

### Streaming

- Refs
  - [Streaming](https://docs.langchain.com/oss/javascript/langgraph/streaming)
- Context
  - Executing a graph with `graph.stream(inputs, {streamMode: "updates"})` yields chunks of text
  - There are 5 different stream modes
    - `values`: Full state after each step
    - `updates`: Only state updates after each step
    - `messages`: A tuple of LLM token and metadata
    - `tools`: Tool call lifecycle events
    - `debug`: All available infos
  - LLM Token Streaming
    - outputs token-by-token all output produced by the model
    - data structure is `[message_chunk, metadata]`
    - Filter by node-name or tags provided to the LLM
  - Tool
    - Stream Tool-Lifecycle events of `start`, `event`, `end` and `error`
  - Subgraphs
    - Streams from subgraphs can be enabled by passing `graph.stream({}, {subgraphs: true})`

### Interrupts

- Context
  - Pause graph execution to wait for internal input
    - State is saved by the checkpoint
  - Provides structured JSON to the requester, and then issues a `Command` to continue the flow
  - Resuming an interrupt runs the complete graph again
- Implementation
  - In any node, call `interrupt`
    - Current graph state is saved in the Checkpointer
    - The current state is persisted in the `__interrupt__` field of the surfaced node
    - Graph waits indefinitely
    - The user response becomes the return value of the interrupt function
    - To resume the graph, it must be passed a Command object with `{resume: true}`, and the input to `interrupt` becomes a value.
    - Provide a `responseSchema` to guard the responses
- Usage
  - Human in the loop: Encapsulate the `graph.stream` in a while loop, intercept updates with `isInterrupted(chunk), resume with user response, and stop when interrupt lengths are zero.
  - In an approval node, first "raise" interrupt, then use its return value to check and issue a command like `new Command({ goto: proceed })`
  - Interrupts can be embedded into a tool too
- Rules
  - Interrupts are generating exceptions, putting them in try-catch blocks could prevent execution flow
  - Keep interrupts in the same order
  - Only return serializable JSON values
  - Side effects before interrupt need to be idempotent

## Workflows

- Enrich LLM calls with harness-features
  - Context: Define state to keep messages
  - Tools: Add structured definition and executable functions that an LLM can invoke
  - Loop: Enable an LLM to send messages repeatedly with a growing context to fulfill complex tasks
  - Memory: Store facts and operations insights that provide a task-independent execution context
  - Guardrails: Provide protection against harmful actions with permissions and allow lists
- Prompt Chaining: Use conditional edges that test state and route forward to a prior node
- Parallelization: From Start node, connect parallel running nodes, then collect results in an aggregator, which automatically waits until all inputs are delivered.
- Router: Use `llm.withStructuredOutput`, then add a conditional edge to forward calls to the determined target.
- Orchestrator: Dispatch multiple workloads to a named node with calling `Send`, effectively creating a work queue. Graph execution waits, superstep resolution becomes the unit of synchronization for all of these dispatches to be finished.
- Evaluator Optimizer: LLM results are checked by another LLM or Human, and redone when quality criteria threshold do not hold.
- Agents: Define toolset and guidelines for an autonomous workflow that completes a given task
