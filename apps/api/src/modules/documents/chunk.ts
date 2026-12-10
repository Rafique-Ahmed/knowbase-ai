export type ChunkOptions = {
  targetSize?: number;
  overlap?: number;
};

const DEFAULT_TARGET = 2000;
const DEFAULT_OVERLAP = 200;

/**
 * Split text into overlapping chunks.
 *
 * - Empty/whitespace input returns an empty array.
 * - Text <= targetSize returns one chunk.
 * - Longer text is split at paragraph boundaries when possible, then sentence,
 *   then word, then hard character boundary.
 * - Each chunk is roughly targetSize chars (may be shorter if a natural break
 *   was found earlier). Consecutive chunks overlap by ~overlap chars.
 */
export function chunkText(text: string, options: ChunkOptions = {}): string[] {
  const targetSize = options.targetSize ?? DEFAULT_TARGET;
  const overlap = options.overlap ?? DEFAULT_OVERLAP;

  if (!text) return [];
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (normalized.length === 0) return [];
  if (normalized.length <= targetSize) return [normalized];

  const chunks: string[] = [];
  let pos = 0;

  while (pos < normalized.length) {
    const end = Math.min(pos + targetSize, normalized.length);

    if (end >= normalized.length) {
      const tail = normalized.slice(pos).trim();
      if (tail.length > 0) chunks.push(tail);
      break;
    }

    // Prefer a break in the last ~2*overlap chars before `end`
    const searchFrom = Math.max(pos + targetSize - overlap * 2, pos + 1);
    let breakAt = normalized.lastIndexOf("\n\n", end);
    if (breakAt < searchFrom) {
      breakAt = Math.max(
        normalized.lastIndexOf(". ", end),
        normalized.lastIndexOf("! ", end),
        normalized.lastIndexOf("? ", end)
      );
    }
    if (breakAt < searchFrom) {
      breakAt = normalized.lastIndexOf(" ", end);
    }
    if (breakAt < searchFrom) {
      breakAt = end;
    }

    const slice = normalized.slice(pos, breakAt).trim();
    if (slice.length > 0) chunks.push(slice);

    const nextPos = breakAt - overlap;
    pos = nextPos > pos ? nextPos : breakAt;
  }

  return chunks;
}