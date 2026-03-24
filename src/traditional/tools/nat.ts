import { type Tool } from "@modelcontextprotocol/sdk/types.js";
import { CheckPointClient } from "../../client.js";
import { Config } from "../../config.js";

const WRITE_DISABLED_MESSAGE =
  "Write operations are disabled. Set the CHECKPOINT_ENABLE_WRITE=true environment variable to enable NAT rule creation, modification, and deletion.";

const PUBLISH_REMINDER =
  "\n\nIMPORTANT: Changes are pending in your session. Call checkpoint_publish to commit them to the database, or checkpoint_discard to roll them back.";

export const tools: Tool[] = [
  // -------------------------------------------------------------------------
  // Read tools
  // -------------------------------------------------------------------------
  {
    name: "checkpoint_show_nat_rulebase",
    description:
      "Show the NAT (Network Address Translation) rulebase for a Check Point policy package. Returns all NAT rules including original and translated source/destination/service fields. Supports pagination.",
    inputSchema: {
      type: "object",
      properties: {
        package: {
          type: "string",
          description:
            "Name or UID of the policy package whose NAT rulebase to retrieve.",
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
          description: "Text filter to search within rule comments.",
        },
      },
      required: ["package"],
    },
  },
  {
    name: "checkpoint_show_nat_rule",
    description:
      "Show a single NAT rule from a specific policy package, identified by UID or rule number.",
    inputSchema: {
      type: "object",
      properties: {
        package: {
          type: "string",
          description: "Name or UID of the policy package containing the rule.",
        },
        uid: { type: "string", description: "NAT rule UID." },
        "rule-number": {
          type: "number",
          description: "NAT rule position number (1-based).",
        },
      },
      required: ["package"],
    },
  },

  // -------------------------------------------------------------------------
  // Write tools
  // -------------------------------------------------------------------------
  {
    name: "checkpoint_add_nat_rule",
    description:
      "Add a new NAT rule to a Check Point policy package. Specify translation method (hide, static) and the original/translated source/destination/service objects. Call checkpoint_publish after to commit.",
    inputSchema: {
      type: "object",
      properties: {
        package: {
          type: "string",
          description: "Name or UID of the policy package to add the rule to.",
        },
        position: {
          description:
            "Rule position: 'top', 'bottom', a number, or an object like { 'above': '<uid>' }.",
        },
        "original-source": {
          type: "string",
          description:
            "Original source object name or UID (what traffic to match). Default: Any.",
        },
        "original-destination": {
          type: "string",
          description:
            "Original destination object name or UID. Default: Any.",
        },
        "original-service": {
          type: "string",
          description: "Original service object name or UID. Default: Any.",
        },
        "translated-source": {
          type: "string",
          description:
            "Translated source object name or UID. Use 'Original' to keep unchanged.",
        },
        "translated-destination": {
          type: "string",
          description:
            "Translated destination object name or UID. Use 'Original' to keep unchanged.",
        },
        "translated-service": {
          type: "string",
          description:
            "Translated service object name or UID. Use 'Original' to keep unchanged.",
        },
        method: {
          type: "string",
          enum: ["hide", "static"],
          description:
            "NAT translation method. 'hide' for many-to-one (PAT), 'static' for one-to-one.",
        },
        enabled: {
          type: "boolean",
          description: "Whether the rule is enabled (default: true).",
        },
        comments: {
          type: "string",
          description: "Free-text comment on the NAT rule.",
        },
      },
      required: ["package", "position"],
    },
  },
  {
    name: "checkpoint_set_nat_rule",
    description:
      "Modify an existing NAT rule in a policy package, identified by UID. Only supplied fields are updated. Call checkpoint_publish after to commit.",
    inputSchema: {
      type: "object",
      properties: {
        package: {
          type: "string",
          description: "Name or UID of the policy package containing the rule.",
        },
        uid: { type: "string", description: "NAT rule UID to update." },
        "original-source": {
          type: "string",
          description: "New original source object.",
        },
        "original-destination": {
          type: "string",
          description: "New original destination object.",
        },
        "original-service": {
          type: "string",
          description: "New original service object.",
        },
        "translated-source": {
          type: "string",
          description: "New translated source object.",
        },
        "translated-destination": {
          type: "string",
          description: "New translated destination object.",
        },
        "translated-service": {
          type: "string",
          description: "New translated service object.",
        },
        method: {
          type: "string",
          enum: ["hide", "static"],
          description: "New NAT translation method.",
        },
        enabled: { type: "boolean", description: "Enable or disable the rule." },
        comments: { type: "string", description: "New rule comment." },
      },
      required: ["package", "uid"],
    },
  },
  {
    name: "checkpoint_delete_nat_rule",
    description:
      "Delete a NAT rule from a policy package by UID. Call checkpoint_publish after to commit.",
    inputSchema: {
      type: "object",
      properties: {
        package: {
          type: "string",
          description: "Name or UID of the policy package containing the rule.",
        },
        uid: { type: "string", description: "UID of the NAT rule to delete." },
      },
      required: ["package", "uid"],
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
    "checkpoint_add_nat_rule",
    "checkpoint_set_nat_rule",
    "checkpoint_delete_nat_rule",
  ].includes(name);

  if (isWriteOp && !config.enableWrite) {
    return { content: [{ type: "text", text: WRITE_DISABLED_MESSAGE }] };
  }

  try {
    switch (name) {
      case "checkpoint_show_nat_rulebase": {
        const params: Record<string, unknown> = {
          package: args.package,
          limit: args.limit ?? 50,
          offset: args.offset ?? 0,
        };
        if (args.filter !== undefined) params.filter = args.filter;
        const result = await client.show("nat-rulebase", params);
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }

      case "checkpoint_show_nat_rule": {
        const params: Record<string, unknown> = { package: args.package };
        if (args.uid !== undefined) params.uid = args.uid;
        if (args["rule-number"] !== undefined) params["rule-number"] = args["rule-number"];
        const result = await client.show("nat-rule", params);
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }

      case "checkpoint_add_nat_rule": {
        const result = await client.add("nat-rule", filterDefined(args));
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2) + PUBLISH_REMINDER,
            },
          ],
        };
      }

      case "checkpoint_set_nat_rule": {
        const result = await client.set("nat-rule", filterDefined(args));
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2) + PUBLISH_REMINDER,
            },
          ],
        };
      }

      case "checkpoint_delete_nat_rule": {
        const body: Record<string, unknown> = {
          package: args.package,
          uid: args.uid,
        };
        const result = await client.delete("nat-rule", body);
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

function filterDefined(
  args: Record<string, unknown>
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(args).filter(([, v]) => v !== undefined)
  );
}
