# v0.3 — accessible consent and community governance

## Purpose and boundaries

An independent design experiment in the context of mental-health research data governance. It is informed by the publicly described challenge and the maintainer's interest in individual control; it is not a project endorsed, reviewed or validated by SRHIN or Mozilla. All data and actors are fictional. Do not recruit patients, enter real information, use this as a consent form, or expose the demo publicly.

## Run and demonstrate (local Node.js 20+)

```sh
npm test
npm run check
npm start
```

Open http://127.0.0.1:4173/journey.html.

| Experiment | Select | Expected |
| --- | --- | --- |
| No assumptions | Initial defaults; Evaluate choices | Denied, no grant |
| Allowed | Findings summary; Yes; both reviewers Approve; steward Approve | Allowed; committed, not delivered |
| Individual refusal | Change permission to No; leave approvals | Denied: individual permission |
| Community veto | Yes; one reviewer Reject; other Approve | Denied: community veto |
| Missing benefit | No plan; Yes; both Approve; steward Approve | Denied: benefit plan |
| Withdrawal | Restore plan and approvals; select giving then withdrawing | Initial access allowed; same earlier grant denied after withdrawal |
| Follow-up | Yes and all approvals; choose sample evidence submitted, then acknowledged | Distinct simulated evidence statuses; no actual benefit verified |
| Language | Switch English / Yorùbá before and after evaluating | Choices remain; interface and result text change |
| Reset | Start again | Initial defaults; no stale result |

The form replays a complete fictional workflow on each evaluation. Changing a form choice clears the result; no edit silently changes an earlier decision. The original lab and review kit remain separate.

## Responsibility and ownership questions

- Is the purpose understood in ordinary language, including what is **not** allowed?
- Can a person safely refuse, ask questions, or withdraw without losing care, community standing, or access to services?
- Who may represent the community, how are conflicts disclosed, and how can a decision be challenged? The invented two-reviewer veto is not a recommendation for real governance.
- Who chooses the intended benefit, who is accountable for delivering it, and what would count as evidence? Avoid coercion, financial incentives tied to consent, or unsupported statements that a promised benefit was delivered.
- Who owns and maintains policy, interfaces, infrastructure and decision records? Software being open source is not proof of community ownership.

## Translation and accessibility evaluation

The Yorùbá copy is a **draft** and must be reviewed by fluent speakers and relevant governance/health experts before use in research. Evaluate comprehension, not merely preference: can someone explain what they agreed to, what refusing means, and the limits of withdrawal? Think about dialect, low-literacy interaction, shared phones, supported decision-making and confidential access. No voice, messaging, speech recognition, audio recordings or live translations are included; those are potential later designs, not implemented features.

This release uses semantic HTML, native controls, visible focus, explicit text statuses and a responsive layout with no remote assets or dependencies. Automated checks and a developer walkthrough are not accessibility certification. For any future participant testing, agree on an ethical pathway, safeguarding, accessible materials, non-identifying notes, compensation separate from consent, and a legitimate community partner before recruiting. SRHIN has explicitly declined individual pre-selection prototype review: respect that boundary.

## Decision gates

Do not proceed to a pilot simply because the tests pass. First seek independent, appropriate expert critique (not real health records or vulnerable participant recruitment), then determine whether a genuine unmet need and legitimate governance path exist. Record unresolved questions and design objections rather than manufactured validation or evidence of impact.
