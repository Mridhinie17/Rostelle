# Approach note

I treated each client process on an operating day as the unit of demand. An employee marked working may have no capacity left for another task. Each assignment therefore consumes a percentage of capacity and must pass shift, exclusivity, allocation and calendar checks.

React presents one workspace. Fastify owns authorization and scheduling, and PostgreSQL stores relationships, configuration, version snapshots, requests, notifications and change history. A shared revision and transactional lock prevent two reviewers from silently overwriting each other. The same server code runs locally and in a Vercel function.

The planner prioritizes scarce requirements and scores eligible staff by primary responsibility, pod, preferred days off and accumulated workload. It retains feasible work during local changes. The independent validator checks the proposed grid against operational rules and computes coverage using only fully staffed required process-days. Preference misses are warnings. Remaining mandatory issues block publication. A manager can assign eligible reserves after inspecting the impact.

In the July fixture, simultaneous leave interrupts a single-resource brand. A qualified reserve has enough remaining capacity to cover it without displacing another responsibility. Employee absence changes are previewed before saving and create a fresh draft when approved. Published versions remain available.

This design favors understandable decisions and a small deployment. Named shift groups approximate compatibility, absent neighboring schedules imply rest, and greedy placement can miss a feasible combination. The first improvements would be bounded repair search and loading only relevant versions as the organization grows.
