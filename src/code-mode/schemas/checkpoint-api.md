# Check Point Management API Reference (Code Mode)

This document covers the client methods and object types available when writing
code for the `checkpoint_execute` tool.

---

## Client Methods

### `client.show(objectType, params?)`

Calls the `show-<objectType>` API endpoint. Returns a single object or a
paginated list response depending on the endpoint.

```javascript
// Show current session details
const session = await client.show('session');

// Show a single host by name
const host = await client.show('host', { name: 'web-server-01' });

// Show a single host by UID
const host = await client.show('host', { uid: 'abc123-...' });
```

---

### `client.showAll(objectType, params?)`

Handles pagination automatically. Calls `show-<objectType>` repeatedly until
all objects have been retrieved. Returns a flat array.

```javascript
// Retrieve every host object
const hosts = await client.showAll('hosts');

// Retrieve all gateways and servers
const gateways = await client.showAll('gateways-and-servers');
```

---

### `client.add(objectType, data)`

Calls the `add-<objectType>` endpoint to create a new object. Changes are
**not committed** until you call `client.publish()`.

```javascript
const newHost = await client.add('host', {
  name: 'app-server-01',
  'ip-address': '10.10.0.50',
  color: 'blue',
  comments: 'Primary application server',
});
await client.publish();
return newHost;
```

---

### `client.set(objectType, data)`

Calls the `set-<objectType>` endpoint to update an existing object. Identify
the object by `name` or `uid`. Only the fields you supply are changed.

```javascript
await client.set('host', {
  name: 'app-server-01',
  'new-name': 'app-server-prod-01',
  comments: 'Renamed to production hostname',
});
await client.publish();
```

---

### `client.delete(objectType, identifier)`

Calls the `delete-<objectType>` endpoint. Pass a name string or an object with
`uid` (or other identifier fields like `layer`).

```javascript
// Delete by name
await client.delete('host', 'old-server');

// Delete by uid
await client.delete('host', { uid: 'abc123-...' });

// Delete an access rule (requires layer context)
await client.delete('access-rule', { layer: 'Network', uid: 'rule-uid-...' });

await client.publish();
```

---

### `client.publish()`

Commits all pending changes in the current session. Until `publish()` is called
the changes are only visible within your session.

```javascript
const result = await client.publish();
// result contains task-id for the publish task
return result;
```

---

### `client.discard()`

Rolls back all pending changes in the current session since the last `publish()`.

```javascript
await client.discard();
```

---

### `client.request(method, endpoint, body?, requireSession?)`

Low-level raw request method. Use this for endpoints not covered by the helper
methods above.

```javascript
// Install policy
const task = await client.request('POST', 'install-policy', {
  'policy-package': 'Standard',
  targets: ['gw-01'],
});
return task;
```

---

## Common Object Types

| Object Type             | show endpoint              | Notes                                          |
|-------------------------|----------------------------|------------------------------------------------|
| `host`                  | show-host                  | Single IP address object                       |
| `hosts`                 | show-hosts                 | Paginated list of hosts                        |
| `network`               | show-network               | IP subnet object                               |
| `networks`              | show-networks              | Paginated list of networks                     |
| `group`                 | show-group                 | Network object group                           |
| `groups`                | show-groups                | Paginated list of groups                       |
| `service-tcp`           | show-service-tcp           | TCP service (port)                             |
| `services-tcp`          | show-services-tcp          | Paginated list of TCP services                 |
| `service-udp`           | show-service-udp           | UDP service (port)                             |
| `services-udp`          | show-services-udp          | Paginated list of UDP services                 |
| `access-layer`          | show-access-layer          | Policy layer                                   |
| `access-layers`         | show-access-layers         | All policy layers                              |
| `access-rulebase`       | show-access-rulebase       | Rules in a layer (requires `name` param)       |
| `access-rule`           | show-access-rule           | Single rule (requires `layer` param)           |
| `nat-rulebase`          | show-nat-rulebase          | NAT rules (requires `package` param)           |
| `nat-rule`              | show-nat-rule              | Single NAT rule                                |
| `gateways-and-servers`  | show-gateways-and-servers  | All managed devices                            |
| `session`               | show-session               | Current session info                           |
| `tasks`                 | show-tasks                 | Async task status                              |

---

## Transaction Model

The Check Point Management API uses a session-based transaction model:

1. **Login** — the client logs in automatically on the first request and
   receives a session ID (stored as `X-chkp-sid` header).
2. **Make changes** — `add`, `set`, and `delete` operations create pending
   changes that are only visible within your own session.
3. **Publish** — call `await client.publish()` to commit changes so that they
   are visible to other administrators and can be installed on gateways.
4. **Discard** (optional) — call `await client.discard()` to roll back all
   changes since the last publish.

**Always publish or discard at the end of a code block that makes changes.**

---

## Common Patterns

### Bulk host creation

```javascript
if (!enableWrite) return 'Write disabled — set CHECKPOINT_ENABLE_WRITE=true';

const hosts = [
  { name: 'web-01', 'ip-address': '10.0.1.1' },
  { name: 'web-02', 'ip-address': '10.0.1.2' },
  { name: 'web-03', 'ip-address': '10.0.1.3' },
];

const results = [];
for (const h of hosts) {
  results.push(await client.add('host', h));
}
await client.publish();
return results;
```

### Find hosts matching a pattern

```javascript
const hosts = await client.showAll('hosts');
return hosts.filter(h => h.name.startsWith('web-'));
```

### Add a host to a group

```javascript
if (!enableWrite) return 'Write disabled';

// First check the current group members
const group = await client.show('group', { name: 'web-servers' });

// Add the new host
await client.add('host', { name: 'web-04', 'ip-address': '10.0.1.4' });

// Update the group membership
await client.set('group', {
  name: 'web-servers',
  members: { add: ['web-04'] },
});

await client.publish();
return 'Done';
```

### Show full rulebase with object resolution

```javascript
const rulebase = await client.show('access-rulebase', {
  name: 'Network',
  limit: 100,
  'use-object-dictionary': true,
});
return rulebase;
```

### Add a NAT rule

```javascript
if (!enableWrite) return 'Write disabled';

const rule = await client.add('nat-rule', {
  package: 'Standard',
  position: 'top',
  'original-source': 'internal-net',
  'original-destination': 'Any',
  'translated-source': 'external-ip',
  method: 'hide',
  comments: 'Hide NAT for internal network',
});

await client.publish();
return rule;
```
