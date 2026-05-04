/** Normalize API `split_type` strings into UI modes. */
export function normalizeSplitType(splitType) {
  const s = String(splitType ?? "").toLowerCase();
  if (s.includes("percent")) return "percentage";
  if (s.includes("exact")) return "exact";
  return "equal";
}

export function isPercentageSplit(splitType) {
  return normalizeSplitType(splitType) === "percentage";
}

export function isExactSplit(splitType) {
  return normalizeSplitType(splitType) === "exact";
}

export function isEqualSplit(splitType) {
  return normalizeSplitType(splitType) === "equal";
}
