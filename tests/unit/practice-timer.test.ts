import { describe, expect, it } from "vitest";
import { addSplit, armMotionGate, formatMilliseconds, practiceEntry, practiceSummary, sampleMotionGate, selfTimedLabel, type MotionGate } from "@/domain/practice-timer";
import { percentile } from "@/domain/benchmarks";

describe("device-only practice", () => {
  it("formats milliseconds and keeps cumulative splits monotonic", () => {
    expect(formatMilliseconds(3_501.9)).toBe("00:03.501");
    expect(formatMilliseconds(61_002)).toBe("01:01.002");
    expect(formatMilliseconds(-1)).toBe("00:00.000");
    expect(addSplit(addSplit([], 1234), 2100)).toEqual([1234, 2100]);
    expect(addSplit([1234], 1000)).toEqual([1234, 1234]);
  });
  it("calculates the actual comparison rank for each drill and labels summaries", () => {
    const sprint = practiceEntry("U-17", "sprint20", 3500, [1000])!;
    const shuttle = practiceEntry("U-15", "illinois", 18_000)!;
    const wall = practiceEntry("U-19", "wall_pass", 13)!;
    expect(sprint.rank).toBe(50);
    expect(shuttle.rank).toBe(Math.round(percentile("U-15", "illinois", 18_000)!));
    expect(wall.rank).toBe(50);
    expect(practiceEntry("U-13", "wall_pass", 0)?.rank).toBe(10);
    expect(practiceEntry("U-13", "sprint20", 0)).toBeNull();
    expect(practiceEntry("U-13", "sprint20", NaN)).toBeNull();
    expect(practiceSummary([sprint, wall])).toContain(selfTimedLabel);
    expect(practiceSummary([sprint, wall])).toContain("13 passes / 30 s");
    expect(practiceSummary([sprint])).toContain("Splits: 1000 ms");
  });
  it("arms after three seconds, waits for a fresh crossing and enforces cooldown", () => {
    let gate: MotionGate = armMotionGate(100);
    const sample = (time: number, activity: number) => {
      const next = sampleMotionGate(gate, time, activity, 25);
      gate = next.gate;
      return next.action;
    };
    expect(sample(3099, 100)).toBeNull();
    expect(gate.phase).toBe("arming");
    expect(sample(3100, 100)).toBeNull();
    expect(sample(3200, 100)).toBeNull();
    expect(sample(3300, 0)).toBeNull();
    expect(sample(3400, 26)).toBe("start");
    expect(sample(3500, 0)).toBeNull();
    expect(sample(3600, 70)).toBeNull();
    expect(sample(4400, 70)).toBeNull();
    expect(sample(4500, 0)).toBeNull();
    expect(sample(4600, 30)).toBe("stop");
    expect(sample(4700, 0)).toBeNull();
  });
});
