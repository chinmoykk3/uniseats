// 5x7 crisp bitmap font for spelling stand names directly in stadium seats
const GLYPHS: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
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
  const charWidths = [...upper].map((ch) => (GLYPHS[ch]?.[0].length ?? 5));
  const totalWidth = charWidths.reduce((a, b) => a + b, 0) + Math.max(0, upper.length - 1);
  const glyphHeight = 7;

  if (totalWidth > cols || glyphHeight > rows) return false;

  const startRow = Math.floor((rows - glyphHeight) / 2);
  const startCol = Math.floor((cols - totalWidth) / 2);

  // Flip vertically so upper rows render top of letters when viewed from pitch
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
