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
          date: "2026-11-13",
          status: "Present",
          regular: 480,
          late: 0,
          leaveDuration: 0,
          ot: 0,
          double: 0,
        },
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

  it("calculates OT rates from the basic salary remaining after deductions", () => {
    const result = calculateSalary(
      employeeWithProductionBonus,
      [
        {
          ...attendanceWithLateTime[0],
          ot: 60,
          double: 60,
        },
      ],
    );

    expect(result.earnings.basic).toBe(1575);
    expect(result.rates.ot).toBe(11.8125);
    expect(result.rates.double).toBe(15.75);
    expect(result.earnings.ot).toBe(11.81);
    expect(result.earnings.double).toBe(15.75);
  });

  it("converts full eight-hour blocks of late time to no-pay and keeps the remainder", () => {
    const records = [
      {
        employee: "employee-2",
        date: "2026-11-02",
        status: "Present",
        regular: 0,
        late: 480,
        leaveDuration: 0,
        ot: 0,
        double: 0,
      },
      {
        employee: "employee-2",
        date: "2026-11-03",
        status: "Present",
        regular: 420,
        late: 60,
        leaveDuration: 0,
        ot: 0,
        double: 0,
      },
      {
        employee: "employee-2",
        date: "2026-11-04",
        status: "No pay",
      },
    ];

    const result = calculateSalary(
      employeeWithProductionBonus,
      records,
    );

    expect(result.time.lateMinutes).toBe(60);
    expect(result.time.extraLateMinutes).toBe(60);
    expect(result.time.noPayMinutes).toBe(960);
    expect(result.time.basicUnpaidMinutes).toBe(1020);
    expect(result.counts.lateDays).toBe(1);
    expect(result.counts.noPay).toBe(2);

    const twoLateDays = calculateSalary(
      employeeWithProductionBonus,
      records.map(record =>
        record.date === "2026-11-03"
          ? { ...record, late: 480 }
          : record,
      ),
    );

    expect(twoLateDays.time.lateMinutes).toBe(0);
    expect(twoLateDays.time.noPayMinutes).toBe(1440);
    expect(twoLateDays.counts.lateDays).toBe(2);
    expect(twoLateDays.counts.noPay).toBe(3);

    const belowThreshold = calculateSalary(
      employeeWithProductionBonus,
      records.map(record =>
        record.date === "2026-11-02"
          ? { ...record, late: 240 }
          : { ...record, late: 239 },
      ),
    );

    expect(belowThreshold.time.lateMinutes).toBe(479);
    expect(belowThreshold.time.noPayMinutes).toBe(480);
    expect(belowThreshold.counts.noPay).toBe(1);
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
