export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isNonEmptyString);
}

function isUnique(values: string[]): boolean {
  return new Set(values).size === values.length;
}

export function validatePublish(body: unknown): body is {
  articles: Array<Record<string, unknown> & { id: string }>;
  activeIds?: string[];
} {
  if (!isRecord(body) || !Array.isArray(body.articles)) return false;
  if (!body.articles.every((a) => isRecord(a) && isNonEmptyString(a.id))) return false;
  const ids = body.articles.map((a) => a.id as string);
  if (!isUnique(ids)) return false;
  const activeIds = body.activeIds;
  if (activeIds !== undefined && (!isStringList(activeIds) ||
      !ids.every((id) => activeIds.includes(id)))) return false;
  return true;
}
