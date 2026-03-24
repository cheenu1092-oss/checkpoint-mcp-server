import { type Tool } from "@modelcontextprotocol/sdk/types.js";
import { CheckPointClient } from "../../client.js";
import { Config } from "../../config.js";

const WRITE_DISABLED_MESSAGE =
  "Write operations are disabled. Set the CHECKPOINT_ENABLE_WRITE=true environment variable to enable rule creation, modification, and deletion.";

const PUBLISH_REMINDER =
  "\n\nIMPORTANT: Changes are pending in your session. Call checkpoint_publish to commit them to the database, or checkpoint_discard to roll them back.";

export const tools: Tool[] = [
  // -------------------------------------------------------------------------
  // Access layer tools
  // -------------------------------------------------------------------------
  {
    name: "checkpoint_show_access_layers",
    description:
      "List all Check Point access policy layers. Access layers contain the ordered rule-bases that determine traffic permissions. Each Security Policy package may have multiple layers.",
    inputSchema: {
      type: "object",
      properties: {},
      required: [],
    },
  },
  {
    name: "checkpoint_show_access_layer",
    description:
      "Show a single Check Point access policy layer by name or UID, including its properties and sharing settings.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", description: "Access layer name." },
        uid: { type: "string", description: "Access layer UID." },
      },
      required: [],
    },
  },

  // -------------------------------------------------------------------------
  // Rulebase tools
  // -------------------------------------------------------------------------
  {
    name: "checkpoint_show_access_rulebase",
    description:
      "Show the access control rulebase for a specific layer. Returns the ordered list of access rules with their source, destination, service, action, and track settings. Supports pagination for large rulebases.",
    inputSchema: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description: "Name or UID of the access layer whose rulebase to retrieve.",
        },
        limit: {
          type: "number",
          description: "Maximum number of rules to return (default: 50).",
        },
        offset: {
          type: "number",
          description: "Number of rules to skip for pagination (default: 0).",
        },
        filter: {
          type: "string",
          description: "Text filter to search within rule names and comments.",
        },
        "use-object-dictionary": {
          type: "boolean",
          description:
            "When true, include a full object dictionary in the response so that UIDs in rules can be resolved to full objects without additional API calls.",
        },
      },
      required: ["name"],
    },
  },
  {
    name: "checkpoint_show_access_rule",
    description:
      "Show a single access control rule from a specific layer, identified by rule UID, name, or position number.",
    inputSchema: {
      type: "object",
      properties: {
        layer: {
          type: "string",
          description: "Name or UID of the access layer containing the rule.",
        },
        uid: { type: "string", description: "Rule UID." },
        name: { type: "string", description: "Rule name." },
        "rule-number": {
          type: "number",
          description: "Rule position number (1-based).",
        },
      },
      required: ["layer"],
    },
  },

  // -------------------------------------------------------------------------
  // Write tools
  // -------------------------------------------------------------------------
  {
    name: "checkpoint_add_access_rule",
    description:
      "Add a new access control rule to a Check Point policy layer. The position parameter determines rule placement. Call checkpoint_publish after to commit.",
    inputSchema: {
      type: "object",
      properties: {
        layer: {
          type: "string",
          description: "Name or UID of the access layer to add the rule to.",
        },
        position: {
          description:
            "Rule position: use 'top' or 'bottom', a number (1-based index), or an object like { 'above': '<uid>' } or { 'below': '<uid>' }.",
        },
        name: { type: "string", description: "Optional rule name." },
        source: {
          type: "array",
          items: { type: "string" },
          description: "Source objects (names or UIDs). Default: Any.",
        },
        destination: {
          type: "array",
          items: { type: "string" },
          description: "Destination objects (names or UIDs). Default: Any.",
        },
        service: {
          type: "array",
          items: { type: "string" },
          description: "Service objects (names or UIDs). Default: Any.",
        },
        action: {
          type: "string",
          enum: ["Accept", "Drop", "Reject", "Ask", "Inform"],
          description: "Rule action (default: Drop).",
        },
        track: {
          type: "string",
          description: "Tracking option (e.g. 'Log', 'None', 'Alert').",
        },
        enabled: {
          type: "boolean",
          description: "Whether the rule is enabled (default: true).",
        },
        comments: {
          type: "string",
          description: "Free-text comment on the rule.",
        },
      },
      required: ["layer", "position"],
    },
  },
  {
    name: "checkpoint_set_access_rule",
    description:
      "Modify an existing access control rule identified by UID or name within a specific layer. Only supplied fields are updated. Call checkpoint_publish after to commit.",
    inputSchema: {
      type: "object",
      properties: {
        layer: {
          type: "string",
          description: "Name or UID of the access layer containing the rule.",
        },
        uid: { type: "string", description: "Rule UID to update." },
        name: { type: "string", description: "Rule name to update." },
        "new-name": { type: "string", description: "Rename the rule." },
        source: {
          type: "array",
          items: { type: "string" },
          description: "New source objects.",
        },
        destination: {
          type: "array",
          items: { type: "string" },
          description: "New destination objects.",
        },
        service: {
          type: "array",
          items: { type: "string" },
          description: "New service objects.",
        },
        action: { type: "string", description: "New rule action." },
        track: { type: "string", description: "New tracking option." },
        enabled: { type: "boolean", description: "Enable or disable the rule." },
        comments: { type: "string", description: "New rule comment." },
      },
      required: ["layer"],
    },
  },
  {
    name: "checkpoint_delete_access_rule",
    description:
      "Delete an access control rule from a policy layer, identified by UID or name. Call checkpoint_publish after to commit.",
    inputSchema: {
      type: "object",
      properties: {
        layer: {
          type: "string",
          description: "Name or UID of the access layer containing the rule.",
        },
        uid: { type: "string", description: "Rule UID to delete." },
        name: { type: "string", description: "Rule name to delete." },
      },
      required: ["layer"],
    },
  },
];

export async function handleTool(
  name: string,
  args: Record<string, unknown>,
  client: CheckPointClient,
  config: Config
): Promise<{ content: Array<{ type: "text"; text: string }> }> {
  const isWriteOp = [
    "checkpoint_add_access_rule",
    "checkpoint_set_access_rule",
    "checkpoint_delete_access_rule",
  ].includes(name);

  if (isWriteOp && !config.enableWrite) {
    return { content: [{ type: "text", text: WRITE_DISABLED_MESSAGE }] };
  }

  try {
    switch (name) {
      case "checkpoint_show_access_layers": {
        const result = await client.show("access-layers", {});
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }

      case "checkpoint_show_access_layer": {
        const params = buildIdentifierParams(args);
        const result = await client.show("access-layer", params);
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }

      case "checkpoint_show_access_rulebase": {
        const params: Record<string, unknown> = {
          name: args.name,
          limit: args.limit ?? 50,
          offset: args.offset ?? 0,
        };
        if (args.filter !== undefined) params.filter = args.filter;
        if (args["use-object-dictionary"] !== undefined) {
          params["use-object-dictionary"] = args["use-object-dictionary"];
        }
        const result = await client.show("access-rulebase", params);
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }

      case "checkpoint_show_access_rule": {
        const params: Record<string, unknown> = { layer: args.layer };
        if (args.uid !== undefined) params.uid = args.uid;
        if (args.name !== undefined) params.name = args.name;
        if (args["rule-number"] !== undefined) params["rule-number"] = args["rule-number"];
        const result = await client.show("access-rule", params);
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }

      case "checkpoint_add_access_rule": {
        const result = await client.add("access-rule", filterDefined(args));
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2) + PUBLISH_REMINDER,
            },
          ],
        };
      }

      case "checkpoint_set_access_rule": {
        const result = await client.set("access-rule", filterDefined(args));
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2) + PUBLISH_REMINDER,
            },
          ],
        };
      }

      case "checkpoint_delete_access_rule": {
        const body: Record<string, unknown> = { layer: args.layer };
        if (args.uid !== undefined) body.uid = args.uid;
        if (args.name !== undefined) body.name = args.name;
        const result = await client.delete("access-rule", body);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2) + PUBLISH_REMINDER,
            },
          ],
        };
      }

      default:
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }] };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { content: [{ type: "text", text: `Error: ${message}` }] };
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildIdentifierParams(
  args: Record<string, unknown>
): Record<string, unknown> {
  const params: Record<string, unknown> = {};
  if (args.name) params.name = args.name;
  if (args.uid) params.uid = args.uid;
  return params;
}

function filterDefined(
  args: Record<string, unknown>
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(args).filter(([, v]) => v !== undefined)
  );
}
