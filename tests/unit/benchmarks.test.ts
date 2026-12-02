import { describe, expect, it } from "vitest";
import { ageBand, percentile } from "@/domain/benchmarks";
import { ballScaleErrorBp, evaluateTrust, gravityFit, type QualitySummary } from "@/domain/trust";
import { retryDelay } from "../../public/offline/store.js";

const boundary: QualitySummary = {
  gestureResult: "pass", scaleErrorBp: 1000, courseErrorBp: 500, scaleObservationsMin: 5,
  gravityMmS2: 11800, gravityRmseMm: 80, gravitySampleCount: 10, gravitySpanMs: 350,
};

describe("synthetic norm domain", () => {
  it.each([
    ["2014-01-02", null], ["2014-01-01", "U-13"], ["2013-01-01", "U-15"], ["2012-01-01", "U-15"],
    ["2011-01-01", "U-17"], ["2010-01-01", "U-17"], ["2009-01-01", "U-19"], ["2008-01-01", null],
  ])("uses the cutoff for %s", (dob, expected) => expect(ageBand(dob, "2026-01-01")).toBe(expected));

  it("applies the March 1 leap-day rule and rejects impossible calendar dates", () => {
    expect(ageBand("2008-02-29", "2025-02-28")).toBe("U-17");
    expect(ageBand("2008-02-29", "2025-03-01")).toBe("U-19");
    expect(() => ageBand("2009-02-29", "2025-03-01")).toThrow(RangeError);
  });

  it("interpolates both directions, preserves ties, and saturates within P10–P90", () => {
    expect([4200, 3700, 3300].map((x) => percentile("U-15", "sprint20", x))).toEqual([10, 50, 90]);
    expect(percentile("U-15", "sprint20", 3500)).toBe(70);
    expect(percentile("U-19", "illinois", 18000)).toBe(34);
    expect(percentile("U-13", "wall_pass", 9)).toBe(50);
    expect(percentile("U-13", "wall_pass", 9)).toBe(percentile("U-13", "wall_pass", 9));
    expect(percentile("U-15", "sprint20", 1000)).toBe(90);
    expect(percentile("U-15", "sprint20", 9000)).toBe(10);
    expect(percentile("U-19", "wall_pass", 20)).toBe(90);
    expect(percentile("U-19", "wall_pass", null)).toBeNull();
  });
});

describe("trust evidence", () => {
  it("computes local median scale and requires five valid observations", () => {
    expect(ballScaleErrorBp([22, 21, 32, 22, 22], .01)).toBe(0);
    expect(ballScaleErrorBp([22, 22, 22, 22, 22], .01 / 1.1)).toBe(1000);
    expect(ballScaleErrorBp([22, 22, 22, 22], .01)).toBeNull();
    expect(ballScaleErrorBp([22, 22, 22, Number.NaN, 22], .01)).toBeNull();
  });

  it("fits g using real elapsed times and rejects duplicate or insufficient timestamps", () => {
    const samples = Array.from({ length: 10 }, (_, index) => {
      const t = index / 20;
      return { timeMs: 3000 + 1000 * t, heightM: 2 + t - 4.9 * t * t };
    });
    expect(gravityFit(samples)).toMatchObject({ gravityMmS2: 9800, gravityRmseMm: 0, gravitySampleCount: 10, gravitySpanMs: 450 });
    expect(gravityFit(samples.slice(1))).toBeNull();
    expect(gravityFit(samples.map((value) => ({ ...value, timeMs: value.timeMs / 2 })))).toBeNull();
    expect(gravityFit([...samples.slice(0, -1), samples[8]])).toBeNull();
  });

  it("never promotes offline evidence and flags suspicious or missing values", () => {
    expect(evaluateTrust("offline", boundary, false)).toEqual({ tier: "offline_queued", flags: [] });
    expect(evaluateTrust("offline", boundary, true).tier).toBe("offline_queued");
    expect(evaluateTrust("online", boundary, true).tier).toBe("review_ready");
    expect(evaluateTrust("online", boundary, false).flags).toEqual(["liveness"]);
    expect(evaluateTrust("online", { ...boundary, scaleErrorBp: 1001, courseErrorBp: 501, gravityRmseMm: 81 }, true))
      .toEqual({ tier: "flagged_retest", flags: ["ball_scale", "course_length", "gravity"] });
    for (const fields of [{ gravityMmS2: 7799 }, { gravitySampleCount: 9 }, { gravitySpanMs: 349 }, { gravityMmS2: null }]) {
      expect(evaluateTrust("offline", { ...boundary, ...fields }, false).flags).toEqual(["gravity"]);
    }
  });

  it("understands both Retry-After formats", () => {
    expect(retryDelay("120", 0)).toBe(120000);
    expect(retryDelay("Thu, 01 Jan 1970 00:01:00 GMT", 1000)).toBe(59000);
    expect(retryDelay("invalid", 1000)).toBe(0);
  });
});
