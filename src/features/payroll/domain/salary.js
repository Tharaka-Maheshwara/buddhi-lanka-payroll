const BASIC_DAYS = 25;
const ALLOWANCE_DAYS = 26;
const HOURS_PER_DAY = 8;
const DAY_MINUTES = HOURS_PER_DAY * 60;
const EPF_RATE = 0.08;

const WORKING_STATUSES = new Set([
  "Present",
  "Partial day",
  "Half day",
  "Holiday work",
]);

const LEAVE_STATUSES = new Set([
  "Paid leave",
  "Sick leave",
  "No pay",
]);

function round(value) {
  return Math.round(
    (value + Number.EPSILON) * 100,
  ) / 100;
}

function roundToTenth(value) {
  return Math.round(
    (value + Number.EPSILON) * 10,
  ) / 10;
}

function amount(value, label) {
  if (
    value === null ||
    value === undefined ||
    String(value).trim() === ""
  ) {
    throw new Error(`Enter ${label}.`);
  }

  const number = Number(value);

  if (!Number.isFinite(number) || number < 0) {
    throw new Error(
      `${label} must be zero or greater.`,
    );
  }

  return number;
}

function minutes(value, label) {
  const number = Number(value ?? 0);

  if (
    !Number.isSafeInteger(number) ||
    number < 0 ||
    number > 1440
  ) {
    throw new Error(
      `${label} must be whole minutes between 0 and 1440.`,
    );
  }

  return number;
}

function validDate(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const [year, month, day] = value
    .split("-")
    .map(Number);

  const date = new Date(0);

  date.setUTCFullYear(
    year,
    month - 1,
    day,
  );

  date.setUTCHours(0, 0, 0, 0);

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isSaturday(value) {
  return new Date(
    `${value}T00:00:00Z`,
  ).getUTCDay() === 6;
}

function calculateComponent(
  before,
  requestedStandardDeduction,
  requestedPenalty = 0,
) {
  const standardDeduction = Math.min(
    before,
    requestedStandardDeduction,
  );

  const remaining = Math.max(
    0,
    before - standardDeduction,
  );

  const penalty = Math.min(
    remaining,
    requestedPenalty,
  );

  return {
    before,
    standardDeduction,
    penalty,
    after: Math.max(
      0,
      remaining - penalty,
    ),
  };
}

function timeBasedPayment(
  minutes,
  hourlyRate,
  minuteRate,
) {
  const wholeHours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return round(
    wholeHours * hourlyRate +
      remainingMinutes * minuteRate,
  );
}

export function calculateSalary(
  employee,
  records,
  adjustments = {},
) {
  if (
    !employee ||
    typeof employee !== "object"
  ) {
    throw new Error(
      "Select a valid employee.",
    );
  }

  if (
    !Array.isArray(records) ||
    !records.length
  ) {
    throw new Error(
      "Add attendance records before calculating salary.",
    );
  }

  const monthlyBasic = amount(
    employee.basic,
    "basic salary",
  );

  const is30000Type = monthlyBasic === 30000;

  const storedAttendance = amount(
    employee.attendance ?? 0,
    "attendance allowance",
  );

  const storedTravel = amount(
    employee.travel ?? 0,
    "travelling allowance",
  );

  const monthlyAttendance =
    is30000Type && storedAttendance === 0
      ? storedTravel
      : storedAttendance;

  const monthlyTravel = is30000Type
    ? 0
    : storedTravel;

  const monthlyMeal = amount(
    employee.meal ?? 0,
    "meal allowance",
  );

  const storedBonus = amount(
    employee.bonus ?? 0,
    "production bonus",
  );

  const monthlyBonus = is30000Type
    ? 0
    : storedBonus;

  const manualBonusDeduction = amount(
    adjustments.bonusDeduction ?? 0,
    "production bonus deduction",
  );

  const advanceAdjustment = amount(
    adjustments.advance ?? 0,
    "advance",
  );

  const other = amount(
    adjustments.otherDeduction ?? 0,
    "other deductions",
  );

  // Only a checked Boolean value enables EPF.
  // Missing fields on older employees default to disabled.
  const epfEnabled =
    employee.epfEnabled === true;

  // Keep Basic-rate precision through the deduction calculation.
  const basicDailyRate =
    monthlyBasic / BASIC_DAYS;

  const basicHourlyRate =
    basicDailyRate / HOURS_PER_DAY;

  const basicMinuteRate =
    basicHourlyRate / 60;

  const attendanceDailyRate =
    monthlyAttendance / ALLOWANCE_DAYS;

  const attendanceHourlyRate = roundToTenth(
    monthlyAttendance / ALLOWANCE_DAYS / HOURS_PER_DAY,
  );

  const attendanceMinuteRate = is30000Type
    ? roundToTenth(
        monthlyAttendance /
          ALLOWANCE_DAYS /
          DAY_MINUTES,
      )
    : attendanceDailyRate / DAY_MINUTES;

  const travelDailyRate =
    round(monthlyTravel / ALLOWANCE_DAYS);

  const mealDailyRate =
    round(monthlyMeal / ALLOWANCE_DAYS);

  // Match the manual worksheet's displayed rate precision.
  const travelHourlyRate = roundToTenth(
    monthlyTravel / ALLOWANCE_DAYS / HOURS_PER_DAY,
  );

  const mealHourlyRate = round(
    monthlyMeal / ALLOWANCE_DAYS / HOURS_PER_DAY,
  );

  const travelMinuteRate =
    roundToTenth(
      monthlyTravel / ALLOWANCE_DAYS / DAY_MINUTES,
    );

  const mealMinuteRate =
    roundToTenth(
      monthlyMeal / ALLOWANCE_DAYS / DAY_MINUTES,
    );

  // Preserve the existing employee-type identification.
  const is45000Type =
    !is30000Type &&
    (monthlyAttendance > 0 ||
      monthlyBonus > 0 ||
      monthlyBasic === 45000);

  let period = null;

  let paid = 0;
  let sick = 0;
  let noPay = 0;
  let attendedDays = 0;
  let holidayDays = 0;

  let regularMinutes = 0;
  let lateTime = 0;
  let personalLeave = 0;
  let totalLateMinutes = 0;

  let otMinutes = 0;
  let doubleMinutes = 0;
  let attendanceAdvances = 0;

  let otherMissingRegularMinutes = 0;

  const seenDates = new Set();

  for (const record of records) {
    if (
      !record ||
      !validDate(record.date)
    ) {
      throw new Error(
        "An attendance record has an invalid date.",
      );
    }

    if (
      employee.id !== undefined &&
      record.employee !== employee.id
    ) {
      throw new Error(
        "Attendance records contain another employee.",
      );
    }

    attendanceAdvances += amount(
      record.advance ?? 0,
      "attendance advance",
    );

    const recordPeriod =
      record.date.slice(0, 7);

    if (period === null) {
      period = recordPeriod;
    } else if (period !== recordPeriod) {
      throw new Error(
        "Calculate one month at a time.",
      );
    }

    if (seenDates.has(record.date)) {
      throw new Error(
        `Duplicate attendance found for ${record.date}.`,
      );
    }

    seenDates.add(record.date);

    if (
      !WORKING_STATUSES.has(record.status) &&
      !LEAVE_STATUSES.has(record.status)
    ) {
      throw new Error(
        `Invalid attendance type on ${record.date}.`,
      );
    }

    if (record.status === "Paid leave") {
      paid++;
      continue;
    }

    if (record.status === "Sick leave") {
      sick++;
      continue;
    }

    if (record.status === "No pay") {
      noPay++;
      continue;
    }

    const regular = minutes(
      record.regular,
      "Regular worked time",
    );

    const late = minutes(
      record.late,
      "Late / early departure",
    );

    const leave = minutes(
      record.leaveDuration,
      "Personal leave",
    );

    const ot = minutes(
      record.ot,
      "OT",
    );

    const double = minutes(
      record.double,
      "Double OT",
    );

    if (
      regular + ot + double > 1440
    ) {
      throw new Error(
        `Worked time exceeds 24 hours on ${record.date}.`,
      );
    }

    if (
      record.status === "Holiday work"
    ) {
      if (
        regular !== 0 ||
        ot !== 0
      ) {
        throw new Error(
          `Edit and save Holiday work on ${record.date} to store worked time as Double OT.`,
        );
      }

      holidayDays++;
      doubleMinutes += double;

      // Holiday work does not create salary lateness,
      // personal leave, or absence deductions.
      continue;
    }

    attendedDays++;

    lateTime += late;
    personalLeave += leave;
    regularMinutes += regular;
    totalLateMinutes += late + leave;

    otMinutes += ot;
    doubleMinutes += double;

    // Saturday: five scheduled Regular hours.
    // Completing them earns one full Basic day.
    const scheduledRegularMinutes =
      isSaturday(record.date)
        ? 300
        : 480;

    const expectedAfterLate = Math.max(
      0,
      scheduledRegularMinutes -
        late -
        leave,
    );

    // Additional missing Regular time, e.g. early departure.
    // Already counted late/leave is not counted again.
    otherMissingRegularMinutes += Math.max(
      0,
      expectedAfterLate - regular,
    );
  }

  const advance = round(
    advanceAdjustment + attendanceAdvances,
  );

  const lateDays = Math.floor(
    totalLateMinutes / DAY_MINUTES,
  );

  const lateMinutes =
    totalLateMinutes % DAY_MINUTES;

  const noPayDays =
    noPay + lateDays;

  const leaveDays =
    paid + sick + noPayDays;

  const coveredDays =
    attendedDays +
    paid +
    sick +
    noPay +
    holidayDays;

  // The manual method treats 24 covered days as a full salary month.
  const isNearFullMonth =
    coveredDays >= BASIC_DAYS - 1;
  const basicBaseDays = isNearFullMonth
    ? BASIC_DAYS
    : Math.min(BASIC_DAYS, coveredDays);

  const allowanceBaseDays =
    ALLOWANCE_DAYS;

  const basicBefore =
    basicDailyRate * basicBaseDays;
  const monthlyProrationFactor =
    basicBaseDays / BASIC_DAYS;

  const noPayMinutes =
    noPayDays * DAY_MINUTES;

  /*
   * BASIC
   *
   * Paid/Sick leave retains Basic.
   * No-pay and remaining late time reduce Basic.
   */
  const basicUnpaidMinutes =
    noPayMinutes +
    lateMinutes;

  const basic = calculateComponent(
    basicBefore,
    basicUnpaidMinutes * basicMinuteRate,
  );

  const earnedBasic = round(basic.after);
  const basicHourlyRateAfterDeductions =
    earnedBasic / (BASIC_DAYS * HOURS_PER_DAY);
  const otHourlyRate = round(
    basicHourlyRateAfterDeductions * 1.5,
  );
  const doubleHourlyRate = round(
    basicHourlyRateAfterDeductions * 2,
  );
  const otMinuteRate = round(
    otHourlyRate / 60,
  );
  const doubleMinuteRate = round(
    doubleHourlyRate / 60,
  );

  const extraLateMinutes = lateMinutes;

  const deductionDays =
    leaveDays;

  /*
   * Near-full months use the manual calculation: apply the
   * cumulative day penalty without a separate time deduction.
   */
  const attendanceDeductibleMinutes =
    isNearFullMonth
      ? 0
      : lateMinutes +
        otherMissingRegularMinutes;

  const attendancePenalties = is45000Type
    ? [0, 2000, 6000, 12000, 20000]
    : [0, 500, 1500, 3500, 6000];

  const attendanceBefore =
    monthlyAttendance * monthlyProrationFactor;

  const attendanceLateRequested = is45000Type
    ? attendanceMinuteRate *
      attendanceDeductibleMinutes
    : timeBasedPayment(
        lateMinutes,
        attendanceHourlyRate,
        attendanceMinuteRate,
      );

  const attendancePenaltyRequested =
    attendancePenalties[
      Math.min(deductionDays, 4)
    ];

  const attendanceComponent = calculateComponent(
    attendanceBefore,
    attendanceLateRequested,
    attendancePenaltyRequested,
  );

  const travelBefore =
    monthlyTravel * monthlyProrationFactor;

  const travelLeaveDeduction = is45000Type
    ? travelDailyRate * leaveDays
    : 0;
  const travelLateDeduction = timeBasedPayment(
    lateMinutes,
    travelHourlyRate,
    travelMinuteRate,
  );

  const travel = calculateComponent(
    travelBefore,
    travelLeaveDeduction +
      travelLateDeduction,
  );

  // MEAL
  const mealBefore =
    monthlyMeal * monthlyProrationFactor;
  const mealLateDeduction = timeBasedPayment(
    lateMinutes,
    mealHourlyRate,
    mealMinuteRate,
  );

  const meal = calculateComponent(
    mealBefore,
    mealDailyRate * leaveDays +
      mealLateDeduction,
  );

  // PRODUCTION BONUS
  const bonusBefore =
    monthlyBonus * monthlyProrationFactor;

  if (
    manualBonusDeduction >
    round(bonusBefore)
  ) {
    throw new Error(
      `Production bonus deduction cannot exceed the prorated bonus of LKR ${round(bonusBefore).toFixed(2)}.`,
    );
  }

  const bonus = calculateComponent(
    bonusBefore,
    0,
  );

  const earnings = {
    basic: earnedBasic,

    attendance: round(
      attendanceComponent.after,
    ),

    travel: round(travel.after),

    meal: round(meal.after),

    bonus: round(
      Math.max(
        0,
        bonus.after -
          manualBonusDeduction,
      ),
    ),

    ot: timeBasedPayment(
      otMinutes,
      otHourlyRate,
      otMinuteRate,
    ),

    double: timeBasedPayment(
      doubleMinutes,
      doubleHourlyRate,
      doubleMinuteRate,
    ),
  };

  const gross = round(
    Object.values(earnings).reduce(
      (total, value) =>
        total + value,
      0,
    ),
  );

  /*
   * EMPLOYEE EPF
   *
   * Checked: deduct 8% from gross earnings.
   * Unchecked or missing: deduct zero.
   */
  const epfBase = gross;

  const epf = epfEnabled
    ? round(epfBase * EPF_RATE)
    : 0;

  const totalDeductions = round(
    epf + advance + other,
  );

  const payable = round(
    gross - totalDeductions,
  );

  if (payable < 0) {
    throw new Error(
      "Final deductions exceed the available salary.",
    );
  }

  return {
    period,
    calculationMode: "attendance-based",

    earnings,
    gross,
    payable,
    totalDeductions,

    epf: {
      enabled: epfEnabled,
      rate: EPF_RATE,
      base: epfBase,
      amount: epf,
    },

    counts: {
      paid,
      sick,
      noPay: noPayDays,
      attendedDays,
      holidayDays,
      recordedDays: records.length,
      coveredDays,
      basicBaseDays,
      prorationDays: basicBaseDays,
      allowanceBaseDays,
      lateDays,
      deductionDays,
    },

    time: {
      regularMinutes,
      lateTime,
      personalLeave,
      lateMinutes,
      extraLateMinutes,
      noPayMinutes,
      otherMissingRegularMinutes,
      attendanceDeductibleMinutes,
      basicUnpaidMinutes,
      otMinutes,
      doubleMinutes,
    },

    rates: {
      daily: basicDailyRate,
      hourly: basicHourlyRate,
      basicMinute: basicMinuteRate,

      ot: otHourlyRate,
      double: doubleHourlyRate,

      otMinute: otMinuteRate,
      doubleMinute: doubleMinuteRate,

      attendanceDaily: attendanceDailyRate,
      attendanceMinute: attendanceMinuteRate,

      travelDaily: travelDailyRate,
      mealDaily: mealDailyRate,
      travelMinute: travelMinuteRate,
      mealMinute: mealMinuteRate,
    },

    deductions: {
      basic: round(
        basic.standardDeduction,
      ),

      attendance: round(
        attendanceComponent.standardDeduction +
          attendanceComponent.penalty,
      ),

      attendanceLate: round(
        attendanceComponent.standardDeduction,
      ),

      attendancePenalty: round(
        attendanceComponent.penalty,
      ),

      meal: round(
        meal.standardDeduction,
      ),

      travel: round(
        travel.standardDeduction,
      ),

      travelPenalty: round(
        travel.penalty,
      ),

      bonus: round(
        bonus.standardDeduction +
          manualBonusDeduction,
      ),

      bonusLate: round(
        bonus.standardDeduction,
      ),

      bonusManual: round(
        manualBonusDeduction,
      ),

      epf,
      advance: round(advance),
      other: round(other),
    },

    earnedBeforeDeductions: {
      basic: round(basic.before),

      attendance: round(
        attendanceComponent.before,
      ),

      travel: round(travel.before),
      meal: round(meal.before),
      bonus: round(bonus.before),
    },
  };
}