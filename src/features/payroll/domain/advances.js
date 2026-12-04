export function getSalaryAdvanceTotal(advances) {
  if (!Array.isArray(advances)) {
    throw new Error("Salary advances must be a list.");
  }

  let total = 0;

  for (const advance of advances) {
    if (
      !advance ||
      typeof advance.date !== "string" ||
      !advance.date ||
      advance.amount === null ||
      advance.amount === undefined ||
      String(advance.amount).trim() === ""
    ) {
      throw new Error(
        "Enter both a date and amount for each salary advance.",
      );
    }

    const advanceDate = new Date(
      `${advance.date}T00:00:00.000Z`,
    );

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(advance.date) ||
      Number.isNaN(advanceDate.getTime()) ||
      advanceDate.toISOString().slice(0, 10) !== advance.date
    ) {
      throw new Error(
        "Each salary advance date must be valid.",
      );
    }

    const amount = Number(advance.amount);

    if (
      !Number.isFinite(amount) ||
      amount < 0 ||
      amount > 100000000
    ) {
      throw new Error(
        "Each salary advance must be between 0 and 100,000,000 LKR.",
      );
    }

    total += amount;
  }

  if (!Number.isFinite(total) || total > 100000000) {
    throw new Error(
      "The total salary advances cannot exceed 100,000,000 LKR.",
    );
  }

  return Math.round((total + Number.EPSILON) * 100) / 100;
}
