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
