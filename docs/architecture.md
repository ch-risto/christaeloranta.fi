# Architecture review

Classification: public. Status: proposed, awaiting owner approval. 2026-12-05.

The existing Astro, TypeScript and Tailwind website remains the starting point.
The review compares extending it with managed services against managed commerce
platforms and open-source commerce engines. A provider recommendation is not a
purchase, migration or implementation authorization.

The proposed direction keeps server-rendered pages, reuses existing components,
isolates business rules from presentation and delegates authentication, payments
and infrastructure to maintained services. Authorization is enforced on the
server for every protected resource. Sensitive operations require transactional
consistency, retry handling and auditable state changes.

```mermaid
flowchart LR
  Visitor[Public visitor] --> Website[Existing Astro website]
  Authorized[Authorized user] --> Protected[Protected server routes]
  Website --> Server[Server-side application]
  Protected --> Server
  Server --> Data[Managed data services]
  Server --> Payments[Hosted payment service]
  Server --> Messages[Transactional email service]
```

This diagram is a proposal, not deployed infrastructure. The complete comparison,
domain model and implementation plan are private research materials described in
[the documentation map](README.md). See [ADR protocol](adr/README.md) and
[implementation status](implementation-status.md) before resuming work.
