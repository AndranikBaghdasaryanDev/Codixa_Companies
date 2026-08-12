/**
 * Slug generation that survives Armenian company names.
 *
 * The dataset contains names like `ԱՅԹԻ365`, `Զանգի`, `Раф` and
 * `(3S) Smart Solutions System LLC`. A naive `[^a-z0-9]` strip turns the first
 * one into `365` and some into an empty string, which would collide across
 * unrelated companies. So we transliterate first, then strip.
 */

const ARMENIAN_TRANSLITERATION: Record<string, string> = {
  ա: 'a', բ: 'b', գ: 'g', դ: 'd', ե: 'e', զ: 'z', է: 'e', ը: 'y', թ: 't',
  ժ: 'zh', ի: 'i', լ: 'l', խ: 'kh', ծ: 'ts', կ: 'k', հ: 'h', ձ: 'dz',
  ղ: 'gh', ճ: 'ch', մ: 'm', յ: 'y', ն: 'n', շ: 'sh', ո: 'o', չ: 'ch',
  պ: 'p', ջ: 'j', ռ: 'r', ս: 's', վ: 'v', տ: 't', ր: 'r', ց: 'ts',
  ւ: 'w', փ: 'p', ք: 'q', օ: 'o', ֆ: 'f', և: 'ev',
};

const CYRILLIC_TRANSLITERATION: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z',
  и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
  с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh',
  щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

export function transliterate(input: string): string {
  let out = '';
  for (const char of input.toLowerCase()) {
    out += ARMENIAN_TRANSLITERATION[char] ?? CYRILLIC_TRANSLITERATION[char] ?? char;
  }
  return out;
}

export function slugify(input: string): string {
  const slug = transliterate(input)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
  return slug;
}

/**
 * `normalizedName` is the deduplication key. It is deliberately more aggressive
 * than the slug: it drops legal suffixes and the "Armenia" branch marker so
 * `Yandex` and `Yandex Armenia` collapse onto the same key, which is what the
 * audit found in the dataset (`Ucom` at rows 51 and 1592).
 */
const LEGAL_SUFFIXES = [
  'llc', 'ltd', 'inc', 'cjsc', 'ojsc', 'jsc', 'sp', 'co', 'corp', 'gmbh',
  'ou', 'plc', 'lp', 'ltd\\.', 'company',
];

export function normalizeName(input: string): string {
  let value = transliterate(input)
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  value = value
    .split(' ')
    .filter((word) => word.length > 0 && !LEGAL_SUFFIXES.includes(word))
    .join(' ');

  return value.replace(/\s+/g, ' ').trim();
}

/** Dedup key that also ignores the `Armenia` branch suffix. */
export function dedupeKey(input: string): string {
  return normalizeName(input).replace(/\b(armenia|armenian|am)\b/g, '').replace(/\s+/g, ' ').trim();
}

export function uniqueSlug(base: string, taken: Set<string>): string {
  const clean = base || 'company';
  if (!taken.has(clean)) {
    taken.add(clean);
    return clean;
  }
  let counter = 2;
  while (taken.has(`${clean}-${counter}`)) counter += 1;
  const result = `${clean}-${counter}`;
  taken.add(result);
  return result;
}
