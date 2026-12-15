export const BANGLADESH_DIVISIONS = [
  "Dhaka",
  "Chattogram",
  "Rajshahi",
  "Khulna",
  "Barishal",
  "Sylhet",
  "Rangpur",
  "Mymensingh",
] as const;

export type BangladeshDivision = (typeof BANGLADESH_DIVISIONS)[number];

export function isBangladeshDivision(value: string): value is BangladeshDivision {
  return (BANGLADESH_DIVISIONS as readonly string[]).includes(value);
}
