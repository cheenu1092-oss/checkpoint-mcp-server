# Technical Specification: checkpoint-mcp-server

## Overview

`checkpoint-mcp-server` exposes the Check Point Management API via the Model
Context Protocol (MCP), allowing AI assistants and automated agents to read and
modify Check Point firewall configuration.

The server is distributed as two independent entry points with different
interface philosophies:

| Mode | Entry point | Interface style |
|---|---|---|
| Traditional | `src/traditional/index.ts` | Many named tools, one per operation |
| Code mode | `src/code-mode/index.ts` | Single `checkpoint_execute` tool + free-form JS |

---

## Architecture

### Traditional Mode

```
Claude / AI agent
      |
      | MCP (stdio)
      v
src/traditional/index.ts        — Server bootstrap, request routing
      |
      +-- tools/system.ts       — Session, task, gateway tools
      +-- tools/objects.ts      — Host, network, group, service tools
      +-- tools/policy.ts       — Access layer and rule tools
      +-- tools/nat.ts          — NAT rulebase and rule tools
      |
      v
src/client.ts                   — CheckPointClient (HTTP + session management)
      |
      v
Check Point Management API (HTTPS)
```

Each tools file exports:

```typescript
export const tools: Tool[]
export async function handleTool(
  name: string,
  args: Record<string, unknown>,
  client: CheckPointClient,
  config: Config
): Promise<{ content: Array<{ type: "text"; text: string }> }>
```

The index file aggregates all tools arrays and routes `CallTool` requests to
the correct handler using Set-based O(1) lookups.

### Code Mode

```
Claude / AI agent
      |
      | MCP (stdio)
      v
src/code-mode/index.ts          — Server bootstrap, single tool dispatch
      |
      v
src/code-mode/executor.ts       — AsyncFunction-based code runner
      |
      v
src/client.ts                   — CheckPointClient instance (injected)
      |
      v
Check Point Management API (HTTPS)
```

---

## Tool Naming Conventions

- All tools are prefixed with `checkpoint_` to avoid collision with other MCP servers.
- List operations use plural noun: `checkpoint_show_hosts`, `checkpoint_show_networks`.
- Single-object fetch uses singular noun: `checkpoint_show_host`, `checkpoint_show_network`.
- CRUD verbs: `add` (create), `set` (update), `delete` (delete).
- Sub-resource operations include the parent: `checkpoint_show_access_rulebase`, `checkpoint_add_nat_rule`.
- System operations use descriptive names: `checkpoint_publish`, `checkpoint_discard`.

---

## Write Protection Model

Write protection is controlled by the `CHECKPOINT_ENABLE_WRITE` environment
variable which maps to `Config.enableWrite: boolean`.

When `enableWrite` is `false` (the default), any tool in the set of write
operations returns an error message immediately, without contacting the API:

```
Write operations are disabled. Set the CHECKPOINT_ENABLE_WRITE=true
environment variable to enable object creation, modification, and deletion.
```

The set of write tools per category:

**Objects:** `checkpoint_add_host`, `checkpoint_set_host`, `checkpoint_delete_host`,
`checkpoint_add_network`, `checkpoint_set_network`, `checkpoint_delete_network`,
`checkpoint_add_group`, `checkpoint_set_group`, `checkpoint_delete_group`

**Policy:** `checkpoint_add_access_rule`, `checkpoint_set_access_rule`, `checkpoint_delete_access_rule`

**NAT:** `checkpoint_add_nat_rule`, `checkpoint_set_nat_rule`, `checkpoint_delete_nat_rule`

Read-only tools (`show_*`) and session management tools (`publish`, `discard`,
`show_session`, etc.) are not gated by `enableWrite` — publish and discard are
intentionally always available to allow operators to clean up dangling sessions.

---

## Check Point API Transaction Model

The Check Point Management API uses a **session-based optimistic locking**
model:

1. **Login** — `POST /web_api/login` with credentials. Returns a session ID
   (`sid`) which must be sent as the `X-chkp-sid` HTTP header on subsequent
   requests.

2. **Pending changes** — Object creation (`add-*`), modification (`set-*`),
   and deletion (`delete-*`) operations create changes that are stored as
   pending within the current session only. Other administrators cannot see
   these changes yet.

3. **Publish** — `POST /web_api/publish` commits all pending changes. Only
   after publish are changes visible to other sessions and available for policy
   installation. Publish is asynchronous; the response includes a `task-id`
   that can be polled via `show-tasks`.

4. **Discard** — `POST /web_api/discard` rolls back all pending changes since
   the last publish. This is idempotent and safe to call on a clean session.

5. **Logout** — `POST /web_api/logout` terminates the session. Unpublished
   changes are discarded automatically.

The `CheckPointClient` handles login automatically: the first call to
`request()` with `requireSession=true` triggers `login()` if no session ID is
present.

---

## All Tools — Parameters

### System Tools

#### `checkpoint_show_session`
No parameters.

#### `checkpoint_show_tasks`
| Parameter | Type | Required | Description |
|---|---|---|---|
| `task-id` | string | No | Filter to a specific task |

#### `checkpoint_show_gateways_and_servers`
No parameters.

#### `checkpoint_publish`
No parameters.

#### `checkpoint_discard`
No parameters.

---

### Objects Tools

#### `checkpoint_show_hosts` / `checkpoint_show_networks` / `checkpoint_show_groups`
| Parameter | Type | Required | Default |
|---|---|---|---|
| `limit` | number | No | 50 |
| `offset` | number | No | 0 |
| `filter` | string | No | — |

#### `checkpoint_show_host` / `checkpoint_show_network` / `checkpoint_show_group`
| Parameter | Type | Required |
|---|---|---|
| `name` | string | No* |
| `uid` | string | No* |

*At least one of `name` or `uid` should be supplied.

#### `checkpoint_add_host`
| Parameter | Type | Required |
|---|---|---|
| `name` | string | Yes |
| `ip-address` | string | Yes |
| `color` | string | No |
| `comments` | string | No |
| `groups` | string[] | No |

#### `checkpoint_set_host`
| Parameter | Type | Required |
|---|---|---|
| `name` or `uid` | string | Yes (one of) |
| `new-name` | string | No |
| `ip-address` | string | No |
| `color` | string | No |
| `comments` | string | No |
| `groups` | string[] | No |

#### `checkpoint_delete_host` / `checkpoint_delete_network` / `checkpoint_delete_group`
| Parameter | Type | Required |
|---|---|---|
| `name` | string | No* |
| `uid` | string | No* |

#### `checkpoint_add_network`
| Parameter | Type | Required |
|---|---|---|
| `name` | string | Yes |
| `subnet` | string | Yes |
| `mask-length` | number | No* |
| `subnet-mask` | string | No* |

*One of `mask-length` or `subnet-mask` must be supplied.

#### `checkpoint_show_services_tcp` / `checkpoint_show_services_udp`
| Parameter | Type | Default |
|---|---|---|
| `limit` | number | 50 |
| `offset` | number | 0 |

#### `checkpoint_show_service_tcp` / `checkpoint_show_service_udp`
| Parameter | Type |
|---|---|
| `name` | string |
| `uid` | string |

---

### Policy Tools

#### `checkpoint_show_access_rulebase`
| Parameter | Type | Required | Default |
|---|---|---|---|
| `name` | string | Yes | — |
| `limit` | number | No | 50 |
| `offset` | number | No | 0 |
| `filter` | string | No | — |
| `use-object-dictionary` | boolean | No | — |

#### `checkpoint_show_access_rule`
| Parameter | Type | Required |
|---|---|---|
| `layer` | string | Yes |
| `uid` | string | No |
| `name` | string | No |
| `rule-number` | number | No |

#### `checkpoint_add_access_rule`
| Parameter | Type | Required |
|---|---|---|
| `layer` | string | Yes |
| `position` | string or object | Yes |
| `name` | string | No |
| `source` | string[] | No |
| `destination` | string[] | No |
| `service` | string[] | No |
| `action` | string | No |
| `track` | string | No |
| `enabled` | boolean | No |
| `comments` | string | No |

#### `checkpoint_set_access_rule`
| Parameter | Type | Required |
|---|---|---|
| `layer` | string | Yes |
| `uid` or `name` | string | Yes (one of) |
| All other add params | — | No |

#### `checkpoint_delete_access_rule`
| Parameter | Type | Required |
|---|---|---|
| `layer` | string | Yes |
| `uid` or `name` | string | Yes (one of) |

---

### NAT Tools

#### `checkpoint_show_nat_rulebase`
| Parameter | Type | Required | Default |
|---|---|---|---|
| `package` | string | Yes | — |
| `limit` | number | No | 50 |
| `offset` | number | No | 0 |
| `filter` | string | No | — |

#### `checkpoint_show_nat_rule`
| Parameter | Type | Required |
|---|---|---|
| `package` | string | Yes |
| `uid` | string | No |
| `rule-number` | number | No |

#### `checkpoint_add_nat_rule`
| Parameter | Type | Required |
|---|---|---|
| `package` | string | Yes |
| `position` | string or object | Yes |
| `original-source` | string | No |
| `original-destination` | string | No |
| `original-service` | string | No |
| `translated-source` | string | No |
| `translated-destination` | string | No |
| `translated-service` | string | No |
| `method` | `"hide"` or `"static"` | No |
| `enabled` | boolean | No |
| `comments` | string | No |

#### `checkpoint_set_nat_rule`
| Parameter | Type | Required |
|---|---|---|
| `package` | string | Yes |
| `uid` | string | Yes |
| All other add params | — | No |

#### `checkpoint_delete_nat_rule`
| Parameter | Type | Required |
|---|---|---|
| `package` | string | Yes |
| `uid` | string | Yes |

---

## Error Handling Specification

1. **Configuration errors** — Caught at startup. Server prints to stderr and
   exits with code 1. Check Point client is never created.

2. **API errors** — The `CheckPointClient.request()` method throws a
   `CheckPointError` with:
   - `message`: The `message` field from the API JSON error body, or the HTTP
     status text if no JSON body.
   - `statusCode`: The HTTP status code.
   - `response`: The raw error body for debugging.

3. **Tool handler errors** — All `handleTool` implementations wrap the body in
   try/catch. On error, the handler returns a content array with a single text
   item: `Error: <message>`. This allows the AI model to see the error and
   decide how to proceed rather than crashing the MCP session.

4. **Unknown tool names** — Return a text response `Unknown tool: <name>`.
   This should not occur in practice since the router only dispatches to a
   handler after confirming the tool name is in the known set.

5. **Code mode execution errors** — The `executeCheckPointCode` function
   catches all errors from the `AsyncFunction` and returns
   `{ success: false, error: "..." }`. The server formats this as
   `Execution error:\n<details>` in the MCP response.

---

## Source File Map

```
src/
  client.ts                        CheckPointClient + CheckPointError
  config.ts                        loadConfig() + Config interface
  traditional/
    index.ts                       MCP server entry point (traditional)
    tools/
      system.ts                    Session/system tools
      objects.ts                   Network object tools
      policy.ts                    Access policy tools
      nat.ts                       NAT tools
  code-mode/
    index.ts                       MCP server entry point (code mode)
    executor.ts                    AsyncFunction-based code executor
    schemas/
      checkpoint-api.md            API reference for code mode users
tests/
  client.test.ts                   CheckPointClient unit tests
  tools.test.ts                    Tool handler unit tests
docs/
  api-coverage.md                  API endpoint coverage table
  examples.md                      Usage examples
```
