
/**
 * Downloadable product whitepaper, updated for the Hindsight–Gnoesis memory
 * architecture and the proposed conditional FPT-Omega routing design.
 */
export const WHITEPAPER_TEXT = `
YOUR INTELLIGENCE. YOUR RULES.
COMPOSABLE SOVEREIGN AI AND OWNERSHIP OF YOUR AGENTIC SYSTEM
A White Paper on Privacy, Business IP, Persistent Memory, and Voluntary Data Value

Version 1.4 | October 2026
Author: Quanta-OS Research Initiative

ABSTRACT
AI becomes part of an organization's intellectual infrastructure when it learns from its documents, reasoning, decisions and workflows. Control of that infrastructure must belong to its operator. Quanta-OS treats sovereignty as a required design principle: choose the data, model, memory, inference and task harness; define permissions; preserve knowledge; and retain a practical exit path. Composability makes these choices replaceable rather than permanently tied to one provider. Privacy and business IP protection require enforced boundaries throughout this system, not an ownership slogan. If an operator chooses to commercialize eligible data or knowledge, that choice should be deliberate, scoped and reviewable. This paper distinguishes those architectural commitments from capabilities that still require implementation.

Quanta-OS is designed to combine operator-controlled data, persistent agent memory, and specialized reasoning. This revision defines the Hindsight–Gnoesis Neural Core: an architecture that can connect an Obsidian vault to a local memory service, retrieve source-linked context, and refresh synthesized knowledge. It summarizes Hindsight Memory Defense as an opt-in, per-bank safeguard for future writes. It also defines a conditional FPT-Omega route for deep research, novel problem solving, and cross-domain SME collaboration in engineering, physics, quantum physics, and metaphysics. The automatic route is an explicit design target; it must not be presented as operational until its runtime adapter, evidence checks, and deployment are validated.

1. EXECUTIVE SUMMARY
Our proposition is simple: compose your own intelligence system instead of surrendering its knowledge and operating choices to a single service. The Lego Builder starts with agent identity, roles and skills; the surrounding workspace supplies model, memory and inference connections. The intended system allows independent pieces to work together under the operator's boundaries.

Ownership and control are mandatory to the sovereignty proposition. They are necessary foundations for privacy and protection of business IP, but they are not sufficient safeguards by themselves. Access control, approved inference routes, retention policies, exportability and audit evidence must make that control real.

Sovereign intelligence is a property of the whole system: where source data resides, which services receive it, how claims are derived, and who can review changes. A local interface alone does not make a system private if an external model provider receives vault content. Quanta-OS therefore treats provider selection and data egress as explicit deployment choices.

The memory architecture has four responsibilities:
• Preserve the operator's source of truth and provenance.
• Retrieve relevant memories through semantic, keyword, and entity relationships.
• Keep supported facts distinct from time-varying observations, assumptions, and hypotheses.
• Invoke expensive first-principles and expert collaboration only when a versioned router gate says the task warrants it.

2. SOVEREIGNTY AND DATA FLOW
The intended local deployment uses Obsidian as the canonical note store, a one-way sync process to send selected note changes to Hindsight, and a persistent Hindsight data volume for agent memory. The vault remains the source of truth. The sync process should mount the vault read-only and exclude application metadata and trash folders.

The Hindsight–Gnoesis flow is:
1. Retain: ingest source material and extract candidate memories with source identifiers.
2. Index: make retained context available through semantic vectors, full-text search, and entity relationships.
3. Recall: retrieve relevant passages and return their provenance to the requesting agent.
4. Consolidate: reconcile new evidence with existing facts and observations while preserving change history.
5. Refresh: update synthesized mental models and knowledge pages from reviewed memory.

Local storage does not, by itself, guarantee local inference. Before any vault text is sent to an external model provider, the provider, data path, and intended use must be explicit. A local model is the preferred path for private vault content when available. If no approved provider is configured, memory operations that require model inference should fail clearly rather than silently fall back to a cloud service.

2.1 PER-BANK MEMORY DEFENSE
Memory Defense is a bank-level policy, not an automatic global scrubber. It remains off for a bank until a policy enables the sensitive-data rule. When enabled, each future retain item is scanned before persistence. A configured action can replace a recognized match with a marker such as [REDACTED:github_token], or reject the affected item when blocking is supported by the deployed version.

The stored memory and document body contain the scrubbed text, so later recall, export, and reflect operations use the redacted version. The scanner covers known patterns for credentials, API keys, database connection strings, private keys, tokens, and common PII formats; pattern coverage is not exhaustive and should not be treated as a guarantee that every secret will be found.

A policy change affects only future retain calls for that bank. It does not rescan existing memories. Existing content that may contain a secret needs a separately planned rescan or re-ingestion workflow. Redaction or blocking decisions can appear in an audit log when audit logging is enabled; webhook alerts require a bank webhook subscribed to the relevant event. These logging and notification controls are not implied by enabling the screening rule alone.

3. CONDITIONAL FPT-OMEGA ROUTER
FPT-Omega is a reasoning method, not a source of truth. It should be inserted at the Facts and Observations processing boundary as an optional route behind a smart gate. It should not run merely because a query contains a domain word.

The router should require both:
• A relevant domain: engineering, physics, quantum physics, or metaphysics; and
• A task class that benefits from deeper work: deep research, a genuinely novel solution, or cross-domain SME collaboration.

Ordinary factual questions, simple recall, and routine note updates remain on the normal Hindsight path. The gate should record its version, decision, and concise reason. Its eligibility threshold should be calibrated on representative tasks before production use rather than chosen as an unvalidated magic number.

When selected, FPT-Omega should:
1. State the problem boundary and define ambiguous terms.
2. Separate retrieved evidence from assumptions, constraints, and open questions.
3. Reduce the problem to explicit primitives and domain constraints.
4. Derive candidate explanations or designs with an auditable chain of support.
5. Identify contradictions, dimensional or mathematical errors, failure modes, and tests that could falsify the result.
6. Send cross-domain work to named SME roles for critique and evidence review before memory is refreshed.

Metaphysical or philosophical claims must be labeled as conceptual or interpretive unless they have independent empirical support. A first-principles derivation can expose assumptions and improve reasoning; it cannot turn an unsupported premise into an established fact.

4. FACTS, OBSERVATIONS, AND DERIVATIONS
Facts should contain claims supported by identifiable source material or verified measurements. Each fact should retain source references, timestamps, and enough context to re-check the claim.

Observations should represent time-aware beliefs, changes, reconciliations, and derived interpretations. Every observation should carry an evidence class such as supported, derived, assumption, hypothesis, or unresolved. A derived claim must link to its premises and source IDs. Contradictions should be recorded as changes or unresolved conflicts, not silently overwritten.

FPT-Omega output should first be staged as a derivation or hypothesis. It may update an Observation with its provenance and review status. It must not be promoted to a source-backed Fact solely because the reasoning trace is coherent. Novel or cross-domain conclusions require relevant SME review and supporting evidence before promotion.

5. SME COLLABORATION AND VALIDATION
For eligible research, use explicit roles: a domain proposer, a cross-domain critic when needed, and an evidence verifier. Each role should receive the same scoped question and cited context, while recording its domain and method. The verifier checks whether claims follow from the cited material; it does not treat majority agreement as proof.

Before a result refreshes durable knowledge, validate source relevance, assumptions, units and dimensions where applicable, mathematical consistency, alternative explanations, and the proposed falsification checks. If evidence is weak or experts disagree, preserve the disagreement and mark the result unresolved. The system should abstain from asserting a settled answer when the evidence does not support one.

6. PRODUCTION CONTROLS
The router and FPT-Omega adapter should be versioned and observable. Keep an audit record containing the route decision and reason, source IDs, engine and prompt versions, model/provider identifier, evidence classes, SME decisions, timestamps, and resulting memory IDs. Avoid storing unnecessary sensitive note text in operational logs.

Bound each routed run by time, token or compute budget, concurrency, and retry limits. Make updates idempotent so retries cannot duplicate memories. On timeout, provider failure, or failed validation, preserve the original source and return to the normal recall path or mark the candidate unresolved. Never let a failing FPT route block ordinary memory access.

Evaluate the gate separately from the reasoning engine: measure unnecessary routes, missed eligible tasks, provenance retention, contradiction handling, reviewer agreement, and latency/cost. Keep the threshold and policy under version control and compare changes against a held-out set of representative tasks.

7. IMPLEMENTATION STATUS AND OPERATING BOUNDARY
The landing-page map and this paper define the target architecture. They do not certify that automatic FPT-Omega routing has been wired into Hindsight's runtime. The existing manual FPT capability is a separate control path until a production adapter and its checks are connected and verified. Similarly, an Obsidian sync container is not proof that note ingestion or model-backed consolidation is healthy.

The deployment should expose local services only on loopback by default, persist memory in a named volume, and show clear health and provider status. Configure Memory Defense per bank when its policy is wanted; do not imply that screening is enabled simply because the extension is present. External inference must remain disabled until an explicit provider is configured for the intended data flow. This preserves operator control while the production route is evaluated.

8. BRAIN, HANDS AND NERVOUS SYSTEMS
The product is organized around four components. Brain contains model and inference connections. Hands contains the agents and task harnesses that use those models. Nervous System contains the Gnoesis Neural Core, orchestration, connectors, memory paths and telemetry. Governess represents the policies, permissions, budgets and human review boundaries that should govern the other components. These names describe the architecture; the presence of a label does not establish that every intended policy is enforced in every integration.

The shared product card introduces this as "Your intelligence. Your rules." Its sovereign stack presents Data, Models, Memory, Inference and Agents, with an optional Inference Harness add-on. The builder currently defines agent identity, role and skills; provider and memory connections are configured through separate workspace controls. A complete visual builder that assembles and provisions every layer is a design direction, not a completed capability.

The eight roles are Personal Agent, Consumer Agent, Business Agent, Trading Agent, Analyst Agent, Investing Agent, Personal Growth Agent and Education Agent. Each card describes capabilities and three illustrative case studies. The Analyst Agent interprets supplied evidence, challenges assumptions and compares alternative explanations. Activating a role opens its full control plane. Chat supports conversation; Work uses bounded planning, drafting and review stages. Each run freezes its chosen provider and model, exposes progress and stop controls, preserves completed stages and allows a Markdown export. A model's review is a second reasoning pass, not independent empirical verification. Work produces proposed deliverables; this control plane does not execute shell commands, change project source files, place trades or take external actions.

9. OPEN MODEL CONNECTIONS AND LOCAL API
Text agents can connect through OpenAI-compatible endpoints, local Ollama, Ollama Cloud, OpenRouter, Fireworks AI and OmniRoute, alongside the existing Gemini, Groq and Novita integrations. Model catalogs are loaded from the selected provider rather than represented as a fixed list. Provider-specific tools, modalities and availability vary; a model listing does not imply every model supports chat, web search, JSON output or the same context length. Dedicated realtime voice, image and video integrations retain their existing Gemini path.

The local server exposes a scoped OpenAI-compatible API at /v1: model discovery and chat completions, including upstream streaming. It requires a separate local Bearer key and is bound to loopback by default. This is a supported subset, not a claim of implementing the full OpenAI API. Configured model aliases select the provider explicitly. Requests do not silently fall back to a different provider.

New connector keys are stored by the local server, encrypted with Windows CurrentUser credential protection on Windows. Public settings responses return key-presence indicators, not secrets. Other platforms use a local encryption key protected by filesystem permissions. This does not establish that legacy integrations, environment variables, browser storage or third-party gateways have equivalent protections. Endpoint validation allows plain HTTP only on loopback; hosted connections use HTTPS.

10. DATA AND OUTPUT CONTROL
Data location depends on the feature and deployment. Browser-managed control-plane records, local service databases, Supabase-backed collaboration and separately deployed agent services have different storage boundaries. The application must describe the actual path used for each workflow rather than imply that every record stays on the device. Files and project context should be scoped and bounded; notebook retrieval is explicitly selected for the control-plane run. Local Ollama uses a loopback inference endpoint. Cloud inference receives the submitted prompt and selected context, while OmniRoute follows its upstream routing configuration. Data locality depends on the route actually used, not only the location of the interface.

The Neural Core console reports local HTTP availability separately from provider configuration. Neither is proof of model inference readiness, a healthy Obsidian ingestion pipeline or an enabled Memory Defense policy. Hindsight inference and vault synchronization must be configured for their own deployment. The conditional FPT-Omega memory route remains the target architecture described above until a runtime adapter and evidence checks are implemented and validated.

11. COMPOSABILITY: THE LEGO BUILDER PRINCIPLE
An agentic system has separable responsibilities. Data supplies evidence. Models supply reasoning capabilities. Memory supplies continuity. Inference supplies execution of model requests. Agents supply roles and workflows. A task harness supplies the execution loop, tools and workspace boundaries. Governess supplies the rules for how these pieces may interact.

Composability means that one piece can change without losing the rest of the system. A business should be able to replace its model provider while retaining its source documents, agent definitions, reviewed knowledge and task history. An individual should be able to move a private workflow to local inference without rebuilding their identity or surrendering their memory. A specialist task should be able to select a suitable harness without inheriting unrelated permissions.

The production design should use explicit interfaces and capability declarations rather than assume all providers and harnesses are interchangeable. Record the requested and actual model, provider and harness; check tool eligibility; preserve source identifiers; and expose limits in context length, modalities, streaming and tool support. Switching a component must not silently broaden data access or change the destination of private context.

Every agent should have its own scoped knowledge workspace. A shared master KB should contain only explicitly published or approved knowledge. Collaboration should pass bounded, source-linked context rather than grant every agent unrestricted access to every private KB. Promotion into the master KB should preserve attribution, review status and change history. This is the intended knowledge boundary; automatic synchronization and review enforcement must be implemented and demonstrated for each integration before they are claimed as operational.

12. OWN YOUR SYSTEM, PROTECT YOUR BUSINESS IP
For this paper, ownership means practical control: custody of eligible source material, choice of processing route, authority over permissions, ability to inspect and export records, and a credible path to replace or leave a service. It does not mean that using Quanta automatically grants exclusive legal rights to every model, source document or generated output. Those rights depend on the relevant licenses, contracts and underlying material.

Business IP includes more than uploaded documents. Prompts, customer context, research hypotheses, expert corrections, decision history and learned workflow patterns can expose how a business operates. Memory and operational logs deserve the same deliberate treatment as the source files from which they were derived.

The production boundary should enforce:
• Data classification before context is assembled: public, internal, confidential or restricted.
• The minimum context required for a task, with separate agent and shared-KB access scopes.
• Explicit destinations and approval for external inference or tool use.
• Server-side credentials, bounded sessions and permission checks at the execution boundary.
• Retention, deletion, backup and export procedures covering source records and derived memory.
• Audit records that show what was accessed, where it went and which policy allowed it, without unnecessarily duplicating secrets.

Keeping inference local can reduce provider exposure, but it does not eliminate risks from connectors, telemetry, backups, compromised endpoints or overly broad computer permissions. Cloud processing can be an informed choice when its terms and controls fit the workload. The operator must be able to see that choice, constrain it and revoke future access. Sovereignty is demonstrated through these controls, not inferred from a dark dashboard or a local URL.

13. THE FREE-PRODUCT PROBLEM
"If it is free, you are the product" is a useful question to ask of an opaque business model. What pays for the service? Which data is collected? Can it be used for training, advertising or profiling? How long is it retained? What changes when a user leaves?

Price alone does not answer these questions. Free software can be funded transparently, and paid software can still impose unfavorable data-use terms. A free model endpoint is a cost option; it is not a privacy guarantee. Open-source code is valuable for inspection and replacement, but a hosted deployment still has an operator, infrastructure and data policies.

Quanta's design principle is to make the exchange visible. Users should select a route with its destination, capabilities, cost and applicable data-use terms in view. Restricted context should not be sent through a free demo route merely because that route is available. A provider change should trigger review of the affected data boundary rather than preserve an outdated assumption about privacy.

The goal is to keep the user in control of the intelligence they build: their accumulated context, decisions and reviewed knowledge should remain portable instead of becoming an unavoidable dependency on one vendor. Provider-term summaries, classification gates and automated policy enforcement remain implementation requirements wherever they are not yet present.

14. OPTIONAL DATA MONETIZATION: YOUR CHOICE, YOUR TERMS
Knowledge can create economic value, but commercialization must be optional. An operator may choose to offer a curated dataset, a research artifact, a specialist service or access to an agent workflow. Private memory should never become a commercial feed by default. Choosing not to monetize should remain a fully supported way to use the system.

The intended workflow is:
1. Select a bounded asset; leave raw private memory and unrelated source material outside it.
2. Establish provenance and the operator's authority to share the selected material; flag third-party restrictions and personal information for review.
3. Remove or minimize sensitive content and assess whether the remaining artifact still reveals confidential relationships or business methods.
4. Define the recipient, permitted purpose, access duration, pricing and reuse conditions.
5. Preview the exact asset and terms, then obtain explicit operator approval before release.
6. Record the release, applicable terms and receipts; monitor access and revoke future access when supported.

Redaction is not proof of anonymity. Once an asset has been downloaded, access revocation cannot reliably retrieve existing copies. The system should state those limits before release. Revenue depends on demand, quality and agreed terms; ownership does not guarantee a market or income.

Quanta does not currently provide a completed data marketplace, licensing engine, billing or payout workflow, automated rights verification or post-release enforcement. This section defines a roadmap and acceptance boundary for voluntary monetization. It must not be advertised as a functioning revenue feature until those capabilities are implemented and validated.

15. PRODUCTION ACCEPTANCE FOR SOVEREIGN COMPOSABILITY
A production claim should be supported by observable evidence. For each deployed workflow, demonstrate that the operator can identify storage and inference destinations; replace an eligible model or harness without losing knowledge; export records in a documented format; restrict agent and computer access; and inspect the policy and provenance for a run.

Verify that a denied data route remains denied, a revoked session cannot perform new actions, retries do not duplicate durable writes, and provider failure cannot silently redirect private context. Document what deletion covers and what remains in backups, external services or released copies. For knowledge sharing, demonstrate private-KB isolation and explicit publication to the master KB. For monetization, require a separate release preview, rights review and approval record before any asset is shared.

These are acceptance requirements, not a declaration that all checks have passed. Existing model connections, role configuration, memory integrations and local services provide components of the architecture. Complete end-to-end composability, universal policy enforcement and a commercial data workflow require further implementation and evaluation.

CONCLUSION
Your intelligence. Your rules. Composability turns that commitment into a system design: independent data, models, memory, inference, agents and harnesses connected under boundaries the operator controls. Ownership and practical control are required foundations for meaningful sovereignty, privacy and protection of business IP; careful implementation must make those foundations enforceable.

The Hindsight–Gnoesis Neural Core provides the memory architecture; per-bank Memory Defense can screen future writes when enabled; and the proposed FPT-Omega route stages deeper reasoning behind evidence and review. Private agent KBs and a deliberately shared master KB should preserve both collaboration and separation. Facts, observations, hypotheses and expert disagreement must retain their provenance.

When operators choose to create value from eligible data or knowledge, the system should help them define the asset, recipient and terms and approve the release. When they choose privacy, the system should support that choice without turning private memory into a product by default. The lasting objective is an intelligence system users can understand, govern, replace and carry with them.

---
End of Document
`;
