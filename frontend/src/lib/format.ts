export function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}

export function titleCase(value: string): string {
  return value
    .replaceAll("-", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
