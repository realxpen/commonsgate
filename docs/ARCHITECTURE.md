# Architecture and decisions

```text
  Browser UI (public/)
          |
  localhost-only HTTP API (src/server.js)
          |
  Policy checks + grant/receipt logic (src/engine.js)
          |
  Fictional in-memory fixtures (src/fixtures.js)
```

## Four gates

1. **Purpose policy:** The proposed use must fall within the fictional community's permitted use categories.
2. **Community review:** The required number of fictional reviewers must approve, with any veto blocking access.
3. **Individual permission:** All fictional participants in the selected dataset must have compatible grants of permission.
4. **Steward review:** An illustrative, current steward check must match the terms of the request.

A 15-minute scoped token is returned only when all four pass. At every access attempt, the grant scope, expiry, current policy and permission checks are re-evaluated. Withdrawal or changed community policy invalidates active grants, preventing future simulated gateway access.

## What this does not model

- Real human identity, representative selection, accountability or disputes
- Lawful bases for health-data processing, clinical ethics approval, or withdrawal remedies
- Secure data federation, anonymisation, differential privacy or model unlearning
- Persistent, tamper-resistant audits and cross-node transaction isolation
- Financial benefit allocation or real-world benefit verification

The released code purposefully does not use React, TypeScript, Fastify or PostgreSQL; this first prototype is dependency-free to make the policy logic verifiable offline.


## v0.3 consent journey

The original four-gate lab is unchanged in scope. The new `/journey.html` sends six enumerated fictional choices to `POST /api/demo/journey`. The handler requires the demo-operator header and JSON, then creates an isolated `CommonsGate` instance for every replay. Seven participants have predefined purpose-specific permission; one starts pending. A first decision can only be recorded by the corresponding fictional actor.

The optional fifth gate on the journey request requires a benefit plan. Both community review and steward check bind to the request-terms hash (including the proposed plan). Access rechecks terms, policy and permissions. The response contains no tokens or raw participant information. Benefit tracking is an illustrative promise and evidence acknowledgement, not real benefit enforcement or verification. There is no cross-request persistence or actual community ownership.


## v0.4 hardening and governance replay

`/governance.html` posts one fixed scenario to `/api/demo/governance`. Each simulation uses a new engine instance. A disclosed reviewer conflict prevents that reviewer casting a vote and makes the original request fail closed; previous vetoes are retained. A fictional benefit dispute is recorded only by an eligible simulated reviewer after gateway access for a request with a proposed plan; the unresolved hold prevents re-evaluation and later gateway access. An appeal creates a distinct revised request, not an override or transfer of original approvals. The purpose and dataset are unchanged in this hypothetical example; real changed terms may require new individual consent.

`src/http-boundary.js` applies local host/origin and strict payload checks. `src/governance.js` constructs a second hash-linked public projection with no underlying receipt metadata. This is neither cryptographic attestation nor durable secure audit storage.
