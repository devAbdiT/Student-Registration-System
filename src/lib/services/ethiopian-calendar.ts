/**
 * Formats timestamps in Africa/Addis_Ababa time with optional Ethiopian
 * calendar display using the browser/Node built-in Intl API (zero extra bundle size).
 */
export function formatDateWithEthiopianOption(
  date: Date,
  options: { showEthiopian?: boolean; locale?: string } = {}
): string {
  const gregorian = new Intl.DateTimeFormat(options.locale || "en-GB", {
    timeZone: "Africa/Addis_Ababa",
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);

  if (!options.showEthiopian) {
    return `${gregorian} EAT`;
  }

  const ethiopian = new Intl.DateTimeFormat("en-ET", {
    timeZone: "Africa/Addis_Ababa",
    calendar: "ethiopic",
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(date);

  return `${gregorian} EAT (${ethiopian})`;
}
