import { type Tool } from "@modelcontextprotocol/sdk/types.js";
import { CheckPointClient } from "../../client.js";
import { Config } from "../../config.js";

// ---------------------------------------------------------------------------
// Shared parameter definitions reused across list tools
// ---------------------------------------------------------------------------
const listParams = {
  limit: {
    type: "number" as const,
    description: "Maximum number of objects to return (default: 50).",
  },
  offset: {
    type: "number" as const,
    description: "Number of objects to skip for pagination (default: 0).",
  },
  filter: {
    type: "string" as const,
    description: "Filter string to search within object names or comments.",
  },
};

const identifierParams = {
  name: {
    type: "string" as const,
    description: "Object name.",
  },
  uid: {
    type: "string" as const,
    description: "Object unique identifier (UID).",
  },
};

const WRITE_DISABLED_MESSAGE =
  "Write operations are disabled. Set the CHECKPOINT_ENABLE_WRITE=true environment variable to enable object creation, modification, and deletion.";

const PUBLISH_REMINDER =
  "\n\nIMPORTANT: Changes are pending in your session. Call checkpoint_publish to commit them to the database, or checkpoint_discard to roll them back.";

export const tools: Tool[] = [
  // -------------------------------------------------------------------------
  // Host tools
  // -------------------------------------------------------------------------
  {
    name: "checkpoint_show_hosts",
    description:
      "List Check Point host objects (individual IP addresses managed as named objects). Supports pagination and text filtering.",
    inputSchema: {
      type: "object",
      properties: {
        limit: listParams.limit,
        offset: listParams.offset,
        filter: listParams.filter,
      },
      required: [],
    },
  },
  {
    name: "checkpoint_show_host",
    description:
      "Show a single Check Point host object by name or UID, including IP address, color, comments, and group membership.",
    inputSchema: {
      type: "object",
      properties: identifierParams,
      required: [],
    },
  },
  {
    name: "checkpoint_add_host",
    description:
      "Create a new Check Point host object representing a single IP address. Call checkpoint_publish after to commit the change.",
    inputSchema: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description: "Unique name for the host object.",
        },
        "ip-address": {
          type: "string",
          description: "IPv4 or IPv6 address for the host.",
        },
        color: {
          type: "string",
          description: "Color for the object in SmartConsole (e.g. 'red', 'blue').",
        },
        comments: {
          type: "string",
          description: "Free-text description of the host.",
        },
        groups: {
          type: "array",
          items: { type: "string" },
          description: "Names or UIDs of groups this host should belong to.",
        },
      },
      required: ["name", "ip-address"],
    },
  },
  {
    name: "checkpoint_set_host",
    description:
      "Update an existing Check Point host object. Identify by name or uid. Only supplied fields are changed. Call checkpoint_publish after to commit.",
    inputSchema: {
      type: "object",
      properties: {
        name: identifierParams.name,
        uid: identifierParams.uid,
        "new-name": {
          type: "string",
          description: "Rename the host to this value.",
        },
        "ip-address": {
          type: "string",
          description: "New IP address for the host.",
        },
        color: {
          type: "string",
          description: "New color for the object.",
        },
        comments: {
          type: "string",
          description: "New free-text description.",
        },
        groups: {
          type: "array",
          items: { type: "string" },
          description: "Replace the host's group memberships with this list.",
        },
      },
      required: [],
    },
  },
  {
    name: "checkpoint_delete_host",
    description:
      "Delete a Check Point host object by name or UID. Call checkpoint_publish after to commit.",
    inputSchema: {
      type: "object",
      properties: identifierParams,
      required: [],
    },
  },

  // -------------------------------------------------------------------------
  // Network tools
  // -------------------------------------------------------------------------
  {
    name: "checkpoint_show_networks",
    description:
      "List Check Point network objects (IP subnets managed as named objects). Supports pagination and text filtering.",
    inputSchema: {
      type: "object",
      properties: {
        limit: listParams.limit,
        offset: listParams.offset,
        filter: listParams.filter,
      },
      required: [],
    },
  },
  {
    name: "checkpoint_show_network",
    description:
      "Show a single Check Point network object by name or UID, including subnet, mask, and group membership.",
    inputSchema: {
      type: "object",
      properties: identifierParams,
      required: [],
    },
  },
  {
    name: "checkpoint_add_network",
    description:
      "Create a new Check Point network object representing an IP subnet. Specify the subnet address with either mask-length (CIDR prefix) or subnet-mask (dotted decimal). Call checkpoint_publish after to commit.",
    inputSchema: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description: "Unique name for the network object.",
        },
        subnet: {
          type: "string",
          description: "Network address (e.g. '192.168.1.0').",
        },
        "mask-length": {
          type: "number",
          description: "CIDR prefix length (e.g. 24 for /24).",
        },
        "subnet-mask": {
          type: "string",
          description: "Dotted-decimal subnet mask (e.g. '255.255.255.0').",
        },
        color: {
          type: "string",
          description: "Color for the object in SmartConsole.",
        },
        comments: {
          type: "string",
          description: "Free-text description of the network.",
        },
      },
      required: ["name", "subnet"],
    },
  },
  {
    name: "checkpoint_set_network",
    description:
      "Update an existing Check Point network object. Identify by name or uid. Call checkpoint_publish after to commit.",
    inputSchema: {
      type: "object",
      properties: {
        name: identifierParams.name,
        uid: identifierParams.uid,
        "new-name": { type: "string", description: "Rename the network." },
        subnet: { type: "string", description: "New network address." },
        "mask-length": { type: "number", description: "New CIDR prefix length." },
        "subnet-mask": { type: "string", description: "New dotted-decimal mask." },
        color: { type: "string", description: "New color." },
        comments: { type: "string", description: "New description." },
      },
      required: [],
    },
  },
  {
    name: "checkpoint_delete_network",
    description:
      "Delete a Check Point network object by name or UID. Call checkpoint_publish after to commit.",
    inputSchema: {
      type: "object",
      properties: identifierParams,
      required: [],
    },
  },

  // -------------------------------------------------------------------------
  // Group tools
  // -------------------------------------------------------------------------
  {
    name: "checkpoint_show_groups",
    description:
      "List Check Point network group objects. Groups can contain hosts, networks, or other groups. Supports pagination and filtering.",
    inputSchema: {
      type: "object",
      properties: {
        limit: listParams.limit,
        offset: listParams.offset,
        filter: listParams.filter,
      },
      required: [],
    },
  },
  {
    name: "checkpoint_show_group",
    description:
      "Show a single Check Point network group by name or UID, including its full member list.",
    inputSchema: {
      type: "object",
      properties: identifierParams,
      required: [],
    },
  },
  {
    name: "checkpoint_add_group",
    description:
      "Create a new Check Point network group. Groups are used in policy rules to represent collections of hosts, networks, or other groups. Call checkpoint_publish after to commit.",
    inputSchema: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description: "Unique name for the group.",
        },
        members: {
          type: "array",
          items: { type: "string" },
          description: "Names or UIDs of objects to add as initial members.",
        },
        color: {
          type: "string",
          description: "Color for the object in SmartConsole.",
        },
        comments: {
          type: "string",
          description: "Free-text description of the group.",
        },
      },
      required: ["name"],
    },
  },
  {
    name: "checkpoint_set_group",
    description:
      "Update an existing Check Point network group. Identify by name or uid. Call checkpoint_publish after to commit.",
    inputSchema: {
      type: "object",
      properties: {
        name: identifierParams.name,
        uid: identifierParams.uid,
        "new-name": { type: "string", description: "Rename the group." },
        members: {
          type: "array",
          items: { type: "string" },
          description: "Replace the group's member list with this array.",
        },
        color: { type: "string", description: "New color." },
        comments: { type: "string", description: "New description." },
      },
      required: [],
    },
  },
  {
    name: "checkpoint_delete_group",
    description:
      "Delete a Check Point network group by name or UID. Call checkpoint_publish after to commit.",
    inputSchema: {
      type: "object",
      properties: identifierParams,
      required: [],
    },
  },

  // -------------------------------------------------------------------------
  // Service tools — TCP
  // -------------------------------------------------------------------------
  {
    name: "checkpoint_show_services_tcp",
    description:
      "List Check Point TCP service objects used in policy rules. Supports pagination.",
    inputSchema: {
      type: "object",
      properties: {
        limit: listParams.limit,
        offset: listParams.offset,
      },
      required: [],
    },
  },
  {
    name: "checkpoint_show_service_tcp",
    description:
      "Show a single Check Point TCP service object by name or UID.",
    inputSchema: {
      type: "object",
      properties: identifierParams,
      required: [],
    },
  },

  // -------------------------------------------------------------------------
  // Service tools — UDP
  // -------------------------------------------------------------------------
  {
    name: "checkpoint_show_services_udp",
    description:
      "List Check Point UDP service objects used in policy rules. Supports pagination.",
    inputSchema: {
      type: "object",
      properties: {
        limit: listParams.limit,
        offset: listParams.offset,
      },
      required: [],
    },
  },
  {
    name: "checkpoint_show_service_udp",
    description:
      "Show a single Check Point UDP service object by name or UID.",
    inputSchema: {
      type: "object",
      properties: identifierParams,
      required: [],
    },
  },
];

export async function handleTool(
  name: string,
  args: Record<string, unknown>,
  client: CheckPointClient,
  config: Config
): Promise<{ content: Array<{ type: "text"; text: string }> }> {
  // Write operations gate
  const isWriteOp = [
    "checkpoint_add_host",
    "checkpoint_set_host",
    "checkpoint_delete_host",
    "checkpoint_add_network",
    "checkpoint_set_network",
    "checkpoint_delete_network",
    "checkpoint_add_group",
    "checkpoint_set_group",
    "checkpoint_delete_group",
  ].includes(name);

  if (isWriteOp && !config.enableWrite) {
    return { content: [{ type: "text", text: WRITE_DISABLED_MESSAGE }] };
  }

  try {
    switch (name) {
      // -----------------------------------------------------------------------
      // Hosts
      // -----------------------------------------------------------------------
      case "checkpoint_show_hosts": {
        const params: Record<string, unknown> = {
          limit: args.limit ?? 50,
          offset: args.offset ?? 0,
        };
        if (args.filter) params.filter = args.filter;
        const result = await client.show("hosts", params);
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }

      case "checkpoint_show_host": {
        const params = buildIdentifierParams(args);
        const result = await client.show("host", params);
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }

      case "checkpoint_add_host": {
        const result = await client.add("host", filterDefined(args));
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2) + PUBLISH_REMINDER,
            },
          ],
        };
      }

      case "checkpoint_set_host": {
        const result = await client.set("host", filterDefined(args));
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2) + PUBLISH_REMINDER,
            },
          ],
        };
      }

      case "checkpoint_delete_host": {
        const identifier = buildIdentifier(args);
        const result = await client.delete("host", identifier);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2) + PUBLISH_REMINDER,
            },
          ],
        };
      }

      // -----------------------------------------------------------------------
      // Networks
      // -----------------------------------------------------------------------
      case "checkpoint_show_networks": {
        const params: Record<string, unknown> = {
          limit: args.limit ?? 50,
          offset: args.offset ?? 0,
        };
        if (args.filter) params.filter = args.filter;
        const result = await client.show("networks", params);
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }

      case "checkpoint_show_network": {
        const params = buildIdentifierParams(args);
        const result = await client.show("network", params);
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }

      case "checkpoint_add_network": {
        const result = await client.add("network", filterDefined(args));
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2) + PUBLISH_REMINDER,
            },
          ],
        };
      }

      case "checkpoint_set_network": {
        const result = await client.set("network", filterDefined(args));
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2) + PUBLISH_REMINDER,
            },
          ],
        };
      }

      case "checkpoint_delete_network": {
        const identifier = buildIdentifier(args);
        const result = await client.delete("network", identifier);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2) + PUBLISH_REMINDER,
            },
          ],
        };
      }

      // -----------------------------------------------------------------------
      // Groups
      // -----------------------------------------------------------------------
      case "checkpoint_show_groups": {
        const params: Record<string, unknown> = {
          limit: args.limit ?? 50,
          offset: args.offset ?? 0,
        };
        if (args.filter) params.filter = args.filter;
        const result = await client.show("groups", params);
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }

      case "checkpoint_show_group": {
        const params = buildIdentifierParams(args);
        const result = await client.show("group", params);
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }

      case "checkpoint_add_group": {
        const result = await client.add("group", filterDefined(args));
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2) + PUBLISH_REMINDER,
            },
          ],
        };
      }

      case "checkpoint_set_group": {
        const result = await client.set("group", filterDefined(args));
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2) + PUBLISH_REMINDER,
            },
          ],
        };
      }

      case "checkpoint_delete_group": {
        const identifier = buildIdentifier(args);
        const result = await client.delete("group", identifier);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2) + PUBLISH_REMINDER,
            },
          ],
        };
      }

      // -----------------------------------------------------------------------
      // TCP services
      // -----------------------------------------------------------------------
      case "checkpoint_show_services_tcp": {
        const params: Record<string, unknown> = {
          limit: args.limit ?? 50,
          offset: args.offset ?? 0,
        };
        const result = await client.show("services-tcp", params);
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }

      case "checkpoint_show_service_tcp": {
        const params = buildIdentifierParams(args);
        const result = await client.show("service-tcp", params);
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }

      // -----------------------------------------------------------------------
      // UDP services
      // -----------------------------------------------------------------------
      case "checkpoint_show_services_udp": {
        const params: Record<string, unknown> = {
          limit: args.limit ?? 50,
          offset: args.offset ?? 0,
        };
        const result = await client.show("services-udp", params);
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }

      case "checkpoint_show_service_udp": {
        const params = buildIdentifierParams(args);
        const result = await client.show("service-udp", params);
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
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

/**
 * Build a params object containing only name and/or uid from args.
 */
function buildIdentifierParams(
  args: Record<string, unknown>
): Record<string, unknown> {
  const params: Record<string, unknown> = {};
  if (args.name) params.name = args.name;
  if (args.uid) params.uid = args.uid;
  return params;
}

/**
 * Return either a name string or a uid-keyed object for use with client.delete().
 */
function buildIdentifier(
  args: Record<string, unknown>
): string | Record<string, unknown> {
  if (typeof args.name === "string") return args.name;
  if (typeof args.uid === "string") return { uid: args.uid };
  return {};
}

/**
 * Strip undefined values so we don't send null keys to the API.
 */
function filterDefined(
  args: Record<string, unknown>
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(args).filter(([, v]) => v !== undefined)
  );
}
