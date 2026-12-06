# Operations principles

Classification: public. Operational principles conditionally accepted; implementation
and recovery verification remain open. 2026-12-06.

Managed services reduce infrastructure work, while application security updates,
business consistency and incident response remain maintainer responsibilities.
Use independent health/heartbeat checks, quota alerts, durable background work
and monitored backups of both database and media.

Restore drills must test permissions, data integrity and external-event
reconciliation before reopening transactions. A backup setting alone does not
prove recoverability. Define who responds to critical alerts during maintenance
breaks; do not promise unattended safety without an agreed response model.

Service-level proposals, retention periods, access details and sensitive incident
procedures are private review materials. No external monitoring or backup schedule
was activated in phase 0.
