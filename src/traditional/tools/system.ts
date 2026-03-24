import { type Tool } from "@modelcontextprotocol/sdk/types.js";
import { CheckPointClient } from "../../client.js";
import { Config } from "../../config.js";

export const tools: Tool[] = [
  {
    name: "checkpoint_show_session",
    description:
      "Show current Check Point management session information including session ID, user, domain, and session timeout.",
    inputSchema: {
      type: "object",
      properties: {},
      required: [],
    },
  },
  {
    name: "checkpoint_show_tasks",
    description:
      "Show asynchronous task status for Check Point management operations. Use this to track long-running operations like install-policy. Optionally filter by task-id.",
    inputSchema: {
      type: "object",
      properties: {
        "task-id": {
          type: "string",
          description:
            "Unique identifier of a specific task to retrieve. Omit to list all recent tasks.",
        },
      },
      required: [],
    },
  },
  {
    name: "checkpoint_show_gateways_and_servers",
    description:
      "List all gateways and servers managed by this Check Point management station, including Security Gateways, Cluster Members, and other managed devices.",
    inputSchema: {
      type: "object",
      properties: {},
      required: [],
    },
  },
  {
    name: "checkpoint_publish",
    description:
      "Publish all pending changes in the current session to the Check Point database. This is required to make any added, modified, or deleted objects visible to other administrators and to commit them for policy installation. Always publish after completing a set of changes.",
    inputSchema: {
      type: "object",
      properties: {},
      required: [],
    },
  },
  {
    name: "checkpoint_discard",
    description:
      "Discard all pending unpublished changes in the current session. This rolls back any objects added, modified, or deleted since the last publish. Use this to undo a set of changes before they are committed.",
    inputSchema: {
      type: "object",
      properties: {},
      required: [],
    },
  },
];

export async function handleTool(
  name: string,
  args: Record<string, unknown>,
  client: CheckPointClient,
  _config: Config
): Promise<{ content: Array<{ type: "text"; text: string }> }> {
  try {
    switch (name) {
      case "checkpoint_show_session": {
        const result = await client.show("session");
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "checkpoint_show_tasks": {
        const params: Record<string, unknown> = {};
        if (args["task-id"]) {
          params["task-id"] = args["task-id"];
        }
        const result = await client.show("tasks", params);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "checkpoint_show_gateways_and_servers": {
        const result = await client.showAll("gateways-and-servers");
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "checkpoint_publish": {
        const result = await client.publish();
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "checkpoint_discard": {
        const result = await client.discard();
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      default:
        return {
          content: [{ type: "text", text: `Unknown tool: ${name}` }],
        };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      content: [{ type: "text", text: `Error: ${message}` }],
    };
  }
}
