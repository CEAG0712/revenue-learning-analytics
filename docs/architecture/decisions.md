# Architecture and owner decisions

| Decision | Owner approval and scope |
| --- | --- |
| DEC-P2-001 | P1 Day 4 accepted at `1cb6894844d205c450d87cea159ca0f4cafd5871`. P3 Day 5 accepted with caveats at `2b705f380df481f801e8839daab9d70b231fd836`. P1 LocalStack and P3 synthetic/offline evidence retain their original limitations. |
| DEC-P2-002 | Replace `mongo:7@sha256:93a90c2ee50cc151797f668908835896bd2fa0703a69a4716f90453ea0fd355c` (7.0.22) with `mongo:7.0.48@sha256:41e8195b2791692695e1dc9bd21cd51d0a3af05fff8ace9304a5c1acf94f1ae1` for CVE-2026-118383. [Vendor advisory](https://www.mongodb.com/resources/products/alerts) |
| DEC-P2-003 | Use project-local Node.js 24.23.0 and bundled npm 11.21.3. Use those versions in future CI. |
| DEC-P2-004 | Exact direct dependency candidates in package.json are conditional on lockfile, security review and live verification. Retain `apache/kafka:4.3.2@sha256:852a0d49fc4e656b022e7f23785411802c9a088c78a7c5e39f33969de9c227a7`. |
| DEC-P2-005 | Copy the recovered owner-supplied `architectura.svg` byte for byte. Source is the ChatGPT conversation download, located at `~/Downloads/architectura.svg`. Its size is 8,154 bytes and SHA-256 is `3edf07aaa18090a1f291c4af98002ebc0054c16eca71853fa9c84dc135aa3d2e`. |

Use one local application and a persistent integration record in T01. The
production target preserves the approved seven-collection design. Later tickets
prefer an immutable ledger and deterministic aggregation with transactional
state. An independent reporting projection requires its own decision.
