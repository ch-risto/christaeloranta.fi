# Public security principles

Classification: public. Design principles conditionally accepted; implementation
and security verification remain open. 2026-12-06.

Security assumes the source code and endpoint structure are public. Enforce
authentication and resource authorization on the server, validate all untrusted
inputs, use least-privilege service access and separate development from production.
Managed authentication and hosted payments handle their specialized foundations;
the application remains responsible for authorization and business consistency.

Private data, media and access tokens must not enter shared caches, analytics,
public search indexes or build artifacts. Use durable event processing, monitored
retries and tested recovery rather than relying on a browser redirect or memory.

Detailed threats, unresolved findings and operational access procedures are
restricted internal materials. Report concerns according to [SECURITY.md](../SECURITY.md).
