// Copyright (c) 2024-2026 CryptaCount, Inc.
// SPDX-License-Identifier: MIT
import { describe, it, expect, beforeEach } from "vitest";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import { CryptaScreenClient } from "../src/index.js";
import type { ScreeningResponse, ScoreThresholdSettings, ScoreThresholdAuditPage } from "../src/index.js";

let mock: MockAdapter;
let client: CryptaScreenClient;

const originalCreate = axios.create.bind(axios);

beforeEach(() => {
  const instance = originalCreate();
  mock = new MockAdapter(instance);

  (axios.create as unknown) = (...args: unknown[]) => {
    const config = args[0] as Record<string, unknown> | undefined;
    if (config) {
      instance.defaults.baseURL = config.baseURL as string;
      instance.defaults.timeout = config.timeout as number;
      instance.defaults.headers = {
        ...instance.defaults.headers,
        ...(config.headers as Record<string, string>),
      };
    }
    return instance;
  };

  client = new CryptaScreenClient({
    apiKey: "csk_test_key_123",
    retries: 0,
  });

  axios.create = originalCreate;
});

const sample = {
  address: "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
  chain: "ethereum",
  coverage: "COVERED",
  riskScore: 45,
  riskLevel: "MEDIUM",
  sanctionsMatch: false,
  flags: [],
  screenedAt: "2026-12-04T09:00:00Z",
  cacheHit: false,
  breakdownVersion: "1",
  thresholdOutcome: "REVIEW",
  thresholdOutcomeReason: "SCORE_AT_OR_ABOVE_REVIEW",
  thresholds: { reviewAt: 40, blockAt: 70, source: "DEFAULT", version: 0, futureField: 1 },
  notAnalyzed: [
    { layer: "ON_CHAIN", capability: "PRICES", reason: "CAPABILITY_MISSING", textKey: "score.notAnalyzed.capability_missing" },
    { layer: "THREAT_INTEL", capability: null, reason: "NOT_CONFIGURED", textKey: "score.notAnalyzed.not_configured" },
  ],
  scoreBreakdown: {
    method: "INDICATOR_SUM",
    riskScore: 45,
    layers: [
      { layer: "SANCTIONS", status: "COMPLETE", statusReason: null, counted: true, findings: 0, rawPoints: 0, contribution: 0, capped: false, cappedBy: [], reasons: [] },
      {
        layer: "ENTITY_LABELS", status: "COMPLETE", statusReason: null, counted: true, findings: 1, rawPoints: 50, contribution: 45, capped: true, cappedBy: ["ADVERSE_CAP"],
        reasons: [{ code: "ENTITY_MIXER", flagType: "ENTITY", points: 50, counted: true, contextOnly: false, textKey: "score.reason.entity_mixer", params: { category: "MIXER", hops: 1 }, futureReasonField: true }],
      },
      { layer: "ON_CHAIN", status: "NOT_ANALYZED", statusReason: "CAPABILITY_MISSING", counted: false, findings: 0, rawPoints: 0, contribution: 0, capped: false, cappedBy: [], reasons: [] },
    ],
    arithmetic: { formula: "sum", adverseRaw: 50, adverseCap: 45, adverseApplied: 45, contextRaw: 0, contextCap: 10, contextApplied: 0, indicatorTotal: 45, blockingScore: 100, sanctionsFloor: 0, nonBlockingMax: 99, sumOfContributions: 45, total: 45 },
    futureBreakdownField: "kept",
  },
};

describe("ScreeningResponse score explanation", () => {
  it("screenAddress returns scoreBreakdown, notAnalyzed and thresholds as sent", async () => {
    mock.onPost("/api/v1/screen/address").reply(200, sample);
    const r: ScreeningResponse = await client.screening.screenAddress({ address: sample.address, chain: "ethereum" });
    const b = r.scoreBreakdown!;
    expect(r.breakdownVersion).toBe("1");
    expect(b.method).toBe("INDICATOR_SUM");
    expect(b.layers).toHaveLength(3);
    expect(b.layers![1].cappedBy).toEqual(["ADVERSE_CAP"]);
    expect(b.layers![1].reasons![0].params).toEqual({ category: "MIXER", hops: 1 });
    expect(b.layers![2].status).toBe("NOT_ANALYZED");
    expect(b.layers![2].statusReason).toBe("CAPABILITY_MISSING");
    expect(b.arithmetic!.total).toBe(r.riskScore);
    expect(r.notAnalyzed).toHaveLength(2);
    expect(r.notAnalyzed![1].capability).toBeNull();
    expect(r.thresholdOutcome).toBe("REVIEW");
    expect(r.thresholds!.source).toBe("DEFAULT");
  });

  it("keeps unknown fields and accepts a null breakdown (older result)", async () => {
    mock.onPost("/api/v1/screen/address").reply(200, { ...sample, scoreBreakdown: null, breakdownVersion: null, thresholdOutcome: null, riskScore: null });
    const r = await client.screening.screenAddress({ address: sample.address, chain: "ethereum" });
    expect(r.scoreBreakdown).toBeNull();
    expect(r.thresholdOutcome).toBeNull();
    const kept = (await (async () => {
      mock.onPost("/api/v1/screen/address").reply(200, sample);
      return client.screening.screenAddress({ address: sample.address, chain: "ethereum" });
    })()).scoreBreakdown as unknown as Record<string, unknown>;
    expect(kept.futureBreakdownField).toBe("kept");
  });
});

describe("score thresholds (read only)", () => {
  it("getScoreThresholds reads GET /api/v1/settings/score-thresholds", async () => {
    const body = { reviewAt: 40, blockAt: 70, source: "TENANT", version: 3, updatedAt: null, updatedBy: null, defaults: { reviewAt: 40, blockAt: 70 } };
    mock.onGet("/api/v1/settings/score-thresholds").reply(200, body);
    const t: ScoreThresholdSettings = await client.settings.getScoreThresholds();
    expect(t.source).toBe("TENANT");
    expect(t.defaults?.blockAt).toBe(70);
  });

  it("getScoreThresholdAudit passes limit", async () => {
    const body = { items: [{ action: "SET", actor: "a", changedAt: "2026-12-01T00:00:00Z", version: 1, previous: { source: "DEFAULT" }, current: { reviewAt: 30, blockAt: 60, source: "TENANT" } }] };
    mock.onGet("/api/v1/settings/score-thresholds/audit").reply(200, body);
    const p: ScoreThresholdAuditPage = await client.settings.getScoreThresholdAudit(5);
    expect(p.items[0].current?.reviewAt).toBe(30);
    expect(mock.history.get[0].params).toEqual({ limit: 5 });
  });
});
