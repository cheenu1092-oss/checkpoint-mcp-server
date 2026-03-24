import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  type Tool,
} from "@modelcontextprotocol/sdk/types.js";

import { CheckPointClient } from "../client.js";
import { loadConfig } from "../config.js";
import { executeCheckPointCode } from "./executor.js";

// ---------------------------------------------------------------------------
// Tool definition
// ---------------------------------------------------------------------------
const executeToolDescription = `
Execute JavaScript code against the Check Point Management API.

The following variables are available in your code:
  - client: CheckPointClient instance (auto-logs in on first request)
  - enableWrite: boolean — true when CHECKPOINT_ENABLE_WRITE=true

Available client methods:
  await client.show(objectType, params?)        — show-<objectType> endpoint
  await client.showAll(objectType, params?)     — paginated; returns all objects
  await client.add(objectType, data)            — add-<objectType> endpoint
  await client.set(objectType, data)            — set-<objectType> endpoint
  await client.delete(objectType, identifier)   — delete-<objectType> endpoint
  await client.publish()                        — commit pending changes
  await client.discard()                        — discard pending changes
  await client.request(method, endpoint, body?) — raw API call

Common object types:
  host, network, group, service-tcp, service-udp,
  access-layer, access-rulebase, access-rule,
  nat-rulebase, nat-rule, gateways-and-servers

Transaction model:
  Changes (add/set/delete) are NOT visible to others until you call
  await client.publish(). Call await client.discard() to roll back.

Example — list all hosts:
  return await client.showAll('hosts');

Example — create a host:
  if (!enableWrite) return 'Write disabled';
  const result = await client.add('host', { name: 'web-01', 'ip-address': '10.0.0.1' });
  await client.publish();
  return result;
`.trim();

const tools: Tool[] = [
  {
    name: "checkpoint_execute",
    description: executeToolDescription,
    inputSchema: {
      type: "object",
      properties: {
        code: {
          type: "string",
          description:
            "JavaScript code to execute. The code runs in an async context so you may use await. Return the value you want to see in the output.",
        },
      },
      required: ["code"],
    },
  },
];

// ---------------------------------------------------------------------------
// Bootstrap
// ---------------------------------------------------------------------------
async function main(): Promise<void> {
  let config;
  try {
    config = loadConfig();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Fatal: ${message}\n`);
    process.exit(1);
  }

  const client = new CheckPointClient(config);

  const server = new Server(
    { name: "checkpoint-mcp-server-code-mode", version: "1.0.0" },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return { tools };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args = {} } = request.params;

    if (name !== "checkpoint_execute") {
      return {
        content: [{ type: "text" as const, text: `Unknown tool: ${name}` }],
      };
    }

    const code = (args as Record<string, unknown>).code;
    if (typeof code !== "string" || code.trim() === "") {
      return {
        content: [{ type: "text" as const, text: "Error: 'code' parameter is required and must be a non-empty string." }],
      };
    }

    const result = await executeCheckPointCode(code, {
      client,
      enableWrite: config.enableWrite,
    });

    if (result.success) {
      const text =
        result.result === undefined
          ? "(no return value)"
          : JSON.stringify(result.result, null, 2);
      return { content: [{ type: "text" as const, text }] };
    } else {
      return {
        content: [{ type: "text" as const, text: `Execution error:\n${result.error}` }],
      };
    }
  });

  const transport = new StdioServerTransport();

  try {
    await server.connect(transport);
    process.stderr.write("Check Point MCP server (code mode) started\n");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Failed to start server: ${message}\n`);
    process.exit(1);
  }
}

main();
