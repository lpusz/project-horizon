const number = new Intl.NumberFormat('pl-PL');
const oneDecimal = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 1 });

export function formatAmount(value: number): string {
  return number.format(value);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${oneDecimal.format(bytes / 1024)} KB`;
  return `${oneDecimal.format(bytes / (1024 * 1024))} MB`;
}
