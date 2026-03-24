import { describe, it, expect, beforeEach, vi } from "vitest";
import { CheckPointClient } from "../src/client.js";
import { Config } from "../src/config.js";

import { handleTool as handleSystemTool } from "../src/traditional/tools/system.js";
import { handleTool as handleObjectsTool } from "../src/traditional/tools/objects.js";
import { handleTool as handlePolicyTool } from "../src/traditional/tools/policy.js";
import { handleTool as handleNatTool } from "../src/traditional/tools/nat.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const readOnlyConfig: Config = {
  host: "https://checkpoint.test",
  username: "admin",
  password: "secret",
  verifySsl: true,
  sessionTimeout: 600,
  enableWrite: false,
};

const writeConfig: Config = {
  ...readOnlyConfig,
  enableWrite: true,
};

function makeClient(): CheckPointClient {
  const client = {
    show: vi.fn().mockResolvedValue({ name: "mock-result" }),
    showAll: vi.fn().mockResolvedValue([{ name: "item-1" }, { name: "item-2" }]),
    add: vi.fn().mockResolvedValue({ uid: "new-uid", name: "new-obj" }),
    set: vi.fn().mockResolvedValue({ uid: "existing-uid", name: "updated-obj" }),
    delete: vi.fn().mockResolvedValue({ message: "OK" }),
    publish: vi.fn().mockResolvedValue({ "task-id": "task-123" }),
    discard: vi.fn().mockResolvedValue({ message: "Discarded" }),
  } as unknown as CheckPointClient;
  return client;
}

function getText(result: { content: Array<{ type: string; text: string }> }) {
  return result.content[0]?.text ?? "";
}

// ---------------------------------------------------------------------------
// System tools
// ---------------------------------------------------------------------------
describe("system tools", () => {
  let client: CheckPointClient;

  beforeEach(() => {
    client = makeClient();
  });

  it("checkpoint_show_session calls client.show('session')", async () => {
    const result = await handleSystemTool(
      "checkpoint_show_session",
      {},
      client,
      readOnlyConfig
    );
    expect(client.show).toHaveBeenCalledWith("session");
    expect(getText(result)).toContain("mock-result");
  });

  it("checkpoint_show_tasks calls client.show('tasks') with empty params", async () => {
    await handleSystemTool("checkpoint_show_tasks", {}, client, readOnlyConfig);
    expect(client.show).toHaveBeenCalledWith("tasks", {});
  });

  it("checkpoint_show_tasks forwards optional task-id param", async () => {
    await handleSystemTool(
      "checkpoint_show_tasks",
      { "task-id": "tid-abc" },
      client,
      readOnlyConfig
    );
    expect(client.show).toHaveBeenCalledWith("tasks", { "task-id": "tid-abc" });
  });

  it("checkpoint_show_gateways_and_servers calls client.showAll", async () => {
    const result = await handleSystemTool(
      "checkpoint_show_gateways_and_servers",
      {},
      client,
      readOnlyConfig
    );
    expect(client.showAll).toHaveBeenCalledWith("gateways-and-servers");
    expect(getText(result)).toContain("item-1");
  });

  it("checkpoint_publish calls client.publish", async () => {
    const result = await handleSystemTool(
      "checkpoint_publish",
      {},
      client,
      writeConfig
    );
    expect(client.publish).toHaveBeenCalled();
    expect(getText(result)).toContain("task-123");
  });

  it("checkpoint_discard calls client.discard", async () => {
    const result = await handleSystemTool(
      "checkpoint_discard",
      {},
      client,
      writeConfig
    );
    expect(client.discard).toHaveBeenCalled();
    expect(getText(result)).toContain("Discarded");
  });

  it("returns error message on exception", async () => {
    vi.mocked(client.show).mockRejectedValueOnce(new Error("API failure"));
    const result = await handleSystemTool(
      "checkpoint_show_session",
      {},
      client,
      readOnlyConfig
    );
    expect(getText(result)).toContain("Error: API failure");
  });

  it("returns unknown tool message for unrecognised name", async () => {
    const result = await handleSystemTool(
      "checkpoint_nonsense_tool",
      {},
      client,
      readOnlyConfig
    );
    expect(getText(result)).toContain("Unknown tool");
  });
});

// ---------------------------------------------------------------------------
// Objects tools
// ---------------------------------------------------------------------------
describe("objects tools", () => {
  let client: CheckPointClient;

  beforeEach(() => {
    client = makeClient();
  });

  // --- Read tools ---
  it("checkpoint_show_hosts calls client.show with default limit/offset", async () => {
    await handleObjectsTool("checkpoint_show_hosts", {}, client, readOnlyConfig);
    expect(client.show).toHaveBeenCalledWith("hosts", {
      limit: 50,
      offset: 0,
    });
  });

  it("checkpoint_show_hosts forwards filter param", async () => {
    await handleObjectsTool(
      "checkpoint_show_hosts",
      { filter: "web", limit: 10 },
      client,
      readOnlyConfig
    );
    expect(client.show).toHaveBeenCalledWith("hosts", {
      limit: 10,
      offset: 0,
      filter: "web",
    });
  });

  it("checkpoint_show_host calls client.show('host') with name", async () => {
    await handleObjectsTool(
      "checkpoint_show_host",
      { name: "web-01" },
      client,
      readOnlyConfig
    );
    expect(client.show).toHaveBeenCalledWith("host", { name: "web-01" });
  });

  it("checkpoint_show_network calls client.show('network')", async () => {
    await handleObjectsTool(
      "checkpoint_show_network",
      { uid: "net-uid" },
      client,
      readOnlyConfig
    );
    expect(client.show).toHaveBeenCalledWith("network", { uid: "net-uid" });
  });

  it("checkpoint_show_group calls client.show('group')", async () => {
    await handleObjectsTool(
      "checkpoint_show_group",
      { name: "my-group" },
      client,
      readOnlyConfig
    );
    expect(client.show).toHaveBeenCalledWith("group", { name: "my-group" });
  });

  it("checkpoint_show_services_tcp calls client.show('services-tcp')", async () => {
    await handleObjectsTool(
      "checkpoint_show_services_tcp",
      {},
      client,
      readOnlyConfig
    );
    expect(client.show).toHaveBeenCalledWith("services-tcp", {
      limit: 50,
      offset: 0,
    });
  });

  it("checkpoint_show_service_tcp calls client.show('service-tcp')", async () => {
    await handleObjectsTool(
      "checkpoint_show_service_tcp",
      { name: "HTTP" },
      client,
      readOnlyConfig
    );
    expect(client.show).toHaveBeenCalledWith("service-tcp", { name: "HTTP" });
  });

  it("checkpoint_show_services_udp calls client.show('services-udp')", async () => {
    await handleObjectsTool(
      "checkpoint_show_services_udp",
      {},
      client,
      readOnlyConfig
    );
    expect(client.show).toHaveBeenCalledWith("services-udp", {
      limit: 50,
      offset: 0,
    });
  });

  it("checkpoint_show_service_udp calls client.show('service-udp')", async () => {
    await handleObjectsTool(
      "checkpoint_show_service_udp",
      { name: "DNS" },
      client,
      readOnlyConfig
    );
    expect(client.show).toHaveBeenCalledWith("service-udp", { name: "DNS" });
  });

  // --- Write protection ---
  it("checkpoint_add_host is rejected when enableWrite=false", async () => {
    const result = await handleObjectsTool(
      "checkpoint_add_host",
      { name: "evil", "ip-address": "1.2.3.4" },
      client,
      readOnlyConfig
    );
    expect(client.add).not.toHaveBeenCalled();
    expect(getText(result)).toContain("Write operations are disabled");
  });

  it("checkpoint_set_host is rejected when enableWrite=false", async () => {
    const result = await handleObjectsTool(
      "checkpoint_set_host",
      { name: "web-01", comments: "changed" },
      client,
      readOnlyConfig
    );
    expect(client.set).not.toHaveBeenCalled();
    expect(getText(result)).toContain("Write operations are disabled");
  });

  it("checkpoint_delete_host is rejected when enableWrite=false", async () => {
    const result = await handleObjectsTool(
      "checkpoint_delete_host",
      { name: "web-01" },
      client,
      readOnlyConfig
    );
    expect(client.delete).not.toHaveBeenCalled();
    expect(getText(result)).toContain("Write operations are disabled");
  });

  it("checkpoint_add_network is rejected when enableWrite=false", async () => {
    const result = await handleObjectsTool(
      "checkpoint_add_network",
      { name: "internal", subnet: "10.0.0.0", "mask-length": 8 },
      client,
      readOnlyConfig
    );
    expect(client.add).not.toHaveBeenCalled();
    expect(getText(result)).toContain("Write operations are disabled");
  });

  it("checkpoint_add_group is rejected when enableWrite=false", async () => {
    const result = await handleObjectsTool(
      "checkpoint_add_group",
      { name: "my-group" },
      client,
      readOnlyConfig
    );
    expect(client.add).not.toHaveBeenCalled();
    expect(getText(result)).toContain("Write operations are disabled");
  });

  // --- Write tools when enabled ---
  it("checkpoint_add_host calls client.add when enableWrite=true", async () => {
    const result = await handleObjectsTool(
      "checkpoint_add_host",
      { name: "web-05", "ip-address": "10.0.0.5" },
      client,
      writeConfig
    );
    expect(client.add).toHaveBeenCalledWith("host", {
      name: "web-05",
      "ip-address": "10.0.0.5",
    });
    expect(getText(result)).toContain("IMPORTANT");
  });

  it("checkpoint_set_host calls client.set when enableWrite=true", async () => {
    await handleObjectsTool(
      "checkpoint_set_host",
      { name: "web-05", comments: "updated" },
      client,
      writeConfig
    );
    expect(client.set).toHaveBeenCalledWith("host", {
      name: "web-05",
      comments: "updated",
    });
  });

  it("checkpoint_delete_host calls client.delete with name string when enableWrite=true", async () => {
    await handleObjectsTool(
      "checkpoint_delete_host",
      { name: "web-05" },
      client,
      writeConfig
    );
    expect(client.delete).toHaveBeenCalledWith("host", "web-05");
  });

  it("checkpoint_delete_host calls client.delete with uid object when only uid is provided", async () => {
    await handleObjectsTool(
      "checkpoint_delete_host",
      { uid: "uid-xyz" },
      client,
      writeConfig
    );
    expect(client.delete).toHaveBeenCalledWith("host", { uid: "uid-xyz" });
  });

  it("checkpoint_add_network calls client.add when enableWrite=true", async () => {
    await handleObjectsTool(
      "checkpoint_add_network",
      { name: "dmz-net", subnet: "172.16.0.0", "mask-length": 24 },
      client,
      writeConfig
    );
    expect(client.add).toHaveBeenCalledWith("network", {
      name: "dmz-net",
      subnet: "172.16.0.0",
      "mask-length": 24,
    });
  });

  it("checkpoint_add_group calls client.add with members when enableWrite=true", async () => {
    await handleObjectsTool(
      "checkpoint_add_group",
      { name: "web-servers", members: ["web-01", "web-02"] },
      client,
      writeConfig
    );
    expect(client.add).toHaveBeenCalledWith("group", {
      name: "web-servers",
      members: ["web-01", "web-02"],
    });
  });

  it("write operations include publish reminder in success response", async () => {
    const result = await handleObjectsTool(
      "checkpoint_add_host",
      { name: "web-06", "ip-address": "10.0.0.6" },
      client,
      writeConfig
    );
    expect(getText(result)).toContain("checkpoint_publish");
  });

  it("formats errors from client correctly", async () => {
    vi.mocked(client.show).mockRejectedValueOnce(new Error("Connection refused"));
    const result = await handleObjectsTool(
      "checkpoint_show_hosts",
      {},
      client,
      readOnlyConfig
    );
    expect(getText(result)).toContain("Error: Connection refused");
  });
});

// ---------------------------------------------------------------------------
// Policy tools
// ---------------------------------------------------------------------------
describe("policy tools", () => {
  let client: CheckPointClient;

  beforeEach(() => {
    client = makeClient();
  });

  it("checkpoint_show_access_layers calls client.show('access-layers')", async () => {
    await handlePolicyTool(
      "checkpoint_show_access_layers",
      {},
      client,
      readOnlyConfig
    );
    expect(client.show).toHaveBeenCalledWith("access-layers", {});
  });

  it("checkpoint_show_access_layer calls client.show('access-layer') by name", async () => {
    await handlePolicyTool(
      "checkpoint_show_access_layer",
      { name: "Network" },
      client,
      readOnlyConfig
    );
    expect(client.show).toHaveBeenCalledWith("access-layer", { name: "Network" });
  });

  it("checkpoint_show_access_rulebase sends correct params with defaults", async () => {
    await handlePolicyTool(
      "checkpoint_show_access_rulebase",
      { name: "Network" },
      client,
      readOnlyConfig
    );
    expect(client.show).toHaveBeenCalledWith("access-rulebase", {
      name: "Network",
      limit: 50,
      offset: 0,
    });
  });

  it("checkpoint_show_access_rulebase forwards use-object-dictionary", async () => {
    await handlePolicyTool(
      "checkpoint_show_access_rulebase",
      { name: "Network", "use-object-dictionary": true },
      client,
      readOnlyConfig
    );
    const call = vi.mocked(client.show).mock.calls[0];
    expect(call[1]).toMatchObject({ "use-object-dictionary": true });
  });

  it("checkpoint_show_access_rule passes layer and rule identifiers", async () => {
    await handlePolicyTool(
      "checkpoint_show_access_rule",
      { layer: "Network", uid: "rule-uid-abc" },
      client,
      readOnlyConfig
    );
    expect(client.show).toHaveBeenCalledWith("access-rule", {
      layer: "Network",
      uid: "rule-uid-abc",
    });
  });

  it("checkpoint_add_access_rule is rejected when enableWrite=false", async () => {
    const result = await handlePolicyTool(
      "checkpoint_add_access_rule",
      { layer: "Network", position: "top" },
      client,
      readOnlyConfig
    );
    expect(client.add).not.toHaveBeenCalled();
    expect(getText(result)).toContain("Write operations are disabled");
  });

  it("checkpoint_add_access_rule calls client.add when enableWrite=true", async () => {
    await handlePolicyTool(
      "checkpoint_add_access_rule",
      { layer: "Network", position: "top", action: "Accept", name: "Allow-Web" },
      client,
      writeConfig
    );
    expect(client.add).toHaveBeenCalledWith("access-rule", {
      layer: "Network",
      position: "top",
      action: "Accept",
      name: "Allow-Web",
    });
  });

  it("checkpoint_set_access_rule is rejected when enableWrite=false", async () => {
    const result = await handlePolicyTool(
      "checkpoint_set_access_rule",
      { layer: "Network", uid: "rule-uid" },
      client,
      readOnlyConfig
    );
    expect(client.set).not.toHaveBeenCalled();
    expect(getText(result)).toContain("Write operations are disabled");
  });

  it("checkpoint_delete_access_rule is rejected when enableWrite=false", async () => {
    const result = await handlePolicyTool(
      "checkpoint_delete_access_rule",
      { layer: "Network", uid: "rule-uid" },
      client,
      readOnlyConfig
    );
    expect(client.delete).not.toHaveBeenCalled();
    expect(getText(result)).toContain("Write operations are disabled");
  });

  it("checkpoint_delete_access_rule calls client.delete with correct body when enableWrite=true", async () => {
    await handlePolicyTool(
      "checkpoint_delete_access_rule",
      { layer: "Network", uid: "rule-uid-del" },
      client,
      writeConfig
    );
    expect(client.delete).toHaveBeenCalledWith("access-rule", {
      layer: "Network",
      uid: "rule-uid-del",
    });
  });

  it("write operations include publish reminder", async () => {
    const result = await handlePolicyTool(
      "checkpoint_add_access_rule",
      { layer: "Network", position: "bottom" },
      client,
      writeConfig
    );
    expect(getText(result)).toContain("checkpoint_publish");
  });
});

// ---------------------------------------------------------------------------
// NAT tools
// ---------------------------------------------------------------------------
describe("nat tools", () => {
  let client: CheckPointClient;

  beforeEach(() => {
    client = makeClient();
  });

  it("checkpoint_show_nat_rulebase calls client.show with defaults", async () => {
    await handleNatTool(
      "checkpoint_show_nat_rulebase",
      { package: "Standard" },
      client,
      readOnlyConfig
    );
    expect(client.show).toHaveBeenCalledWith("nat-rulebase", {
      package: "Standard",
      limit: 50,
      offset: 0,
    });
  });

  it("checkpoint_show_nat_rulebase forwards filter", async () => {
    await handleNatTool(
      "checkpoint_show_nat_rulebase",
      { package: "Standard", filter: "dmz" },
      client,
      readOnlyConfig
    );
    const call = vi.mocked(client.show).mock.calls[0];
    expect(call[1]).toMatchObject({ filter: "dmz" });
  });

  it("checkpoint_show_nat_rule calls client.show('nat-rule') with package and uid", async () => {
    await handleNatTool(
      "checkpoint_show_nat_rule",
      { package: "Standard", uid: "nat-uid-abc" },
      client,
      readOnlyConfig
    );
    expect(client.show).toHaveBeenCalledWith("nat-rule", {
      package: "Standard",
      uid: "nat-uid-abc",
    });
  });

  it("checkpoint_add_nat_rule is rejected when enableWrite=false", async () => {
    const result = await handleNatTool(
      "checkpoint_add_nat_rule",
      { package: "Standard", position: "top" },
      client,
      readOnlyConfig
    );
    expect(client.add).not.toHaveBeenCalled();
    expect(getText(result)).toContain("Write operations are disabled");
  });

  it("checkpoint_add_nat_rule calls client.add when enableWrite=true", async () => {
    await handleNatTool(
      "checkpoint_add_nat_rule",
      {
        package: "Standard",
        position: "bottom",
        "original-source": "internal-net",
        "translated-source": "external-ip",
        method: "hide",
      },
      client,
      writeConfig
    );
    expect(client.add).toHaveBeenCalledWith("nat-rule", {
      package: "Standard",
      position: "bottom",
      "original-source": "internal-net",
      "translated-source": "external-ip",
      method: "hide",
    });
  });

  it("checkpoint_set_nat_rule is rejected when enableWrite=false", async () => {
    const result = await handleNatTool(
      "checkpoint_set_nat_rule",
      { package: "Standard", uid: "nat-uid" },
      client,
      readOnlyConfig
    );
    expect(client.set).not.toHaveBeenCalled();
    expect(getText(result)).toContain("Write operations are disabled");
  });

  it("checkpoint_delete_nat_rule is rejected when enableWrite=false", async () => {
    const result = await handleNatTool(
      "checkpoint_delete_nat_rule",
      { package: "Standard", uid: "nat-uid" },
      client,
      readOnlyConfig
    );
    expect(client.delete).not.toHaveBeenCalled();
    expect(getText(result)).toContain("Write operations are disabled");
  });

  it("checkpoint_delete_nat_rule calls client.delete with package and uid when enableWrite=true", async () => {
    await handleNatTool(
      "checkpoint_delete_nat_rule",
      { package: "Standard", uid: "nat-uid-del" },
      client,
      writeConfig
    );
    expect(client.delete).toHaveBeenCalledWith("nat-rule", {
      package: "Standard",
      uid: "nat-uid-del",
    });
  });

  it("write operations include publish reminder", async () => {
    const result = await handleNatTool(
      "checkpoint_add_nat_rule",
      { package: "Standard", position: "top" },
      client,
      writeConfig
    );
    expect(getText(result)).toContain("checkpoint_publish");
  });

  it("formats errors from client correctly", async () => {
    vi.mocked(client.show).mockRejectedValueOnce(
      new Error("Package not found")
    );
    const result = await handleNatTool(
      "checkpoint_show_nat_rulebase",
      { package: "NonExistent" },
      client,
      readOnlyConfig
    );
    expect(getText(result)).toContain("Error: Package not found");
  });
});
