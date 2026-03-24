# Practical Examples

These examples show how to use the `checkpoint-mcp-server` MCP tools in
real-world scenarios. Traditional-mode examples use named tool calls.
Code-mode examples use the `checkpoint_execute` tool with JavaScript code.

---

## Reading Current State

### List all hosts

**Traditional mode:**
Call `checkpoint_show_hosts` with no arguments.

```
Tool: checkpoint_show_hosts
Args: {}
```

**Code mode:**
```javascript
return await client.showAll('hosts');
```

---

### Find hosts matching a name pattern

**Code mode:**
```javascript
const hosts = await client.showAll('hosts');
return hosts.filter(h => h.name.toLowerCase().includes('web'));
```

---

### Show a specific host

**Traditional mode:**
```
Tool: checkpoint_show_host
Args: { "name": "web-server-01" }
```

**Code mode:**
```javascript
return await client.show('host', { name: 'web-server-01' });
```

---

### Show the full rulebase for a policy layer

**Traditional mode:**
```
Tool: checkpoint_show_access_rulebase
Args: {
  "name": "Network",
  "limit": 100,
  "use-object-dictionary": true
}
```

**Code mode:**
```javascript
return await client.show('access-rulebase', {
  name: 'Network',
  limit: 100,
  'use-object-dictionary': true,
});
```

---

### Check gateways managed by this server

**Traditional mode:**
```
Tool: checkpoint_show_gateways_and_servers
Args: {}
```

**Code mode:**
```javascript
return await client.showAll('gateways-and-servers');
```

---

## Creating Objects

### Add a single host

**Traditional mode** (requires `CHECKPOINT_ENABLE_WRITE=true`):
```
Tool: checkpoint_add_host
Args: {
  "name": "app-server-prod",
  "ip-address": "10.100.1.50",
  "color": "blue",
  "comments": "Primary production application server"
}
```

Then commit:
```
Tool: checkpoint_publish
Args: {}
```

**Code mode:**
```javascript
if (!enableWrite) return 'Write disabled';

const host = await client.add('host', {
  name: 'app-server-prod',
  'ip-address': '10.100.1.50',
  color: 'blue',
  comments: 'Primary production application server',
});

await client.publish();
return host;
```

---

### Bulk-create hosts from a list

**Code mode:**
```javascript
if (!enableWrite) return 'Write disabled';

const servers = [
  { name: 'web-01', 'ip-address': '10.0.1.1' },
  { name: 'web-02', 'ip-address': '10.0.1.2' },
  { name: 'web-03', 'ip-address': '10.0.1.3' },
  { name: 'db-01',  'ip-address': '10.0.2.1' },
];

const results = [];
for (const server of servers) {
  results.push(await client.add('host', server));
}

await client.publish();
return { created: results.length, objects: results };
```

---

### Create a network object

**Traditional mode:**
```
Tool: checkpoint_add_network
Args: {
  "name": "dmz-subnet",
  "subnet": "192.168.100.0",
  "mask-length": 24,
  "comments": "DMZ network segment"
}
```

Then: `checkpoint_publish`

---

### Create a group and add members

**Traditional mode:**
```
Tool: checkpoint_add_group
Args: {
  "name": "web-servers",
  "members": ["web-01", "web-02", "web-03"],
  "comments": "All production web servers"
}
```

Then: `checkpoint_publish`

**Code mode:**
```javascript
if (!enableWrite) return 'Write disabled';

await client.add('group', {
  name: 'web-servers',
  members: ['web-01', 'web-02', 'web-03'],
  comments: 'All production web servers',
});

await client.publish();
return 'Group created and published';
```

---

## Modifying Objects

### Rename a host

**Traditional mode:**
```
Tool: checkpoint_set_host
Args: {
  "name": "web-server-01",
  "new-name": "web-server-prod-01",
  "comments": "Renamed to reflect production role"
}
```

Then: `checkpoint_publish`

---

### Update group members

**Code mode:**
```javascript
if (!enableWrite) return 'Write disabled';

// Add new-host to the group while keeping existing members
await client.set('group', {
  name: 'web-servers',
  members: { add: ['web-04'] },
});

await client.publish();
return 'Group updated';
```

---

## Access Policy

### Add a rule to allow HTTP from a group to a server

**Traditional mode:**
```
Tool: checkpoint_add_access_rule
Args: {
  "layer": "Network",
  "position": "top",
  "name": "Allow HTTP to web-servers",
  "source": ["internal-users"],
  "destination": ["web-servers"],
  "service": ["HTTP", "HTTPS"],
  "action": "Accept",
  "track": "Log",
  "enabled": true
}
```

Then: `checkpoint_publish`

---

### Insert a rule above an existing rule

**Code mode:**
```javascript
if (!enableWrite) return 'Write disabled';

// First find the rule we want to insert above
const rulebase = await client.show('access-rulebase', {
  name: 'Network',
  filter: 'cleanup',
});

// Find the cleanup/implicit-deny rule UID
const cleanupRule = rulebase.rulebase?.find(r => r.name === 'Cleanup rule');

const newRule = await client.add('access-rule', {
  layer: 'Network',
  position: { above: cleanupRule?.uid ?? 'bottom' },
  name: 'Allow DNS',
  source: ['internal-net'],
  destination: ['Any'],
  service: ['DNS'],
  action: 'Accept',
  track: 'Log',
});

await client.publish();
return newRule;
```

---

### Disable a rule temporarily

**Traditional mode:**
```
Tool: checkpoint_set_access_rule
Args: {
  "layer": "Network",
  "name": "Allow HTTP to web-servers",
  "enabled": false,
  "comments": "Disabled temporarily for maintenance"
}
```

Then: `checkpoint_publish`

---

## NAT Rules

### Add a hide NAT rule

**Traditional mode:**
```
Tool: checkpoint_add_nat_rule
Args: {
  "package": "Standard",
  "position": "top",
  "original-source": "internal-net",
  "original-destination": "Any",
  "translated-source": "external-gateway-ip",
  "method": "hide",
  "comments": "Outbound NAT for internal network"
}
```

Then: `checkpoint_publish`

---

### Add a static one-to-one NAT

**Code mode:**
```javascript
if (!enableWrite) return 'Write disabled';

const rule = await client.add('nat-rule', {
  package: 'Standard',
  position: 'bottom',
  'original-source': 'Any',
  'original-destination': 'dmz-server-public',
  'translated-destination': 'dmz-server-private',
  method: 'static',
  comments: 'Static DNAT for public web server',
});

await client.publish();
return rule;
```

---

## Audit and Reporting

### Count objects by type

**Code mode:**
```javascript
const [hosts, networks, groups] = await Promise.all([
  client.showAll('hosts'),
  client.showAll('networks'),
  client.showAll('groups'),
]);

return {
  hosts: hosts.length,
  networks: networks.length,
  groups: groups.length,
};
```

---

### Find unused groups (groups with no members)

**Code mode:**
```javascript
const groups = await client.showAll('groups');
const empty = [];

for (const g of groups) {
  const details = await client.show('group', { uid: g.uid });
  if (!details.members || details.members.length === 0) {
    empty.push({ name: details.name, uid: details.uid });
  }
}

return { emptyGroups: empty, count: empty.length };
```

---

## Session Management

### Check what changes are pending

**Traditional mode:**
```
Tool: checkpoint_show_session
Args: {}
```

The response includes `in-work` which is `true` when there are unpublished
changes in the session.

---

### Discard pending changes

**Traditional mode:**
```
Tool: checkpoint_discard
Args: {}
```

**Code mode:**
```javascript
return await client.discard();
```

---

## Advanced — Raw API Access

Some endpoints not covered by named tools can be called via `client.request()`
in code mode.

### Install policy on a gateway

```javascript
const task = await client.request('POST', 'install-policy', {
  'policy-package': 'Standard',
  targets: ['gw-cluster-01'],
  'install-on-all-cluster-members-or-fail': true,
});

// Poll for completion
let status = 'in progress';
while (status === 'in progress') {
  await new Promise(r => setTimeout(r, 3000));
  const taskStatus = await client.show('tasks', { 'task-id': task['task-id'] });
  status = taskStatus.tasks?.[0]?.status ?? 'failed';
}

return { status, taskId: task['task-id'] };
```

### Run a script on a gateway

```javascript
const result = await client.request('POST', 'run-script', {
  script: 'fw stat',
  targets: ['gw-01'],
  'script-name': 'fw-stat',
});
return result;
```
