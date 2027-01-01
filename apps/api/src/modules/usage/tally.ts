const MAX_TOTALS = 5_000;

type TallyOptions<Total> = {
  keyOf: (total: Total) => string;
  combine: (a: Total, b: Total) => Total;
  save: (totals: Total[]) => Promise<void>;
  maxPerDay?: number;
};

export const laterOf = (a: Date, b: Date) => new Date(Math.max(a.getTime(), b.getTime()));

export const dayOf = (at: Date) => at.toISOString().slice(0, 10);

function createDailyCap(max: number) {
  let day = '';
  let keys = new Set<string>();

  return (key: string) => {
    const today = dayOf(new Date());
    if (today !== day) {
      day = today;
      keys = new Set();
    }
    if (!keys.has(key) && keys.size >= max) return false;
    keys.add(key);
    return true;
  };
}

export function createTally<Total>({ keyOf, combine, save, maxPerDay }: TallyOptions<Total>) {
  const isAllowed = maxPerDay ? createDailyCap(maxPerDay) : () => true;
  let totals = new Map<string, Total>();

  function add(total: Total) {
    const key = keyOf(total);
    const existing = totals.get(key);
    if (existing) return void totals.set(key, combine(existing, total));
    if (totals.size < MAX_TOTALS && isAllowed(key)) totals.set(key, total);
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
