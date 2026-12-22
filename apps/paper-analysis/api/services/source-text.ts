import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { load } from "cheerio";
import { MAX_SOURCE_CHARS } from "@contracts/orbits";

export interface ExtractedSource {
  title: string;
  text: string;
  locator: string;
  truncated: boolean;
  charCount: number;
}

export function cleanSourceText(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\t\f\v ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function capSourceText(value: string): { text: string; truncated: boolean; charCount: number } {
  const text = cleanSourceText(value);
  return {
    text: text.slice(0, MAX_SOURCE_CHARS),
    truncated: text.length > MAX_SOURCE_CHARS,
    charCount: text.length,
  };
}

function prepareTextOnlyPdfEnvironment(): void {
  // PDF.js initializes these constructors even when the application only calls
  // getText(). Supplying the small text-only surface keeps the optional native
  // canvas renderer out of the production startup path. ORBITS does not expose
  // PDF rendering or screenshots.
  const globals = globalThis as unknown as Record<string, unknown>;
  globals.DOMMatrix ??= class {
    a = 1; b = 0; c = 0; d = 1; e = 0; f = 0;
    readonly is2D = true;
    readonly isIdentity = true;
  };
  globals.ImageData ??= class {
    constructor(..._args: unknown[]) { /* Rendering is intentionally unsupported. */ }
  };
  globals.Path2D ??= class {
    constructor(..._args: unknown[]) { /* Rendering is intentionally unsupported. */ }
  };
}

export async function parsePdfBuffer(data: Buffer, title: string, locator: string): Promise<ExtractedSource> {
  prepareTextOnlyPdfEnvironment();
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: new Uint8Array(data) });
  try {
    const result = await parser.getText();
    const capped = capSourceText(result.text);
    if (capped.text.length < 40) throw new Error("This PDF did not expose enough selectable text. Try an OCR version or paste the text.");
    return { title, locator, ...capped };
  } finally {
    await parser.destroy();
  }
}

function isPrivateAddress(address: string): boolean {
  const ip = address.toLowerCase().split("%")[0];
  if (ip === "::1" || ip === "::" || ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("fe8") || ip.startsWith("fe9") || ip.startsWith("fea") || ip.startsWith("feb")) return true;
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)?.[1];
  const ipv4 = mapped ?? ip;
  if (!isIP(ipv4) || !ipv4.includes(".")) return false;
  const parts = ipv4.split(".").map(Number);
  const [a, b] = parts;
  return (
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 192 && b === 0 && parts[2] === 2) ||
    (a === 198 && (b === 18 || b === 19 || b === 51)) ||
    (a === 203 && b === 0 && parts[2] === 113)
  );
}

async function validatePublicUrl(raw: string): Promise<URL> {
  const url = new URL(raw);
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only http:// and https:// sources are supported.");
  if (url.username || url.password) throw new Error("URLs containing credentials are not accepted.");
  if (url.port && !["80", "443"].includes(url.port)) throw new Error("Only standard web ports are supported.");
  const hostname = url.hostname.toLowerCase();
  if (hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local")) {
    throw new Error("Local and private-network URLs are not accessible.");
  }
  const addresses = isIP(hostname) ? [{ address: hostname }] : await lookup(hostname, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(({ address }) => isPrivateAddress(address))) {
    throw new Error("Local and private-network URLs are not accessible.");
  }
  return url;
}

async function readLimited(response: Response, maxBytes = 12 * 1024 * 1024): Promise<Buffer> {
  const declared = Number(response.headers.get("content-length") || 0);
  if (declared > maxBytes) throw new Error("The source is larger than the 12 MB import limit.");
  if (!response.body) throw new Error("The source returned an empty response.");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new Error("The source is larger than the 12 MB import limit.");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
}

function extractHtml(html: string, locator: string): ExtractedSource {
  const $ = load(html);
  $("script, style, noscript, svg, iframe, form, nav, footer").remove();
  const title = cleanSourceText(
    $("meta[property='og:title']").attr("content") || $("h1").first().text() || $("title").first().text() || locator,
  ).slice(0, 240);
  let root = $("article").first();
  if (cleanSourceText(root.text()).length < 500) root = $("main").first();
  if (cleanSourceText(root.text()).length < 500) root = $("body");
  root.find("p, li, blockquote, h1, h2, h3, h4, h5, h6, tr, br").each((_, element) => {
    $(element).append("\n");
  });
  const capped = capSourceText(root.text());
  if (capped.text.length < 120) throw new Error("The page did not expose enough readable text. Paste the article text instead.");
  return { title: title || "Web source", locator, ...capped };
}

export async function fetchWebSource(rawUrl: string): Promise<ExtractedSource> {
  let url = await validatePublicUrl(rawUrl);
  for (let redirects = 0; redirects < 5; redirects += 1) {
    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(25_000),
      headers: {
        "user-agent": "ORBITS-Research-Studio/1.0 (+source analysis)",
        accept: "text/html, text/plain, text/markdown, application/pdf",
      },
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      if (!location) throw new Error("The source returned a redirect without a destination.");
      url = await validatePublicUrl(new URL(location, url).toString());
      continue;
    }
    if (!response.ok) throw new Error(`The source returned HTTP ${response.status}.`);
    const data = await readLimited(response);
    const contentType = response.headers.get("content-type")?.toLowerCase() || "";
    if (contentType.includes("application/pdf") || url.pathname.toLowerCase().endsWith(".pdf")) {
      return parsePdfBuffer(data, url.pathname.split("/").pop() || "PDF source", url.toString());
    }
    const text = new TextDecoder("utf-8").decode(data);
    if (contentType.includes("html") || /<!doctype html|<html[\s>]/i.test(text.slice(0, 1000))) {
      return extractHtml(text, url.toString());
    }
    const capped = capSourceText(text);
    if (capped.text.length < 120) throw new Error("The source did not contain enough readable text.");
    return {
      title: cleanSourceText(url.pathname.split("/").pop() || url.hostname).slice(0, 240),
      locator: url.toString(),
      ...capped,
    };
  }
  throw new Error("The source redirected too many times.");
}
