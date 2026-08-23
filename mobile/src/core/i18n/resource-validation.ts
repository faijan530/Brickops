export interface TranslationTree {
  readonly [key: string]: string | TranslationTree;
}

export function flattenTranslationKeys(tree: TranslationTree, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [key, value] of Object.entries(tree)) {
    const next = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') keys.push(next);
    else keys.push(...flattenTranslationKeys(value, next));
  }
  return keys.sort();
}

export function haveSameTranslationKeys(
  resources: Readonly<Record<string, TranslationTree>>,
  referenceLocale: string
): boolean {
  const reference = resources[referenceLocale];
  if (!reference) return false;
  const expected = flattenTranslationKeys(reference);
  return Object.values(resources).every((resource) => {
    const actual = flattenTranslationKeys(resource);
    return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
  });
}
