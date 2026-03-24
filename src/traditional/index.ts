import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  type Tool,
} from "@modelcontextprotocol/sdk/types.js";

import { CheckPointClient } from "../client.js";
import { loadConfig } from "../config.js";

import { tools as systemTools, handleTool as handleSystemTool } from "./tools/system.js";
import { tools as objectsTools, handleTool as handleObjectsTool } from "./tools/objects.js";
import { tools as policyTools, handleTool as handlePolicyTool } from "./tools/policy.js";
import { tools as natTools, handleTool as handleNatTool } from "./tools/nat.js";

// ---------------------------------------------------------------------------
// All tools aggregated
// ---------------------------------------------------------------------------
const allTools: Tool[] = [
  ...systemTools,
  ...objectsTools,
  ...policyTools,
  ...natTools,
];

// Mapping from tool name prefix/category to the appropriate handler.
// We use a lookup table so dispatching is O(1) and easy to extend.
const systemToolNames = new Set(systemTools.map((t) => t.name));
const objectsToolNames = new Set(objectsTools.map((t) => t.name));
const policyToolNames = new Set(policyTools.map((t) => t.name));
const natToolNames = new Set(natTools.map((t) => t.name));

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
    { name: "checkpoint-mcp-server", version: "1.0.0" },
    { capabilities: { tools: {} } }
  );

  // -------------------------------------------------------------------------
  // List tools
  // -------------------------------------------------------------------------
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return { tools: allTools };
  });

  // -------------------------------------------------------------------------
  // Call tool
  // -------------------------------------------------------------------------
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args = {} } = request.params;
    const typedArgs = args as Record<string, unknown>;

    if (systemToolNames.has(name)) {
      return handleSystemTool(name, typedArgs, client, config);
    }

    if (objectsToolNames.has(name)) {
      return handleObjectsTool(name, typedArgs, client, config);
    }

    if (policyToolNames.has(name)) {
      return handlePolicyTool(name, typedArgs, client, config);
    }

    if (natToolNames.has(name)) {
      return handleNatTool(name, typedArgs, client, config);
    }

    return {
      content: [{ type: "text" as const, text: `Unknown tool: ${name}` }],
    };
  });

  // -------------------------------------------------------------------------
  // Transport
  // -------------------------------------------------------------------------
  const transport = new StdioServerTransport();

  try {
    await server.connect(transport);
    process.stderr.write("Check Point MCP server (traditional mode) started\n");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Failed to start server: ${message}\n`);
    process.exit(1);
  }
}

main();
