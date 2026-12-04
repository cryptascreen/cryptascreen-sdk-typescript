// Copyright (c) 2024-2026 CryptaCount, Inc.
// SPDX-License-Identifier: MIT
// Canonical CryptaScreen screening contract: screening request/response, bulk request and screening job types.

export type RiskLevel =
  | "MINIMAL"
  | "LOW"
  | "MEDIUM"
  | "HIGH"
  | "CRITICAL"
  /**
   * Not assessed: chain outside the supported set (coverage NOT_ANALYZED) or the mandatory sanctions layer is
   * incomplete (assessmentStatus INCOMPLETE), with no finding. riskScore is null.
   */
  | "UNKNOWN";

export type Coverage = "COVERED" | "NOT_ANALYZED";

/** Original values plus later additions. New values may be added: treat unknown values as "not COMPLETE". */
export type HeuristicsStatus =
  | "UNAVAILABLE"
  | "SKIPPED"
  | "PENDING"
  | "COMPLETE"
  | "PARTIAL"
  | "FAILED"
  | "UNSUPPORTED"
  | "QUOTA_REACHED"
  | "NOT_INCLUDED_IN_PLAN";

export type DetectorOutcome =
  | "RAN"
  | "TRUNCATED"
  | "PARTIAL"
  | "FAILED"
  | "SKIPPED_UNSUPPORTED"
  | "DISABLED";

/** Per-detector outcome of a synchronous Tier-3 run. */
export interface HeuristicDetectorStatus {
  detector: string;
  outcome: DetectorOutcome;
  /** Machine code (truncation/failure reason, MISSING_CAPABILITIES, …) or null. */
  reason?: string | null;
  missingCapabilities: string[];
  flagCount: number;
}

/** Policy version, e.g. "cs-policy-2026.10". */
export type PolicyVersion = string;

export type LayerState =
  | "COMPLETE"
  | "PARTIAL"
  | "STALE"
  | "UNAVAILABLE"
  | "FAILED"
  | "NOT_REQUESTED"
  | "NOT_ENTITLED"
  | "NOT_CONFIGURED"
  | "PENDING";

export type AssessmentStatus = "COMPLETE" | "CHECKED_LAYERS_ONLY" | "INCOMPLETE" | "NOT_ANALYZED";

export type Disposition =
  | "BLOCKING_MATCH"
  | "RESTRICTION_MATCH"
  | "CANDIDATE_REVIEW"
  | "RISK_INDICATORS"
  | "CONTEXT_ONLY"
  | "NO_MATCH_IN_CHECKED_LAYERS";

export type MatchState = "CONFIRMED" | "CANDIDATE" | "CONTEXT" | "EXPIRED" | "DISPUTED";

export type FindingCategory = "SANCTIONS" | "THREAT_INTEL" | "PEP" | "ENTITY_LABEL" | "ON_CHAIN";

/** Registry freshness of one source. */
export interface SourceFreshness {
  sourceId: string;
  issuer?: string | null;
  listName?: string | null;
  required: boolean;
  fetchEnabled: boolean;
  /** FRESH | STALE | NO_SNAPSHOT | NOT_INGESTED */
  freshnessState: string;
  staleReason?: string | null;
  snapshotVersion?: number | null;
  snapshotHash?: string | null;
  publishedAt?: string | null;
  lastSuccessAt?: string | null;
  errorState?: string | null;
}

export interface ScreeningLayer {
  /** LayerState; unknown future values must be treated as not COMPLETE. */
  state: LayerState | (string & {});
  reason?: string | null;
  checked: boolean;
  findings: number;
  sources?: SourceFreshness[] | null;
  provider?: string | null;
  missingCapabilities?: string[] | null;
  truncated?: boolean | null;
  truncationReasons?: string[] | null;
}

export interface ScreeningLayers {
  sanctions: ScreeningLayer;
  threatIntel: ScreeningLayer;
  entity: ScreeningLayer;
  onChain: ScreeningLayer;
}

/** Tenant review/suppression decision — never changes riskScore, riskLevel or flags. */
export interface ReviewStatus {
  /** NONE | ACTIVE | EXPIRED */
  status: "NONE" | "ACTIVE" | "EXPIRED";
  decisionId?: number | null;
  decisionType?: "ALLOWLIST" | "SUPPRESS_ALERTS" | "FALSE_POSITIVE" | "ACCEPTED_RISK" | null;
  /** Always ALERT_ROUTING. */
  effect?: string | null;
  reason?: string | null;
  actor?: string | null;
  createdAt?: string | null;
  expiresAt?: string | null;
  revokedAt?: string | null;
  /** True only for an ACTIVE decision on non-blocking evidence. */
  alertRoutingSuppressed: boolean;
  /** True when an ACTIVE decision coexists with a blocking finding (the finding is kept). */
  blockingFindingPreserved: boolean;
}

export interface ScreeningFlag {
  flagType: string;
  description?: string | null;
  hopDistance?: number | null;
  confidence?: number | null;
  source?: string | null;
  sourceAddress?: string | null;
  sourceSanctionType?: string | null;
  sourceEntity?: string | null;
  // Evidence / policy fields (additive)
  category?: FindingCategory | null;
  matchState?: MatchState | null;
  blocking?: boolean | null;
  contextOnly?: boolean | null;
  scoreContribution?: number | null;
  dedupKey?: string | null;
  counted?: boolean | null;
  policyReason?: string | null;
  policyVersion?: PolicyVersion | null;
  sourceId?: string | null;
  issuer?: string | null;
  listName?: string | null;
  programs?: string[] | null;
  restrictionType?: string | null;
  subjectId?: string | null;
  aliasIds?: string | null;
  currencyTag?: string | null;
  chainBasis?: string | null;
  matchQuality?: string | null;
  validFrom?: string | null;
  validTo?: string | null;
  snapshotId?: number | null;
  snapshotVersion?: number | null;
}

export interface ScreeningResponse {
  address: string;
  /** Canonical chain id (aliases such as "eth" or "matic" are resolved by the server). */
  chain: string;
  /** COVERED, or NOT_ANALYZED when the chain is outside the supported analysis set. */
  coverage: Coverage;
  /**
   * Ordinal policy score 0–100 (not a probability). Null when riskLevel is UNKNOWN: chain not analyzed or the
   * mandatory sanctions layer is incomplete, with no finding.
   */
  riskScore: number | null;
  riskLevel: RiskLevel;
  /** Confirmed active applicable sanctions-list match (blocking or non-blocking restriction). */
  sanctionsMatch: boolean;
  entityLabel?: string | null;
  entityCategory?: string | null;
  confidence?: number | null;
  flags: ScreeningFlag[];
  screeningProvidersUsed?: string[];
  screenedAt: string;
  cacheHit: boolean;
  heuristicsStatus?: HeuristicsStatus | (string & {}) | null;
  heuristicsJobId?: string | null;
  /** Per-detector outcomes; null when Tier-3 did not run in this request. */
  heuristicsDetectors?: HeuristicDetectorStatus[] | null;
  // Additive fields
  policyVersion?: PolicyVersion | null;
  scoreVersion?: string | null;
  /** Confirmed blocking (asset-freeze) designation — the only path to CRITICAL. */
  blockingMatch?: boolean;
  disposition?: Disposition | (string & {}) | null;
  assessmentStatus?: AssessmentStatus | null;
  /** Layers whose state is COMPLETE; "no match" applies to these layers only. */
  checkedLayers?: string[] | null;
  layers?: ScreeningLayers | null;
  review?: ReviewStatus | null;
  // Additive fields
  /**
   * Fingerprint of the validity vector (source snapshot / data versions, tenant policy, policy + score version,
   * chain provider, entitlements) this result was computed under. Same value = same data produced the result.
   */
  evidenceVersion?: string | null;
  /** Versions, cache decision, result age and per-source age. */
  validity?: ResultValidity | null;
  // Additive fields
  /**
   * Id of the append-only evaluation that recorded this decision (`screening.getEvaluation(id)`). On the history
   * endpoint: the newest evaluation for the address. Null only for results stored before V5 without a backfill.
   */
  evaluationId?: string | null;
  // Additive fields (wallet rating phase 2)
  /**
   * The tenant's OWN-vendor ratings (Chainalysis / Elliptic, customer-supplied keys), one separate attributed layer
   * per enabled vendor. Present only on a single-address screening of a tenant with vendor keys on an entitled plan
   * (null / absent otherwise). Never part of `riskScore`, `riskLevel`, `disposition`, `flags` or `thresholdOutcome`;
   * never stored with the evaluation, never in webhooks. A vendor failure only changes that layer's `status`.
   */
  vendorLayers?: VendorLayer[] | null;
  // Additive fields (wallet rating phase 1: score explanation and score levels)
  /** The score split by layer. Null only for results stored under an older scoring version. */
  scoreBreakdown?: ScoreBreakdown | null;
  /** Version of the score explanation. Null only when `scoreBreakdown` is null. */
  breakdownVersion?: string | null;
  /** Every layer or capability that was not analyzed for this address and chain. Empty when everything was analyzed. */
  notAnalyzed?: NotAnalyzedItem[];
  /** BELOW, REVIEW or BLOCK, from your organization's score levels. Null when no score was determined. */
  thresholdOutcome?: ThresholdOutcome | (string & {}) | null;
  /** Machine-readable reason of `thresholdOutcome`, for example SANCTIONS_BLOCKING_MATCH or SCORE_UNDETERMINED. */
  thresholdOutcomeReason?: string | null;
  /** The score levels that were applied. */
  thresholds?: ThresholdsApplied | null;
}

/** Outcome of the score levels. Unknown future values may appear. */
export type ThresholdOutcome = "BELOW" | "REVIEW" | "BLOCK";

/** Layers of the score explanation, in the fixed order of `ScoreBreakdown.layers`. */
export type ScoreLayerName = "SANCTIONS" | "SPECIAL_MEASURES" | "THREAT_INTEL" | "ENTITY_LABELS" | "ON_CHAIN";

/** How the score was determined. Unknown future values may appear. */
export type ScoreMethod =
  | "BLOCKING_OVERRIDE"
  | "SANCTIONS_FLOOR"
  | "INDICATOR_SUM"
  | "NO_SCORED_FINDINGS"
  | "UNDETERMINED";

/** Status of one layer in the score explanation. Unknown future values may appear. */
export type ScoreLayerStatus = "COMPLETE" | "PARTIAL" | "NOT_ANALYZED" | "NOT_CONFIGURED";

/** Why a layer contribution was limited. Unknown future values may appear. */
export type ScoreCapReason =
  | "BLOCKING_OVERRIDE"
  | "SANCTIONS_FLOOR"
  | "INDICATORS_EXCEED_FLOOR"
  | "ADVERSE_CAP"
  | "CONTEXT_CAP"
  | "NON_BLOCKING_MAX";

/** Per-layer explanation of `riskScore`. When `riskScore` is not null the layer contributions add up to `arithmetic.total`. */
export interface ScoreBreakdown {
  /** How the score was determined. */
  method?: ScoreMethod | (string & {});
  /** The score. Equals `ScreeningResponse.riskScore`. */
  riskScore?: number | null;
  /** One entry for each of the five layers, in a fixed order. */
  layers?: ScoreLayerContribution[];
  /** How the contributions combine into the score. */
  arithmetic?: ScoreArithmetic;
}

/** What one layer contributed to the score. */
export interface ScoreLayerContribution {
  layer?: ScoreLayerName | (string & {});
  status?: ScoreLayerStatus | (string & {});
  /** Reason code when the status is not COMPLETE. Same codes as `NotAnalyzedItem.reason`. */
  statusReason?: string | null;
  /** True when the findings of this layer were counted. */
  counted?: boolean;
  /** Number of findings in this layer. */
  findings?: number;
  /** Points of the counted findings before any limit was applied. */
  rawPoints?: number;
  /** Points of the score that come from this layer. */
  contribution?: number;
  /** True when the contribution is lower than `rawPoints`. */
  capped?: boolean;
  /** Reasons the contribution was limited. */
  cappedBy?: (ScoreCapReason | (string & {}))[];
  /** The five largest reasons of this layer, largest first. */
  reasons?: ScoreReason[];
}

/** One reason that contributed points to a layer. */
export interface ScoreReason {
  /** Machine-readable reason code. */
  code?: string;
  /** Type of the finding the reason comes from. */
  flagType?: string;
  points?: number;
  /** True when the points were counted. */
  counted?: boolean;
  /** True when the reason is context only and cannot establish a finding on its own. */
  contextOnly?: boolean;
  /** Key for a localized text of the reason. */
  textKey?: string;
  /** Values for the text of the reason, as codes and numbers. Your application provides the wording. */
  params?: Record<string, unknown> | null;
}

/** How the layer contributions combine into `riskScore`, as plain numbers. */
export interface ScoreArithmetic {
  /** The calculation used, as text. */
  formula?: string;
  adverseRaw?: number;
  adverseCap?: number;
  adverseApplied?: number;
  contextRaw?: number;
  contextCap?: number;
  contextApplied?: number;
  indicatorTotal?: number;
  blockingScore?: number;
  sanctionsFloor?: number;
  nonBlockingMax?: number;
  sumOfContributions?: number;
  /** The resulting score. Equals `riskScore`. Null when no score was determined. */
  total?: number | null;
}

/** A layer or capability that was not analyzed for the address and chain. This is never a low-risk result. */
export interface NotAnalyzedItem {
  layer?: ScoreLayerName | (string & {});
  /** Capability that was not available. */
  capability?: string | null;
  /** Why it was not analyzed, for example CHAIN_NOT_ANALYZED, CAPABILITY_MISSING, PROVIDER_UNAVAILABLE or NOT_CONFIGURED. */
  reason?: string;
  /** Key for a localized text of the reason. */
  textKey?: string;
}

/** The score levels that were applied to a result. */
export interface ThresholdsApplied {
  reviewAt?: number;
  blockAt?: number;
  /** DEFAULT when standard levels applied, TENANT when your own applied. */
  source?: string;
  /** Version of your levels. 0 when the standard levels applied. */
  version?: number;
}

/** Status of one vendor layer. Unknown future values may appear: read them as "no vendor result". */
export type VendorLayerStatus =
  | "OK"
  | "TIMEOUT"
  | "SKIPPED_CAP"
  | "SKIPPED_BREAKER"
  | "AUTH_FAILED"
  | "RATE_LIMITED"
  | "UNAVAILABLE"
  | "NOT_FOUND"
  | "UNSUPPORTED_CHAIN"
  | "UNEXPECTED_RESPONSE";

/** One vendor's own rating of the address, from the tenant's own credentials (`VendorLayer`). */
export interface VendorLayer {
  vendor: "CHAINALYSIS" | "ELLIPTIC" | (string & {});
  status: VendorLayerStatus | (string & {});
  /** When the vendor answered (the original time on a cache hit). */
  fetchedAt: string | null;
  /** Served from the server's short in-memory cache (no vendor call made). */
  cached: boolean;
  /** The vendor's own rating, verbatim (e.g. "Severe", "9.04"); null when none. Not on CryptaScreen's 0-100 scale. */
  rating: string | null;
  /** What the rating is on, as the vendor documents it; null when unknown. */
  ratingScale: string | null;
  categories: string[];
  reasons: string[];
  /** Fixed attribution sentence ("Result from X using your own X credentials. Not part of the CryptaScreen risk score."). */
  attribution: string;
}

/** Cache decision of one result. Unknown future values may appear. */
export type CacheDecision =
  | "HIT"
  | "MISS"
  | "FORCE_REFRESH"
  | "FINDINGS_PRESENT"
  | "STALE_VERSION"
  | "SCOPE_MISMATCH"
  | "SAFETY_TTL_EXPIRED"
  | "NOT_REUSABLE"
  | "VERSION_UNKNOWN";

/** Which data produced a result and how old it is (`ResultValidity`). */
export interface ResultValidity {
  evidenceVersion: string;
  cacheDecision: CacheDecision | (string & {});
  /** fast | full (part of the cache scope) */
  mode: string;
  includeHeuristics: boolean;
  addressEvidenceVersion: number;
  entityLabelVersion: number;
  /** Active snapshot version per registry source at evaluation time (null = none). */
  sourceSnapshotVersions?: Record<string, number | null> | null;
  tenantPolicyVersion: number;
  policyVersion?: string | null;
  scoreVersion?: string | null;
  /** Chain provider id ("none" = unavailable). */
  chainProvider?: string | null;
  entitlements?: string | null;
  computedAt?: string | null;
  /** now − computedAt (0 for a fresh evaluation). */
  resultAgeSeconds?: number | null;
  /** Age since the last successful refresh per required/active source. */
  sourceAgeSeconds?: Record<string, number | null> | null;
  /** Max over the fetch-enabled sources (null if none). */
  oldestRequiredSourceAgeSeconds?: number | null;
  /** POSTGRES | REDIS_COMPLETE_SET | POSTGRES_FALLBACK:<reason> */
  tier0Lookup?: string | null;
}

/** One append-only evaluation (`GET /api/v1/screen/evaluations/{id}`). */
export interface ScreeningEvaluation {
  evaluationId: string;
  /** Set when the evaluation was produced by an async bulk job. */
  jobId?: string | null;
  origin?: string | null;
  actor?: { type?: string | null; id?: string | null } | null;
  /** Canonical input; address fields are null after an erasure redaction. */
  input?: {
    chain?: string | null;
    address?: string | null;
    addressNormalized?: string | null;
    rawAddress?: string | null;
    rawChain?: string | null;
    mode?: string | null;
    includeHeuristics?: boolean;
    forceRefresh?: boolean;
  } | null;
  evaluatedAt: string;
  /** null = UNKNOWN (not determined); never a 0 placeholder. */
  riskScore: number | null;
  riskLevel: RiskLevel | (string & {});
  assessmentStatus?: AssessmentStatus | (string & {}) | null;
  disposition?: Disposition | (string & {}) | null;
  coverage?: Coverage | (string & {}) | null;
  sanctionsMatch: boolean;
  blockingMatch: boolean;
  cacheHit: boolean;
  policyVersion?: string | null;
  scoreVersion?: string | null;
  scope?: {
    layers?: unknown;
    checkedLayers?: unknown;
    heuristicsStatus?: string | null;
    heuristicsDetectors?: unknown;
    providerId?: string | null;
    providerVersion?: string | null;
    detectorVersions?: unknown;
  } | null;
  evidence?: unknown;
  /** The ScreeningResponse exactly as served (null once redacted). */
  result?: ScreeningResponse | null;
  supersession?: { supersedesEvaluationId?: string | null; supersededByEvaluationId?: string | null } | null;
  latest: boolean;
  /** evidenceHash = SHA-256 over evidencePayload; verified is recomputed on read (null after redaction). */
  integrity?: {
    evidenceHash?: string | null;
    algorithm?: string | null;
    verified?: boolean | null;
    payloadSchema?: string | null;
    evidencePayload?: string | null;
  } | null;
  retention?: {
    retentionClass?: string | null;
    retainUntil?: string | null;
    redacted: boolean;
    redactedAt?: string | null;
    redactionReason?: string | null;
  } | null;
}

/** Newest-first page of evaluations for one address. */
export interface ScreeningEvaluationPage {
  items: ScreeningEvaluation[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  latestEvaluationId?: string | null;
}

/** Back-compat alias — a single screening verdict. */
export type ScreeningResult = ScreeningResponse;

export interface ScreenAddressRequest {
  address: string;
  /**
   * Network id or alias (eth, mainnet, matic, arb, op, bnb, btc, trx, sol, …). Required: an EVM address does not
   * identify its network. A missing or empty chain is rejected with 400 CHAIN_REQUIRED; unknown ids with 400.
   */
  chain: string;
  includeHeuristics?: boolean;
  forceRefresh?: boolean;
  mode?: "fast" | "full";
}

export interface BulkScreeningRequest {
  addresses: string[];
  /**
   * Required: one chain id per address (same length, same order). An address does not identify its network.
   * A missing or empty chain is rejected with 400 CHAIN_REQUIRED.
   */
  chains: string[];
  /** false (default): synchronous, max 1000. true: async job, max 10000. Any invalid item → whole-request 400. */
  async?: boolean;
  /**
   * Sanctions NAME rows (same limits and metering as address rows: one screening each). A request needs addresses,
   * names or both; a synchronous request is either all addresses or all names, a mixed one must be async.
   */
  names?: import("./names.js").NameScreenRequest[];
}

export type ScreeningJobStatus =
  | "PENDING"
  | "PROCESSING"
  | "COMPLETED"
  | "PARTIAL"
  | "FAILED"
  /** Additive: terminal — cancelled before completion; processed items keep their results */
  | "CANCELLED";

/** Terminal job statuses (polling stops). Unknown future values are NOT terminal. */
export const TERMINAL_JOB_STATUSES: readonly ScreeningJobStatus[] = ["COMPLETED", "PARTIAL", "FAILED", "CANCELLED"];

export function isTerminalJobStatus(status: string | null | undefined): boolean {
  return (TERMINAL_JOB_STATUSES as readonly string[]).includes(status ?? "");
}

export interface ScreeningJobSummary {
  highRiskAddresses: string[];
  criticalAddresses: string[];
  sanctionedAddresses: string[];
}

export interface ScreeningJob {
  jobId: string;
  /** Unknown future values must be treated as non-terminal and not successful. */
  status: ScreeningJobStatus | (string & {});
  total: number;
  processed: number;
  succeeded: number;
  failed: number;
  results?: ScreeningResponse[] | null;
  summary?: ScreeningJobSummary;
  error?: string | null;
  createdAt: string;
  startedAt?: string | null;
  completedAt?: string | null;
  // Additive fields
  /** ALL_ITEMS_FAILED | ITEM_ERRORS | CANCELLED_BY_CLIENT | LEASE_EXPIRED | INPUT_NOT_PERSISTED | WORKER_ERROR */
  errorCode?: string | null;
  /** A cancellation was requested and is being applied (status stays PENDING/PROCESSING until the worker stops). */
  cancelRequested?: boolean;
  /** Paginated per-address results (`getJobResults`). */
  resultsUrl?: string | null;
  policyVersion?: string | null;
  scoreVersion?: string | null;
}

/** One stored per-address item of an async job (input order). */
export interface ScreeningJobItem {
  index: number;
  address: string;
  chain: string;
  /** SCREENED | ERROR (treat unknown values as not screened) */
  status: "SCREENED" | "ERROR" | (string & {});
  evaluationId?: string | null;
  riskLevel?: RiskLevel | (string & {}) | null;
  /** null = UNKNOWN / not screened (never a 0 placeholder) */
  riskScore?: number | null;
  sanctionsMatch?: boolean | null;
  /** The full ScreeningResponse as served, when stored. */
  result?: ScreeningResponse | null;
  /** Validation code (UNKNOWN_CHAIN, INVALID_CHECKSUM, …) or SCREENING_ERROR for ERROR items. */
  errorCode?: string | null;
  createdAt?: string | null;
}

/** Options for `screenBulkAsync`. */
export interface AsyncSubmitOptions {
  /**
   * Sent as the `Idempotency-Key` header. Re-submitting with the same key returns the original job instead of
   * creating a second one. When omitted the SDK generates one per call, so its own 429/5xx retries are safe.
   */
  idempotencyKey?: string;
}

/** One page (0-based) of an async job's stored items (`GET /api/v1/screen/jobs/{id}/results`). */
export interface ScreeningJobResultsPage {
  jobId?: string | null;
  /** Job status at read time. */
  status?: ScreeningJobStatus | (string & {}) | null;
  items: ScreeningJobItem[];
  page: number;
  size: number;
  /** Items stored so far. */
  totalItems: number;
  totalPages: number;
}

export interface PageOptions {
  /** 0-based page index (default 0). */
  page?: number;
  size?: number;
}

/** Narrowing helpers (null-safe). */
export function isAssessed(r: Pick<ScreeningResponse, "riskLevel" | "riskScore">): boolean {
  return r.riskLevel !== "UNKNOWN" && r.riskScore !== null;
}

/** True only when the mandatory sanctions layer was COMPLETE; anything else is not an all-clear. */
export function sanctionsLayerComplete(r: Pick<ScreeningResponse, "layers">): boolean {
  return r.layers?.sanctions?.state === "COMPLETE";
}
