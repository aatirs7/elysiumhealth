import { epley, repBandFor } from "../types";

/**
 * The pure parts of the session engine.
 *
 * The SQLite persistence and the resume path cannot be covered here, they need
 * a real device. They are covered by the manual airplane mode and force quit
 * procedure in HANDOFF.md, which is the one that actually matters.
 */

describe("epley", () => {
  it("returns the bare weight for a single", () => {
    expect(epley(225, 1)).toBe(225);
  });

  it("treats zero and negative reps as a single rather than shrinking the estimate", () => {
    expect(epley(225, 0)).toBe(225);
  });

  it("estimates above the working weight for multiple reps", () => {
    expect(epley(225, 5)).toBeCloseTo(262.5, 1);
    expect(epley(100, 10)).toBeCloseTo(133.33, 1);
  });

  it("is monotonic in both weight and reps", () => {
    expect(epley(226, 5)).toBeGreaterThan(epley(225, 5));
    expect(epley(225, 6)).toBeGreaterThan(epley(225, 5));
  });

  /**
   * The reason PRs are banded. A high rep set produces an estimate that beats
   * a genuine heavy single, so one global record would be captured by it and
   * every real PR afterwards suppressed.
   */
  it("over rewards high rep sets, which is why bands exist", () => {
    // A 155 x 20 set estimates 258, comfortably beating a genuine 225 single.
    // 135 x 20 lands on exactly 225.0, which is a neat illustration of how
    // close the two are and why one global record is not usable.
    expect(epley(135, 20)).toBeCloseTo(225, 5);
    expect(epley(155, 20)).toBeGreaterThan(epley(225, 1));
  });
});

describe("repBandFor", () => {
  it.each([
    [1, "1_3"],
    [3, "1_3"],
    [4, "4_6"],
    [6, "4_6"],
    [7, "7_12"],
    [12, "7_12"],
    [13, "high"],
    [30, "high"],
  ])("puts %i reps in %s", (reps, band) => {
    expect(repBandFor(reps)).toBe(band);
  });

  it("has no band for a set that was not performed", () => {
    expect(repBandFor(null)).toBeNull();
    expect(repBandFor(0)).toBeNull();
  });

  it("covers every rep count with no gaps", () => {
    for (let reps = 1; reps <= 50; reps++) {
      expect(repBandFor(reps)).not.toBeNull();
    }
  });
});
