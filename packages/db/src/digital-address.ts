export const DIGITAL_ADDRESS = /^([A-Z][A-Z0-9])(?:-?([A-Z]))?-?(\d{3,5})-?(\d{4})$/i;

export function normalizeDigitalAddress(value: string | undefined): string | undefined {
  const match = value?.trim().toUpperCase().match(DIGITAL_ADDRESS);
  return match ? `${match[1]}${match[2] ?? ''}-${match[3]}-${match[4]}` : undefined;
}
