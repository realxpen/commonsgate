# Security and responsible demonstration

**Do not deploy CommonsGate on a publicly reachable server.** This is an educational local demo with entirely fabricated data and intentionally impersonable actors. Its API header `x-demo-actor` is not authentication. Running behind a public reverse proxy, exposing port 4173, or adding real participants would create risks.

## What is safe to publish

- Synthetic fixtures, local policy logic, test code and documentation
- Screenshots of invented scenario results
- Findings from reviewing the simulation's behaviour

## What must never be added

- Patient records, interview transcripts, participant identifiers, health histories or actual consent records
- API keys, access tokens, connection strings, personal addresses or proprietary material
- Data associated with SRHIN, Mozilla, GENSCORE or any other third party without explicit rights and safeguards

## Known security limitations

- Identity is simulated; anyone with local API access can impersonate any actor, approve/veto, withdraw or reset.
- Data, grants and audit receipts exist only in one process's memory and vanish after restart.
- The hash-linked event list detects accidental in-process edits but is neither immutable storage nor a tamper-proof audit system.
- Access restriction is demonstrated against a fabricated aggregate, not a healthcare database or model training system.
- The two-reviewer quorum, veto and consent model are fictional demonstrations, not approved community governance or legal consent mechanisms.
- No penetration test, clinical assessment, legal assessment, ethics approval or partner validation has occurred.

## Before any real pilot

Obtain community-led requirements and ethics/legal advice; add robust user authentication and authorisation, encrypted storage, atomic transactions and revocation, durable audit logs, logging redaction, access expiry, abuse controls and security review. Disentangle individual legal rights from collective governance decisions. Implement data lifecycle controls and address the limits of withdrawal once data or derived AI models have already been distributed.

## Reporting vulnerabilities

Do not include patient data, secrets or sensitive materials in a public issue. If an issue concerns this synthetic demo, open a GitHub issue with a minimal reproduction using fictional data. For sensitive findings, contact the repository maintainer privately through GitHub rather than posting a public exploit.

## Version 0.2 review worksheet

The local review worksheet accepts predefined responses and can export an on-device JSON file. It provides **no API submission, database storage, analytics, browser storage, or identifying fields**. Exported files may still be sensitive in small groups; do not commit them, upload them to issues, or publicly release respondent-level results. No external field study or host endorsement is implied. The API stays on 127.0.0.1 and must not be publicly deployed.


## Version 0.3 consent journey

The journey endpoint accepts exactly six predefined enum choices and rejects unknown fields. Each replay uses a fresh synthetic in-memory engine; it returns only check results, fictional benefit status and a redacted event trail, never a grant token. The server rejects non-loopback bind addresses. Simulated roles still are not authentication, and a local reverse proxy could still expose the service: do not deploy it publicly.

The two sample benefit plans and the evidence states are invented, not payment, proof of delivery, or evidence of community approval. The draft Yorùbá translation has not undergone fluent-speaker, domain, accessibility or consent comprehension validation. No patient or community testing is authorized by this release.


## Version 0.4 hardening boundary

Local HTTP requests accept only the exact bound loopback/localhost host and port; supplied Origin must match that host, and cross-site/same-site Fetch Metadata is rejected. These browser-origin checks do not authenticate callers and do not make a reverse-proxy deployment safe. The server rejects API query strings, unexpected JSON fields, invalid object shapes and unsupported encodings. JSON bodies are limited to 16 KiB in bytes, and timeouts, header/connection limits and a 500-event threshold for further legacy mutations reduce unbounded resource accumulation. Reset and isolated replay remain available. Limits are not comprehensive DoS mitigation.

The governance replay accepts one fixed scenario, creates an isolated engine, and projects a minimized audit containing no participant records, grant tokens, actor identifiers, dataset contents, timestamps or private receipt metadata. Hash linkage and retained count/head detect inconsistent edits; anyone controlling the entire chain can recompute it. No durable trusted checkpoint or independent attestation exists. Legacy /api/state and original receipt export still expose invented fixture identifiers and metadata by design; never adapt them to real records.

Declared reviewer conflicts and benefit disputes fail closed for that request. The appeal example requires a distinct fictional request and fresh reviews instead of overriding a veto. No actual governance authority, complaint investigation, remedy, appeal independence, legal conclusion or benefit delivery is established. There is no dispute resolution or hold release in this version.
