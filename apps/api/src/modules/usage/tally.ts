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
  let inFlight = 0;
  let lastFlush = Promise.resolve();

  function merge(key: string, total: Total) {
    const existing = totals.get(key);
    totals.set(key, existing ? combine(existing, total) : total);
  }

  function add(total: Total) {
    const key = keyOf(total);
    const hasRoom = totals.size + inFlight < MAX_TOTALS;
    if (totals.has(key) || (hasRoom && isAllowed(key))) merge(key, total);
  }

  async function saveTotals() {
    if (totals.size === 0) return;
    const saving = [...totals.values()];
    totals = new Map();
    inFlight = saving.length;

    try {
      await save(saving);
    } catch (error) {
      for (const total of saving) merge(keyOf(total), total);
      throw error;
    } finally {
      inFlight = 0;
    }
  }

  function flush(): Promise<void> {
    lastFlush = lastFlush.catch(() => {}).then(saveTotals);
    return lastFlush;
  }

  return { add, flush };
}
