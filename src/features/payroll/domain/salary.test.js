import { describe, expect, it } from "vitest";
import { calculateSalary } from "./salary";

describe("attendance-based salary calculation", () => {
  const employeeWithProductionBonus = {
    id: "employee-2",
    basic: 45000,
    attendance: 0,
    travel: 0,
    meal: 0,
    bonus: 15000,
  };

  const attendanceWithLateTime = [
    {
      employee: "employee-2",
      date: "2026-11-02",
      status: "Present",
      regular: 420,
      late: 60,
      leaveDuration: 0,
      ot: 0,
      double: 0,
    },
  ];

  it("ignores holiday work late time and pays worked time as double OT", () => {
    const result = calculateSalary(
      {
        id: "employee-1",
        basic: 30000,
        attendance: 0,
        travel: 0,
        meal: 0,
        bonus: 0,
      },
      [
        {
          employee: "employee-1",
          date: "2026-11-14",
          status: "Holiday work",
          regular: 0,
          late: 120,
          leaveDuration: 60,
          ot: 0,
          double: 450,
        },
      ],
    );

    expect(result.time.arrivalLate).toBe(0);
    expect(result.time.personalLeave).toBe(0);
    expect(result.time.lateMinutes).toBe(0);
    expect(result.time.doubleMinutes).toBe(450);
    expect(result.earnings.double).toBeGreaterThan(0);
  });

  it("pays the full monthly production bonus without daily or late proration", () => {
    const result = calculateSalary(
      employeeWithProductionBonus,
      attendanceWithLateTime,
    );

    expect(result.earnedBeforeDeductions.bonus).toBe(15000);
    expect(result.earnings.bonus).toBe(15000);
    expect(result.deductions.bonusLate).toBe(0);
  });

  it("allows deducting the full production bonus but rejects a larger deduction", () => {
    const result = calculateSalary(
      employeeWithProductionBonus,
      attendanceWithLateTime,
      { bonusDeduction: 15000 },
    );

    expect(result.earnings.bonus).toBe(0);
    expect(result.deductions.bonusManual).toBe(15000);

    expect(() =>
      calculateSalary(
        employeeWithProductionBonus,
        attendanceWithLateTime,
        { bonusDeduction: 15000.01 },
      ),
    ).toThrow("Production bonus deduction cannot exceed LKR 15000.00.");
  });
});
