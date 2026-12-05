# State transition review

Classification: public. Proposed. 2026-12-06.

State transitions must have an authenticated actor, valid source state,
preconditions, atomic effects and an explicit failure/recovery path. Receipt of
an external event is distinct from successfully applying it. Idempotency,
concurrency and retries require integration tests against the actual data store.

The complete proposed state machines are private review materials; see
[the documentation map](../README.md). They have not been implemented.
