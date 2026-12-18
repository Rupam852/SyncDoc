export type BulletListStyle = 'disc' | 'circle' | 'square';
export type OrderedListStyle =
  | 'decimal'
  | 'lower-alpha'
  | 'upper-alpha'
  | 'lower-roman'
  | 'upper-roman';
export type ListStyle = BulletListStyle | OrderedListStyle;

function toAlpha(num: number, upper: boolean): string {
  let n = Math.max(1, Math.floor(num));
  let res = '';
  while (n > 0) {
    n -= 1;
    res = String.fromCharCode((upper ? 65 : 97) + (n % 26)) + res;
    n = Math.floor(n / 26);
  }
  return res;
}

function toRoman(num: number, upper: boolean): string {
  const n = Math.max(1, Math.min(3999, Math.floor(num)));
  const numerals: Array<[number, string]> = [
    [1000, 'm'],
    [900, 'cm'],
    [500, 'd'],
    [400, 'cd'],
    [100, 'c'],
    [90, 'xc'],
    [50, 'l'],
    [40, 'xl'],
    [10, 'x'],
    [9, 'ix'],
    [5, 'v'],
    [4, 'iv'],
    [1, 'i'],
  ];
  let rem = n;
  let res = '';
  for (const [val, sym] of numerals) {
    while (rem >= val) {
      res += sym;
      rem -= val;
    }
  }
  return upper ? res.toUpperCase() : res;
}

/** Format an ordered list marker (e.g. 1., a., A., i., I.) based on listStyle. */
export function formatOrderedMarker(num: number, style?: string): string {
  switch (style) {
    case 'lower-alpha':
      return `${toAlpha(num, false)}.`;
    case 'upper-alpha':
      return `${toAlpha(num, true)}.`;
    case 'lower-roman':
      return `${toRoman(num, false)}.`;
    case 'upper-roman':
      return `${toRoman(num, true)}.`;
    case 'decimal':
    default:
      return `${num}.`;
  }
}

// List Markers: formats decimal, alpha, and Roman numeral list prefixes.
