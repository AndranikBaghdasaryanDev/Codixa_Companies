type ClassValue = string | number | bigint | boolean | null | undefined;

/**
 * Joins class names, dropping every falsy value. The parameter type is wide
 * enough for `someReactNode && 'class'`, where the left side may be `0` or `''`
 * rather than a boolean.
 */
export function cn(...values: ClassValue[]): string {
  return values.filter((value): value is string => typeof value === 'string' && value.length > 0).join(' ');
}
