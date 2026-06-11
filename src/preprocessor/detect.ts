export const THAI_UNICODE_RANGE = {
  start: 0x0E00,
  end: 0x0E7F,
} as const;

const THAI_CHARACTER_REGEX = /[\u0E00-\u0E7F]/u;

export function isThai(text: string): boolean {
  return THAI_CHARACTER_REGEX.test(text);
}

export function thaiCharRatio(text: string): number {
  if (text.length === 0) {
    return 0;
  }

  let thaiCount = 0;
  let totalCount = 0;

  for (const char of text) {
    totalCount += 1;
    const codePoint = char.codePointAt(0);

    if (
      codePoint !== undefined &&
      codePoint >= THAI_UNICODE_RANGE.start &&
      codePoint <= THAI_UNICODE_RANGE.end
    ) {
      thaiCount += 1;
    }
  }

  return thaiCount / totalCount;
}
