// Full A-Z crisp 5x7 bitmap font for spelling stand & city names directly in stadium seats
const GLYPHS: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  ' ': ['000', '000', '000', '000', '000', '000', '000'],
};

/**
 * Checks whether a seat at (row, col) inside a section of (rows, cols)
 * falls on an illuminated/contrasting letter pixel.
 */
export function isLetterPixel(
  text: string | undefined,
  row: number,
  col: number,
  rows: number,
  cols: number,
): boolean {
  if (!text) return false;
  const upper = text.toUpperCase();
  const charWidths = [...upper].map((ch) => GLYPHS[ch]?.[0].length ?? 5);
  const totalWidth = charWidths.reduce((a, b) => a + b, 0) + Math.max(0, upper.length - 1);
  const glyphHeight = 7;

  if (totalWidth > cols || glyphHeight > rows) return false;

  const startRow = Math.floor((rows - glyphHeight) / 2);
  const startCol = Math.floor((cols - totalWidth) / 2);

  const localRow = glyphHeight - 1 - (row - startRow);
  if (localRow < 0 || localRow >= glyphHeight) return false;

  let cursor = startCol;
  for (let i = 0; i < upper.length; i++) {
    const ch = upper[i];
    const glyph = GLYPHS[ch];
    const w = charWidths[i];
    if (glyph && col >= cursor && col < cursor + w) {
      return glyph[localRow][col - cursor] === '1';
    }
    cursor += w + 1;
  }
  return false;
}
