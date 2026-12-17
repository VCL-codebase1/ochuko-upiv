# Ochuko Verification Decision Test Matrix

**Policy version:** unapproved — do not fill expected outcomes from assumption. Use the approved decision table (OCH-OD-005) and exact OpenAPI enum values before implementation.

This matrix is the required coverage checklist for any verification/decision-engine work. Verification currently fails closed (`503`) until approved inputs and authoritative sources exist; do not treat that as an approved outcome.

| Scenario                                                       | Contract outcome (approved version) | Expected conditions / wording                                     | Test ID / location | Status  |
| -------------------------------------------------------------- | ----------------------------------- | ----------------------------------------------------------------- | ------------------ | ------- |
| Valid signature, active item, fresh regulatory/recall evidence | TBD                                 | Public-safe; no claim of physical authenticity by signature alone |                    | NOT RUN |
| Active published recall                                        | TBD                                 | Prominent recall/safety alert; manufacturer cannot override       |                    | NOT RUN |
| Expired item                                                   | TBD                                 | Expiry warning per approved wording                               |                    | NOT RUN |
| Revoked identifier                                             | TBD                                 | Never positive                                                    |                    | NOT RUN |
| Inactive identifier                                            | TBD                                 | Never positive                                                    |                    | NOT RUN |
| Unknown token / no record                                      | TBD                                 | `unregistered`, not `confirmed_counterfeit`                       |                    | NOT RUN |
| Repeated scans / scan anomaly only                             | TBD                                 | Non-conclusive; no counterfeit finding                            |                    | NOT RUN |
| Stale critical regulatory source                               | TBD                                 | No unqualified positive verification                              |                    | NOT RUN |
| Verification dependency unavailable                            | TBD                                 | Explicit unavailable/qualified result; fail closed                |                    | NOT RUN |
| Recall + expiry                                                | TBD                                 | Preserve both conditions if contract supports                     |                    | NOT RUN |
| Recall + revoked                                               | TBD                                 | Precedence per approved policy                                    |                    | NOT RUN |
| Valid signature but missing item                               | TBD                                 | Never infer positive                                              |                    | NOT RUN |
| Unknown/revoked key                                            | TBD                                 | Reject trust validation                                           |                    | NOT RUN |
| Tampered payload                                               | TBD                                 | Reject signature                                                  |                    | NOT RUN |
| Authorised evidence-backed counterfeit finding                 | TBD                                 | `confirmed_counterfeit` only with investigation evidence          |                    | NOT RUN |

## Required constraints

- Do not choose outcomes from the above proposals; Product + Regulatory must approve (register OCH-OD-005).
- No raw QR token/customer PII in logs or telemetry.
- Include freshness/checked-at and limitation wording in responses where contract requires.
- Ensure image verification stays `503` until QR decoding + authoritative verification sources are approved.

Use status values: PASS / FAIL / BLOCKED / NOT RUN / NOT APPLICABLE.
