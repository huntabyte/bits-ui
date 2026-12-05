---
"bits-ui": minor
---

Add an `onToolCall` lifecycle hook (and `AgentToolCallEvent` type) to `createAgent()`, `composeAgents()`, and `registerTools()` in `bits-ui/experimental/agent`. It fires on `"start"`, `"end"`, and `"error"` for `snapshot`, `query`, and `act` calls with the invocation `source` (`"agent"` or `"webmcp"`) and an `abort()` callback, making it straightforward to render an active-control indicator and "Stop" button whenever an agent is driving the page.
