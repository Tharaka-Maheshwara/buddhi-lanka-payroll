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

    expect(result.time.lateTime).toBe(0);
    expect(result.time.personalLeave).toBe(0);
    expect(result.time.lateMinutes).toBe(0);
    expect(result.time.doubleMinutes).toBe(450);
    expect(result.earnings.double).toBeGreaterThan(0);
  });

  it("counts holiday work in monthly salary bases", () => {
    const employee = {
      id: "employee-1",
      basic: 30000,
      attendance: 0,
      travel: 6000,
      meal: 7000,
      bonus: 0,
    };

    const makeRecord = (day, status, overrides = {}) => ({
      employee: employee.id,
      date: `2026-11-${String(day).padStart(2, "0")}`,
      status,
      regular: 0,
      late: 0,
      leaveDuration: 0,
      ot: 0,
      double: 0,
      ...overrides,
    });

    const records = [
      ...Array.from({ length: 15 }, (_, index) =>
        makeRecord(index + 1, "Present", {
          regular: index === 0 ? 390 : 480,
          late: index === 0 ? 90 : 0,
          ot: [743, 744, 744][index] || 0,
        }),
      ),
      makeRecord(16, "Paid leave"),
      makeRecord(17, "Paid leave"),
      ...Array.from({ length: 7 }, (_, index) =>
        makeRecord(index + 18, "No pay"),
      ),
      ...Array.from({ length: 3 }, (_, index) =>
        makeRecord(index + 25, "Holiday work", {
          double: index === 0 ? 1080 : 0,
        }),
      ),
    ];

    const result = calculateSalary(employee, records);

    expect(result.counts.coveredDays).toBe(27);
    expect(result.counts.basicBaseDays).toBe(25);
    expect(result.counts.allowanceBaseDays).toBe(26);
    expect(result.earnings.basic).toBe(21375);
    expect(result.earnings.meal).toBe(4525.28);
    expect(result.earnings.ot).toBe(5960.84);
    expect(result.rates.double).toBe(213.75);
    expect(result.earnings.double).toBe(3847.5);
    expect(result.payable).toBe(35708.62);
  });

  it("moves the 30,000 tier travel amount into daily attendance deductions", () => {
    const employee = {
      id: "employee-30000",
      basic: 30000,
      attendance: 0,
      travel: 6000,
      meal: 7000,
      bonus: 0,
    };

    const makeRecord = (day, status, overrides = {}) => ({
      employee: employee.id,
      date: `2026-11-${String(day).padStart(2, "0")}`,
      status,
      regular: 0,
      late: 0,
      leaveDuration: 0,
      ot: 0,
      double: 0,
      ...overrides,
    });

    const records = [
      ...Array.from({ length: 10 }, (_, index) =>
        makeRecord(index + 1, "Present", {
          regular: index === 0 ? 90 : 480,
          late: index === 0 ? 390 : 0,
        }),
      ),
      makeRecord(11, "Paid leave"),
      makeRecord(12, "Paid leave"),
      ...Array.from({ length: 13 }, (_, index) =>
        makeRecord(index + 13, "No pay"),
      ),
    ];

    const result = calculateSalary(employee, records);

    expect(result.counts.deductionDays).toBe(15);
    expect(result.deductions.attendanceLate).toBe(187.8);
    expect(result.deductions.attendancePenalty).toBe(5812.2);
    expect(result.deductions.attendance).toBe(6000);
    expect(result.earnings.attendance).toBe(0);
    expect(result.deductions.travel).toBe(0);
    expect(result.deductions.travelPenalty).toBe(0);
    expect(result.earnings.travel).toBe(0);
    expect(result.earnings.bonus).toBe(0);
  });

  it("calculates the 45,000-basic case and EPF from gross", () => {
    const employee = {
      id: "employee-4",
      basic: 45000,
      attendance: 20000,
      travel: 10000,
      meal: 7000,
      bonus: 15000,
      epfEnabled: true,
    };

    const makeRecord = (date, status, overrides = {}) => ({
      employee: employee.id,
      date: `2026-11-${date}`,
      status,
      regular: 0,
      late: 0,
      leaveDuration: 0,
      ot: 0,
      double: 0,
      ...overrides,
    });

    const records = [
      makeRecord("02", "Present", {
        regular: 12,
        late: 375,
        leaveDuration: 18,
        ot: 840,
      }),
      ...["03", "04", "05", "06", "09", "10", "11", "12", "13", "16", "17", "18"].map(
        date =>
          makeRecord(date, "Present", {
            regular: 480,
          }),
      ),
      makeRecord("07", "Present", {
        regular: 300,
      }),
      makeRecord("19", "Paid leave"),
      makeRecord("20", "Paid leave"),
      ...["21", "23", "24", "25", "26", "27", "28", "30"].map(
        date => makeRecord(date, "No pay"),
      ),
      makeRecord("29", "Holiday work", {
        double: 380,
      }),
    ];

    const result = calculateSalary(employee, records);
    const dailyBasic = employee.basic / 25;
    const expectedBasic =
      employee.basic -
      (8 * 480 + 6 * 60 + 33) *
        (dailyBasic / 480);
    const expectedDoubleRate = Math.round(
      (expectedBasic / 200 * 2 + Number.EPSILON) * 100,
    ) / 100;
    const expectedDoubleMinuteRate = Math.round(
      (expectedDoubleRate / 60 + Number.EPSILON) * 100,
    ) / 100;
    const expectedDoublePayment =
      Math.round(
        (
          6 * expectedDoubleRate +
          20 * expectedDoubleMinuteRate +
          Number.EPSILON
        ) * 100,
      ) / 100;

    expect(result.time.otherMissingRegularMinutes).toBe(75);
    expect(result.time.basicUnpaidMinutes).toBe(4233);
    expect(result.counts.noPay).toBe(8);
    expect(result.counts.allowanceBaseDays).toBe(26);
    expect(result.earnings.basic).toBe(expectedBasic);
    expect(result.earnings.attendance).toBe(0);
    expect(result.earnings.travel).toBe(5838.8);
    expect(result.earnings.meal).toBe(4086);
    expect(result.rates.ot).toBe(218.45);
    expect(result.rates.double).toBe(expectedDoubleRate);
    expect(result.rates.doubleMinute).toBe(expectedDoubleMinuteRate);
    expect(result.earnings.ot).toBe(3058.3);
    expect(result.earnings.double).toBe(expectedDoublePayment);
    expect(result.gross).toBe(58953.91);
    expect(result.epf.base).toBe(result.gross);
    expect(result.deductions.epf).toBe(4716.31);
    expect(result.payable).toBe(54237.6);
  });

  it("prorates the production bonus by Basic days", () => {
    const result = calculateSalary(
      employeeWithProductionBonus,
      attendanceWithLateTime,
    );

    expect(result.earnedBeforeDeductions.bonus).toBe(600);
    expect(result.earnings.bonus).toBe(600);
    expect(result.deductions.bonusLate).toBe(0);
  });

  it("prorates all monthly earnings by covered Basic days", () => {
    const employee = {
      id: "employee-partial-month",
      basic: 45000,
      attendance: 20000,
      travel: 10000,
      meal: 7000,
      bonus: 15000,
    };
    const records = Array.from({ length: 7 }, (_, index) => ({
      employee: employee.id,
      date: `2026-11-${String(index + 2).padStart(2, "0")}`,
      status: "Present",
      regular: 480,
      late: 0,
      leaveDuration: 0,
      ot: 0,
      double: 0,
    }));

    const result = calculateSalary(employee, records);

    expect(result.counts.prorationDays).toBe(7);
    expect(result.earnedBeforeDeductions).toMatchObject({
      basic: 12600,
      attendance: 5600,
      travel: 2800,
      meal: 1960,
      bonus: 4200,
    });
    expect(result.gross).toBe(27160);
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
    expect(result.rates.ot).toBe(11.81);
    expect(result.rates.double).toBe(15.75);
    expect(result.earnings.ot).toBe(11.81);
    expect(result.earnings.double).toBe(15.75);
  });

  it("deducts the salary advance entered during salary calculation", () => {
    const employee = {
      id: "employee-advance",
      basic: 30000,
      attendance: 0,
      travel: 0,
      meal: 0,
      bonus: 0,
    };
    const records = Array.from({ length: 25 }, (_, index) => ({
      employee: employee.id,
      date: `2026-11-${String(index + 1).padStart(2, "0")}`,
      status: index === 1 ? "Paid leave" : "Present",
      regular: index === 1 ? 0 : 480,
      late: 0,
      leaveDuration: 0,
      ot: 0,
      double: 0,
      advance: index === 0 ? 100 : index === 1 ? 250 : 0,
    }));

    const result = calculateSalary(
      employee,
      records,
      { advance: 125 },
    );

    expect(result.gross).toBe(30000);
    expect(result.deductions.advance).toBe(125);
    expect(result.payable).toBe(29875);
  });

  it("rejects a negative salary advance", () => {
    expect(() =>
      calculateSalary(
        employeeWithProductionBonus,
        attendanceWithLateTime,
        { advance: -1 },
      ),
    ).toThrow("advance must be zero or greater.");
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

  it("caps a manual bonus deduction at the prorated bonus", () => {
    const result = calculateSalary(
      employeeWithProductionBonus,
      attendanceWithLateTime,
      { bonusDeduction: 600 },
    );

    expect(result.earnings.bonus).toBe(0);
    expect(result.deductions.bonusManual).toBe(600);

    expect(() =>
      calculateSalary(
        employeeWithProductionBonus,
        attendanceWithLateTime,
        { bonusDeduction: 600.01 },
      ),
    ).toThrow(
      "Production bonus deduction cannot exceed the prorated bonus of LKR 600.00.",
    );
  });
});
