type Facts = Record<string, unknown>;

const KINDS: Record<string, string> = {
  flush: 'Flush',
  pitlatrine: 'Pit latrine',
  KVIP: 'KVIP',
  VIP_Latrine: 'VIP latrine',
};

function costOf(fee: unknown) {
  if (!fee) return undefined;

  return fee === 'no' ? 'Free' : 'Paid';
}

export function toiletFacts(facts: Facts): string[] {
  return [
    KINDS[String(facts['toilets:disposal'])],
    facts['toilets:handwashing'] === 'yes' && 'Handwashing',
    costOf(facts.fee),
    facts.wheelchair === 'yes' && 'Wheelchair access',
  ].filter((fact): fact is string => !!fact);
}
