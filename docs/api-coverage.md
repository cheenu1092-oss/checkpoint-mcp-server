# Check Point Management API — Coverage Table

This document tracks which Check Point Management API endpoints are covered by
`checkpoint-mcp-server`, which are planned, and which are out of scope.

Legend:
- **Covered** — endpoint is accessible via one or more MCP tools
- **Planned** — endpoint is useful and targeted for a future release
- **Out of scope** — endpoint is rarely needed in AI-driven workflows or requires interactive UI context

---

## Session Management

| Endpoint | Status | MCP Tool(s) |
|---|---|---|
| `login` | Covered (internal) | Auto-called by client |
| `logout` | Covered (internal) | Auto-called by client |
| `show-session` | Covered | `checkpoint_show_session` |
| `publish` | Covered | `checkpoint_publish` |
| `discard` | Covered | `checkpoint_discard` |
| `show-tasks` | Covered | `checkpoint_show_tasks` |
| `keepalive` | Out of scope | — |
| `switch-domain` | Planned | — |

---

## Hosts

| Endpoint | Status | MCP Tool(s) |
|---|---|---|
| `show-hosts` | Covered | `checkpoint_show_hosts` |
| `show-host` | Covered | `checkpoint_show_host` |
| `add-host` | Covered | `checkpoint_add_host` |
| `set-host` | Covered | `checkpoint_set_host` |
| `delete-host` | Covered | `checkpoint_delete_host` |

---

## Networks

| Endpoint | Status | MCP Tool(s) |
|---|---|---|
| `show-networks` | Covered | `checkpoint_show_networks` |
| `show-network` | Covered | `checkpoint_show_network` |
| `add-network` | Covered | `checkpoint_add_network` |
| `set-network` | Covered | `checkpoint_set_network` |
| `delete-network` | Covered | `checkpoint_delete_network` |

---

## Groups

| Endpoint | Status | MCP Tool(s) |
|---|---|---|
| `show-groups` | Covered | `checkpoint_show_groups` |
| `show-group` | Covered | `checkpoint_show_group` |
| `add-group` | Covered | `checkpoint_add_group` |
| `set-group` | Covered | `checkpoint_set_group` |
| `delete-group` | Covered | `checkpoint_delete_group` |
| `show-groups-with-exclusion` | Planned | — |

---

## Services

| Endpoint | Status | MCP Tool(s) |
|---|---|---|
| `show-services-tcp` | Covered | `checkpoint_show_services_tcp` |
| `show-service-tcp` | Covered | `checkpoint_show_service_tcp` |
| `show-services-udp` | Covered | `checkpoint_show_services_udp` |
| `show-service-udp` | Covered | `checkpoint_show_service_udp` |
| `add-service-tcp` | Planned | — |
| `set-service-tcp` | Planned | — |
| `delete-service-tcp` | Planned | — |
| `add-service-udp` | Planned | — |
| `set-service-udp` | Planned | — |
| `delete-service-udp` | Planned | — |
| `show-services-icmp` | Planned | — |
| `show-service-group` | Planned | — |
| `add-service-group` | Planned | — |
| `set-service-group` | Planned | — |
| `delete-service-group` | Planned | — |

---

## Address Ranges

| Endpoint | Status | MCP Tool(s) |
|---|---|---|
| `show-address-ranges` | Planned | — |
| `show-address-range` | Planned | — |
| `add-address-range` | Planned | — |
| `set-address-range` | Planned | — |
| `delete-address-range` | Planned | — |

---

## Wildcards

| Endpoint | Status | MCP Tool(s) |
|---|---|---|
| `show-wildcards` | Out of scope | — |
| `add-wildcard` | Out of scope | — |

---

## Access Policy

| Endpoint | Status | MCP Tool(s) |
|---|---|---|
| `show-access-layers` | Covered | `checkpoint_show_access_layers` |
| `show-access-layer` | Covered | `checkpoint_show_access_layer` |
| `add-access-layer` | Planned | — |
| `set-access-layer` | Planned | — |
| `delete-access-layer` | Planned | — |
| `show-access-rulebase` | Covered | `checkpoint_show_access_rulebase` |
| `show-access-rule` | Covered | `checkpoint_show_access_rule` |
| `add-access-rule` | Covered | `checkpoint_add_access_rule` |
| `set-access-rule` | Covered | `checkpoint_set_access_rule` |
| `delete-access-rule` | Covered | `checkpoint_delete_access_rule` |
| `set-access-rule-section` | Planned | — |
| `add-access-section` | Planned | — |
| `delete-access-section` | Planned | — |

---

## Threat Prevention

| Endpoint | Status | MCP Tool(s) |
|---|---|---|
| `show-threat-layers` | Planned | — |
| `show-threat-layer` | Planned | — |
| `show-threat-rulebase` | Planned | — |
| `add-threat-rule` | Planned | — |
| `set-threat-rule` | Planned | — |
| `delete-threat-rule` | Planned | — |
| `show-threat-profiles` | Planned | — |

---

## NAT

| Endpoint | Status | MCP Tool(s) |
|---|---|---|
| `show-nat-rulebase` | Covered | `checkpoint_show_nat_rulebase` |
| `show-nat-rule` | Covered | `checkpoint_show_nat_rule` |
| `add-nat-rule` | Covered | `checkpoint_add_nat_rule` |
| `set-nat-rule` | Covered | `checkpoint_set_nat_rule` |
| `delete-nat-rule` | Covered | `checkpoint_delete_nat_rule` |
| `add-nat-section` | Planned | — |
| `delete-nat-section` | Planned | — |

---

## Policy Packages

| Endpoint | Status | MCP Tool(s) |
|---|---|---|
| `show-packages` | Planned | — |
| `show-package` | Planned | — |
| `add-package` | Planned | — |
| `set-package` | Planned | — |
| `delete-package` | Planned | — |
| `install-policy` | Planned | — |

---

## Gateways and Servers

| Endpoint | Status | MCP Tool(s) |
|---|---|---|
| `show-gateways-and-servers` | Covered | `checkpoint_show_gateways_and_servers` |
| `show-simple-gateway` | Planned | — |
| `set-simple-gateway` | Planned | — |

---

## Application and URL Filtering

| Endpoint | Status | MCP Tool(s) |
|---|---|---|
| `show-application-sites` | Planned | — |
| `show-application-site-categories` | Planned | — |
| `show-application-site-groups` | Planned | — |

---

## VPN

| Endpoint | Status | MCP Tool(s) |
|---|---|---|
| `show-vpn-communities-star` | Planned | — |
| `show-vpn-communities-meshed` | Planned | — |
| `add-vpn-community-star` | Planned | — |

---

## Identity Awareness

| Endpoint | Status | MCP Tool(s) |
|---|---|---|
| `show-access-roles` | Planned | — |
| `add-access-role` | Planned | — |

---

## Summary

| Status | Count |
|---|---|
| Covered | 31 |
| Planned | 39 |
| Out of scope | 3 |
| **Total tracked** | **73** |

All "Planned" endpoints can be accessed immediately in **code mode** using
`checkpoint_execute` with `client.request()` calls, even before dedicated
traditional-mode tools are added.
