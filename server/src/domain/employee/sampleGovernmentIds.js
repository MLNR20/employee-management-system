import { GOVERNMENT_IDS, normalizeGovernmentId } from "./governmentIds.js";

// Made-up government ID numbers for demo data. They start with 99 so they are recognisably samples.
const PREFIX = "99";

const randomDigit = () => Math.floor(Math.random() * 10);

/** The sample numbers for whichever of the employee's government IDs are blank; {} when none is. */
export function missingGovernmentIds(employee, digit = randomDigit) {
  const missing = Object.entries(GOVERNMENT_IDS).filter(([field]) => normalizeGovernmentId(employee[field]) === "");
  return Object.fromEntries(
    missing.map(([field, { lengths }]) => {
      const rest = Array.from({ length: Math.max(...lengths) - PREFIX.length }, () => digit());
      return [field, PREFIX + rest.join("")];
    })
  );
}
