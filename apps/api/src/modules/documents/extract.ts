import { createRequire } from "node:module";

const pdfRequire = createRequire(import.meta.url);

interface PdfParseResult {
  text: string;
  numpages: number;
  numrender: number;
  info: Record<string, unknown>;
  metadata: unknown;
  version: string;
}

type PdfParseFn = (
  buffer: Buffer,
  options?: Record<string, unknown>
) => Promise<PdfParseResult>;

// pdf-parse's export shape varies:
//   pdf-parse@1.1.1:           module.exports = PDFParse (function)
//   pdf-parse@2.x (some forks): module.exports = { default: PDFParse }
//   ESM-wrapped CJS:           module.exports = { PDFParse: PDFParse }
// Handle all three.
function resolvePdfParse(): PdfParseFn {
  const mod = pdfRequire("pdf-parse") as unknown;
  if (typeof mod === "function") return mod as PdfParseFn;
  const obj = mod as { default?: unknown; PDFParse?: unknown };
  if (typeof obj?.default === "function") return obj.default as PdfParseFn;
  if (typeof obj?.PDFParse === "function") return obj.PDFParse as PdfParseFn;
  throw new Error(
    `pdf-parse export shape unrecognised. typeof=${typeof mod}, keys=${
      mod && typeof mod === "object" ? JSON.stringify(Object.keys(mod)) : "n/a"
    }`
  );
}

const pdfParse = resolvePdfParse();

export type ExtractionResult = {
  text: string;
  pageCount: number;
};

export async function extractPdfText(buffer: Buffer): Promise<ExtractionResult> {
  try {
    // { max: 0 } disables page image rendering — avoids canvas dependency in Node
    const result = await pdfParse(buffer, { max: 0 });
    process.stderr.write(
      `[pdf-parse] OK: text=${result.text?.length ?? 0} chars, pages=${result.numpages ?? 0}\n`
    );
    return {
      text: result.text ?? "",
      pageCount: result.numpages ?? 0,
    };
  } catch (err) {
    process.stderr.write(
      `[pdf-parse] ERROR: ${err instanceof Error ? err.message : String(err)}\n`
    );
    if (err instanceof Error && err.stack) {
      process.stderr.write(`${err.stack}\n`);
    }
    throw err;
  }
}