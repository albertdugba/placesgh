const MAX_TOTALS = 5_000;

type TallyOptions<Total> = {
  keyOf: (total: Total) => string;
  combine: (a: Total, b: Total) => Total;
  save: (totals: Total[]) => Promise<void>;
};

export const laterOf = (a: Date, b: Date) => new Date(Math.max(a.getTime(), b.getTime()));

/** Adds totals up in memory so that counting never makes a caller wait for the database. */
export function createTally<Total>({ keyOf, combine, save }: TallyOptions<Total>) {
  let totals = new Map<string, Total>();

  function add(total: Total) {
    const key = keyOf(total);
    const existing = totals.get(key);
    if (!existing && totals.size >= MAX_TOTALS) return;
    totals.set(key, existing ? combine(existing, total) : total);
  }

  async function flush() {
    if (totals.size === 0) return;
    const saving = [...totals.values()];
    totals = new Map();

    try {
      await save(saving);
    } catch (error) {
      saving.forEach(add);
      throw error;
    }
  }

  return { add, flush };
}
