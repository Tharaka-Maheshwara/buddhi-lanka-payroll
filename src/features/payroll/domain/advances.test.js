import { describe, expect, it } from "vitest";

import { getSalaryAdvanceTotal } from "./advances";

describe("getSalaryAdvanceTotal", () => {
  it("adds advances from different months and years", () => {
    expect(
      getSalaryAdvanceTotal(
        [
          { date: "2024-02-29", amount: "125.50" },
          { date: "2026-11-18", amount: "250" },
        ],
      ),
    ).toBe(375.5);
  });

  it("returns zero when no advances are entered", () => {
    expect(getSalaryAdvanceTotal([])).toBe(0);
  });

  it("rejects incomplete or invalid-date advances", () => {
    expect(() =>
      getSalaryAdvanceTotal(
        [{ date: "2026-11-03", amount: "" }],
      ),
    ).toThrow("Enter both a date and amount");

    expect(() =>
      getSalaryAdvanceTotal(
        [{ date: "2026-02-29", amount: "125" }],
      ),
    ).toThrow("date must be valid");
  });
});
