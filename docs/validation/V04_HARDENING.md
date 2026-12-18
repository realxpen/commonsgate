# CommonsGate v0.4 — Privacy, security and governance hardening

**Status:** Independent synthetic prototype. No production deployment, actual participants, sensitive data, ethics approval, or Mozilla/SRHIN endorsement. The model below is a design experiment, not a legal, clinical or community governance determination.

## Run and verify locally

```sh
npm test
npm run check
npm start
```

Open http://127.0.0.1:4173/governance.html. Each scenario is fully replayed in an isolated in-memory engine using invented fixtures.

| Scenario | Expected outcome |
| --- | --- |
| Reviewer declares a conflict | Initial access allowed; recusal excludes earlier approval and future access fails with DENIED_REVIEWER_CONFLICT. |
| Appeal awaiting fresh review | Original veto remains; revised request denied for missing quorum and steward approval. |
| Revised request reviewed | Revised request approved with new reviewer and steward checks; original request still denied. |
| Individual refusal remains during an appeal | Revised request denied even with new approvals because individual permission is missing. |
| Community disputes promised benefit | Initial access allowed, then later access denied with DENIED_BENEFIT_DISPUTE. No benefit delivery is verified. |

Expand the decision trail. Every replay includes a self-consistency check of internal receipts and a redacted public projection. Changing selections clears old results; the original policy and consent labs remain independent.

## Threat model: local synthetic scope

| Threat or failure | Implemented mitigation | Residual limitation |
| --- | --- | --- |
| DNS rebinding or cross-origin requests | Validate exact local Host/port and supplied Origin/Fetch Metadata; restrictive CSP and cross-origin resource policy | A local process or proxy can supply valid headers; no authentication |
| Malformed, unexpected or oversized input | Fixed enum replay, JSON object schema checks, byte/count limits, reject unsupported encodings | No comprehensive abuse prevention; duplicate JSON keys follow parser semantics |
| Resource accumulation | Bounded body/header sizes, connection and request timeouts, legacy event threshold with reset, isolated replay | In-memory local experiment, not production load tested |
| Insufficient individual permission | Refusal remains a hard gate even under appeal | No legitimate consent interface or identity proof |
| Reviewer conflict | Declared conflict excludes vote and blocks the original request, including later use of previously issued grant | No hidden-conflict detection, representative selection or real recusal resolution |
| Veto overridden through appeal | Separate revision with fresh checks; preserve original denial | No independent real-world appeal authority; repeated revisions may be inappropriate in actual research |
| Benefit non-delivery or dispute | Simulated community dispute holds further access; no delivery certification | No actual evidence, compensation, enforceable contract or resolution path; no retroactive erasure |
| Over-disclosure in new result | Minimized audit projection, no private receipt metadata, actor IDs, grant tokens, raw data or timestamps | Legacy fictional lab remains inspectable; no real-data anonymization or differential privacy |
| Altered or truncated audit | Hash linkage, sequence and retained count/head checks | Complete rewrite with recomputed hashes is possible; no external anchor, signatures or durability |

## Governance assumptions that must be challenged

- The two-person review model and fail-closed conflict rule are invented. A real community must define representation, conflicts of interest, quorum, independent review, appeals, safeguards against retaliation, and who can halt further data access.
- A revised request changes the fictional benefit plan but keeps the same dataset and purpose. Its approvals are fresh; existing refusal remains binding. Real consent for revised terms may require renewed informed consent.
- A promise is not delivery; dispute holds cannot recover previously disclosed data or undo earlier training. The demo does not adjudicate a dispute or release a hold.
- Individual consent, community governance and steward authorization are separate gates. The absence of one cannot be cured by another.
- Data minimisation is illustrated by a fixed projection of invented events, not proven privacy protection for any real dataset.

## Testing and decision gates

The regression suite exercises the original allow/deny/revoke and multilingual consent journeys, conflict and appeal rules, benefit disputes, audit inconsistency detection, API origin and schema checks, body limits, and the legacy event budget. Browser interaction and translations require human review. These tests are not a penetration test or accessibility certification.

Before proposing field testing, seek appropriate independent technical and ethics input, co-design the governance process with legitimate community partners, and establish informed consent, safeguarding and a privacy/security review. Keep prototype feedback separate from evidence of actual adoption. Respect SRHIN's pre-selection review boundary.
