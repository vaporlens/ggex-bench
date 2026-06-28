import { chromium, type BrowserContext, type Page } from "patchright";
import { z } from "zod";

const summaryEntrySchema = z.object({
  gameName: z.string(),
  reviewUrl: z.string().url(),
  txtFile: z.string().min(1),
  characterCount: z.number().optional(),
  wordCount: z.number().optional(),
});

const summarySchema = z.array(summaryEntrySchema);

type SummaryEntry = z.infer<typeof summaryEntrySchema>;

interface CliOptions {
  summaryFile: string;
  dataDir: string;
  onlyIds: Set<string>;
  limit: number | undefined;
  dryRun: boolean;
}

interface ExtractedArticle {
  title: string;
  text: string;
  rawText?: string;
  source: "browser" | "html" | "jina";
}

interface BrowserExtractResult {
  title: string;
  text: string;
  rawText: string;
}

interface DownloadResult {
  id: string;
  url: string;
  outputFile: string;
  source: "browser" | "html" | "jina";
  characterCount: number;
  wordCount: number;
  expectedCharacterCount: number | undefined;
  expectedWordCount: number | undefined;
  similarity: number | undefined;
}

const DEFAULT_SUMMARY_FILE = "data/summary.json";
const DEFAULT_DATA_DIR = "data";
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function parseCliOptions(args: string[]): CliOptions {
  const onlyIds = new Set<string>();
  let summaryFile = DEFAULT_SUMMARY_FILE;
  let dataDir = DEFAULT_DATA_DIR;
  let limit: number | undefined;
  let dryRun = false;

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];

    if (arg === "--summary") {
      summaryFile = requireNextArg(args, index, arg);
      index += 1;
      continue;
    }

    if (arg === "--data-dir") {
      dataDir = requireNextArg(args, index, arg);
      index += 1;
      continue;
    }

    if (arg === "--only") {
      const value = requireNextArg(args, index, arg);
      for (const id of value.split(",")) {
        const trimmed = id.trim();
        if (trimmed) onlyIds.add(trimmed);
      }
      index += 1;
      continue;
    }

    if (arg === "--limit") {
      const value = Number.parseInt(requireNextArg(args, index, arg), 10);
      if (!Number.isFinite(value) || value < 1) {
        throw new Error("--limit must be a positive integer");
      }
      limit = value;
      index += 1;
      continue;
    }

    if (arg === "--dry-run") {
      dryRun = true;
      continue;
    }

    if (arg === "--help" || arg === "-h") {
      printUsage();
      process.exit(0);
    }

    throw new Error(`Unknown argument: ${arg}`);
  }

  return { summaryFile, dataDir, onlyIds, limit, dryRun };
}

function requireNextArg(args: string[], index: number, arg: string): string {
  const value = args[index + 1];
  if (!value) throw new Error(`${arg} requires a value`);
  return value;
}

function printUsage(): void {
  console.log(`Usage: bun src/download-article-texts.ts [options]

Reads review URLs from data/summary.json and writes extracted article text to
{data-dir}/{id}.txt, where id is the existing txtFile name without .txt.

Options:
  --summary <path>      Summary JSON file (default: data/summary.json)
  --data-dir <path>     Directory for input/output txt files (default: data)
  --only <id,id>        Only process selected ids
  --limit <count>       Process at most this many entries
  --dry-run             Print planned work without writing files
  --help                Show this help`);
}

function idFromTxtFile(txtFile: string): string {
  return txtFile.endsWith(".txt") ? txtFile.slice(0, -4) : txtFile;
}

async function readSummary(summaryFile: string): Promise<SummaryEntry[]> {
  const parsed: z.infer<typeof summarySchema> = summarySchema.parse(await Bun.file(summaryFile).json());
  return parsed;
}

function selectEntries(entries: SummaryEntry[], options: CliOptions): SummaryEntry[] {
  const selected = options.onlyIds.size
    ? entries.filter((entry) => options.onlyIds.has(idFromTxtFile(entry.txtFile)))
    : entries;

  if (options.limit === undefined) return selected;
  return selected.slice(0, options.limit);
}

async function createContext(): Promise<BrowserContext> {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: USER_AGENT,
    viewport: { width: 1280, height: 900 },
    locale: "en-US",
  });

  return context;
}

async function extractWithBrowser(context: BrowserContext, url: string): Promise<ExtractedArticle> {
  const page = await context.newPage();
  page.setDefaultNavigationTimeout(45_000);
  page.setDefaultTimeout(15_000);

  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await acceptCommonConsent(page);
    await page.waitForLoadState("networkidle", { timeout: 8_000 }).catch(() => undefined);
    await page
      .locator(
        [
          "[class*='post-content' i]",
          "[class*='entry-content' i]",
          "[class*='field--name-body' i]",
          "[class*='gi5-body' i]",
          "[class*='article-body' i]",
          "[class*='article-content' i]",
          "[class*='review-content' i]",
          "[class*='body-content' i]",
          "#article-body",
          "#article-content",
        ].join(","),
      )
      .first()
      .waitFor({ state: "attached", timeout: 5_000 })
      .catch(() => undefined);

    const result = await page.evaluate<BrowserExtractResult>(() => {
      const SKIP_SELECTOR = [
        "script",
        "style",
        "noscript",
        "svg",
        "iframe",
        "form",
        "input",
        "button",
        "select",
        "textarea",
        "nav",
        "footer",
        "aside",
        "[aria-modal='true']",
        "[role='dialog']",
        "[class*='advert' i]",
        "[id*='advert' i]",
        "[class*='cookie' i]",
        "[id*='cookie' i]",
        "[class*='newsletter' i]",
        "[id*='newsletter' i]",
        "[class*='share' i]",
        "[id*='share' i]",
        "[class*='social' i]",
        "[class*='follow' i]",
        "[class*='login' i]",
        "[class*='signin' i]",
        "[class*='sign-in' i]",
        "[class*='account' i]",
        "[class*='bookmark' i]",
        "[class*='comment' i]",
        "[id*='comment' i]",
        "[class*='related' i]",
        "[class*='recirc' i]",
        "[class*='cky' i]",
        "[id*='cky' i]",
        "[class*='privacy' i]",
        "[id*='privacy' i]",
      ].join(",");

      const PREFERRED_BODY_SELECTOR = [
        "[class*='post-content' i]",
        "[class*='entry-content' i]",
        "[class*='field--name-body' i]",
        "[class*='gi5-body' i]",
        "[class*='article-body' i]",
        "[class*='article__body' i]",
        "[class*='article-content' i]",
        "[class*='article__content' i]",
        "[class*='review-content' i]",
        "[class*='review__content' i]",
        "[class*='body-content' i]",
        "#article-body",
        "#article-content",
      ].join(",");

      const CANDIDATE_SELECTORS = [
        "article",
        "main article",
        "main",
        "[role='main']",
        "[class*='article-body' i]",
        "[class*='article__body' i]",
        "[class*='article-content' i]",
        "[class*='article__content' i]",
        "[class*='entry-content' i]",
        "[class*='post-content' i]",
        "[class*='review-content' i]",
        "[class*='review__content' i]",
        "[class*='body-content' i]",
        "[class*='field--name-body' i]",
        "[class*='gi5-body' i]",
        "#article-body",
        "#article-content",
      ];

      function normalizeText(value: string): string {
        return value.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
      }

      function shouldSkipElement(element: Element): boolean {
        if (element.matches(SKIP_SELECTOR)) return true;

        const ariaHidden = element.getAttribute("aria-hidden");
        if (ariaHidden === "true") return true;

        const style = window.getComputedStyle(element);
        return style.display === "none" || style.visibility === "hidden";
      }

      function textLength(element: Element): number {
        return normalizeText(element.textContent ?? "").length;
      }

      function linkDensity(element: Element): number {
        const totalLength = textLength(element);
        if (totalLength === 0) return 1;
        const linkLength = Array.from(element.querySelectorAll("a")).reduce(
          (sum, link) => sum + textLength(link),
          0,
        );
        return linkLength / totalLength;
      }

      function scoreCandidate(element: Element): number {
        if (shouldSkipElement(element)) return 0;
        const blocks = Array.from(element.querySelectorAll("p, li, blockquote"));
        const usefulBlocks = blocks.filter((block) => textLength(block) >= 60).length;
        const length = textLength(element);
        const preferredBodyBonus = element.matches(PREFERRED_BODY_SELECTOR) && length >= 500 && usefulBlocks >= 2 ? 100_000 : 0;
        return preferredBodyBonus + length * Math.max(0.05, 1 - linkDensity(element)) + usefulBlocks * 250;
      }

      function findBestContainer(): Element {
        const candidates = new Set<Element>();
        for (const selector of CANDIDATE_SELECTORS) {
          for (const element of document.querySelectorAll(selector)) candidates.add(element);
        }
        candidates.add(document.body);

        let best: Element = document.body;
        let bestScore = 0;
        for (const candidate of candidates) {
          const score = scoreCandidate(candidate);
          if (score > bestScore) {
            best = candidate;
            bestScore = score;
          }
        }

        return best;
      }

      function isNestedInSelectedBlock(element: Element): boolean {
        const selectedBlockParent = element.parentElement?.closest("h1,h2,h3,h4,p,li,blockquote,figcaption,pre");
        return selectedBlockParent !== null;
      }

      function cleanLine(value: string): string {
        return value.replace(/^BY\s+(.+)$/i, (_, name: string) => {
          const titleName = name
            .toLowerCase()
            .split(/\s+/)
            .map((part) => (part ? `${part[0]?.toUpperCase() ?? ""}${part.slice(1)}` : part))
            .join(" ");
          return `By ${titleName}`;
        });
      }

      function shouldKeepLine(value: string): boolean {
        if (value.length < 2) return false;
        if (/^(accept cookies|manage cookies?|privacy policy|terms of (use|service)|subscribe to|sign up to|all rights reserved|advertisement|please enable javascript|skip to main content|follow us on|share this story|read more|see comments|if you click on a link and make a purchase|join for free|now playing|sign in now|newsletter|bookmark|username or email|remember me|free account|please login|public display name|add us on|shop your favorite|why you can trust)\b/i.test(value)) return false;
        if (/^home\s+reviews\b/i.test(value)) return false;
        if (/^\d+\s+comments?$/i.test(value)) return false;
        if (/^(follow|followed|like|threads|share|more action)$/i.test(value)) return false;
        if (/^follow\s+[a-z0-9]/i.test(value)) return false;
        if (/^(menu|close|search|share|sign in|login|guest|keywords|ethics|terms of service)$/i.test(value)) return false;
        if (/\bsubmenu$/i.test(value)) return false;
        if (/^updated:/i.test(value)) return false;
        if (/\bavatar$/i.test(value)) return false;
        if (/\bvideo review$/i.test(value)) return false;
        if (/^(image \d+:|screenshot by|\(?image credit:)/i.test(value)) return false;
        if (/\.(jpe?g|png|webp|gif)\b/i.test(value)) return false;
        if (/^(pros|cons|the good|the bad|good stuff|bad stuff|excellent)$/i.test(value)) return false;
        if (/^[+-]\s+/.test(value)) return false;
        if (/^[^a-z]{6,50}$/.test(value)) return false;
        return true;
      }

      function isStopLine(value: string): boolean {
        return /^(read this next|more like this|related|latest|comments|recommends|in this article|more reviews|about the author|about the authors)/i.test(value);
      }

      function uniqueLines(values: string[]): string[] {
        const seen = new Set<string>();
        const unique: string[] = [];
        for (const value of values) {
          const key = value.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          unique.push(value);
        }
        return unique;
      }

      function lineFromElement(element: Element): string {
        if (element instanceof HTMLImageElement) return normalizeText(element.alt);
        return normalizeText((element as HTMLElement).innerText || element.textContent || "");
      }

      const container = findBestContainer();
      const blockElements = Array.from(
        container.querySelectorAll("h1,h2,h3,h4,p,li,blockquote,figcaption,pre,img[alt]"),
      ).filter((element) => !isNestedInSelectedBlock(element));

      const bodyLines: string[] = [];
      for (const element of blockElements) {
        if (element.closest(SKIP_SELECTOR) || shouldSkipElement(element)) continue;
        const line = cleanLine(lineFromElement(element));
        if (!shouldKeepLine(line)) continue;
        if (isStopLine(line)) {
          if (bodyLines.some((bodyLine) => bodyLine.length >= 80)) break;
          continue;
        }
        if (bodyLines[bodyLines.length - 1] === line) continue;
        bodyLines.push(line);
      }

      const articleRoot =
        container.closest("article") ??
        document.querySelector("article") ??
        container.closest("main") ??
        document.querySelector("main") ??
        container;
      const articleRootLines = ((articleRoot as HTMLElement).innerText || articleRoot.textContent || "")
        .split(/\n+/)
        .map(normalizeText)
        .map(cleanLine)
        .filter(shouldKeepLine);
      const documentLines = ((document.body as HTMLElement | null)?.innerText || document.body?.textContent || "")
        .split(/\n+/)
        .map(normalizeText)
        .map(cleanLine)
        .filter(shouldKeepLine);
      const title = normalizeText(document.querySelector("h1")?.textContent ?? document.title);
      const firstLongBodyLine = bodyLines.find((line) => line.length >= 80) ?? bodyLines[0];
      const firstBodyAnchorLine = bodyLines.find((line, index) => index >= 1 && line.length >= 180) ?? firstLongBodyLine;
      const firstBodyIndex = firstBodyAnchorLine
        ? articleRootLines.findIndex((line) => line === firstBodyAnchorLine)
        : -1;
      const titleIndex = title
        ? documentLines.findIndex((line) => {
            if (line.length < 8) return false;
            const lowerLine = line.toLowerCase();
            const lowerTitle = title.toLowerCase();
            return lowerLine === lowerTitle || lowerLine.includes(lowerTitle) || lowerTitle.includes(lowerLine);
          })
        : -1;
      const documentFirstBodyIndex = firstBodyAnchorLine
        ? documentLines.findIndex((line) => line === firstBodyAnchorLine)
        : -1;
      const articlePreambleLines = firstBodyIndex > 0 ? articleRootLines.slice(Math.max(0, firstBodyIndex - 14), firstBodyIndex) : [];
      const documentPreambleLines = documentFirstBodyIndex > 0
        ? documentLines.slice(Math.max(titleIndex >= 0 ? titleIndex : 0, documentFirstBodyIndex - 18), documentFirstBodyIndex)
        : [];
      const preambleLines = uniqueLines([...articlePreambleLines, ...documentPreambleLines]);

      const lines = uniqueLines([...preambleLines, ...bodyLines]);
      if (title && lines[0] !== title) lines.unshift(title);

      return {
        title,
        text: lines.join("\n\n").trim(),
        rawText: ((document.body as HTMLElement | null)?.innerText || document.body?.textContent || "").trim(),
      };
    });

    const text = result.text.length >= 500 ? result.text : result.rawText;
    if (text.length < 500) {
      throw new Error(`Browser extraction was too short (${result.text.length} chars, raw ${result.rawText.length} chars)`);
    }

    return { title: result.title, text, rawText: result.rawText, source: "browser" };
  } finally {
    await page.close();
  }
}

async function acceptCommonConsent(page: Page): Promise<void> {
  const labels = [
    "Accept All",
    "Accept all",
    "Accept",
    "I Accept",
    "I agree",
    "Agree",
    "Continue",
    "Got it",
    "Reject All",
  ];

  for (const label of labels) {
    const locator = page.getByRole("button", { name: label, exact: true }).first();
    const count = await locator.count().catch(() => 0);
    if (count === 0) continue;
    await locator.click({ timeout: 1_000 }).catch(() => undefined);
    return;
  }
}

async function extractWithHtml(url: string): Promise<ExtractedArticle> {
  const response = await fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
    },
  });

  if (!response.ok) {
    throw new Error(`Fetch failed with HTTP ${response.status}`);
  }

  const html = await response.text();
  const title = decodeHtml(extractFirstMatch(html, /<h1[^>]*>([\s\S]*?)<\/h1>/i) ?? "");
  const headerLines = extractHtmlHeaderLines(html, title);
  const articleHtml = findLikelyArticleHtml(html);
  const lines = Array.from(articleHtml.matchAll(/<(h1|h2|h3|h4|p|li|blockquote|figcaption)[^>]*>([\s\S]*?)<\/\1>/gi))
    .map((match) => htmlToText(match[2] ?? ""))
    .filter((line) => line.length > 1)
    .filter((line, index, allLines) => index === 0 || line !== allLines[index - 1]);

  const articleLines = uniqueTextLines([...headerLines, ...lines]);
  if (title && articleLines[0] !== title) articleLines.unshift(title);

  return { title, text: articleLines.join("\n\n").trim(), source: "html" };
}

async function extractWithJinaReader(url: string): Promise<ExtractedArticle> {
  const readerUrl = `https://r.jina.ai/http://${url}`;
  const response = await fetch(readerUrl, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "text/plain, text/markdown;q=0.9, */*;q=0.8",
    },
  });

  if (!response.ok) {
    throw new Error(`Jina Reader failed with HTTP ${response.status}`);
  }

  const markdown = await response.text();
  const title =
    /^Title:\s*(.+)$/im.exec(markdown)?.[1]?.trim() ??
    /^#\s+(.+)$/m.exec(markdown)?.[1]?.trim() ??
    "";
  const contentStart = markdown.indexOf("Markdown Content:");
  const content = contentStart >= 0 ? markdown.slice(contentStart + "Markdown Content:".length) : markdown;
  let lines = content
    .split(/\n+/)
    .map(markdownLineToText)
    .filter((line) => line.length > 1)
    .filter((line) => !/^(advertisement|read more|view comments|comments)$/i.test(line))
    .filter((line, index, allLines) => index === 0 || line !== allLines[index - 1]);

  if (title) {
    const titleIndexes = lines
      .map((line, index) => (line === title ? index : -1))
      .filter((index) => index >= 0);
    const lastTitleIndex = titleIndexes[titleIndexes.length - 1];
    if (lastTitleIndex !== undefined && lastTitleIndex > 0) {
      lines = lines.slice(lastTitleIndex);
    }
  }

  const stopIndex = lines.findIndex((line) => /^(the good|the bad|about the authors|related|more from)/i.test(line));
  if (stopIndex > 0) lines = lines.slice(0, stopIndex);

  if (title && lines[0] !== title) lines.unshift(title);

  return { title, text: lines.join("\n\n").trim(), source: "jina" };
}

function markdownLineToText(line: string): string {
  return decodeHtml(
    line
      .replace(/^#{1,6}\s+/, "")
      .replace(/^[-*+]\s+/, "")
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/[*_`]+/g, "")
      .replace(/\s+/g, " ")
      .trim(),
  );
}

function extractHtmlHeaderLines(html: string, title: string): string[] {
  const headerLines: string[] = [];
  const headerElementPattern = /<(header|time|div|span|p|section)\b(?=[^>]*(?:class|itemprop|rel|datetime)=["'][^"']*(?:article-header|content-header|post-header|review-header|byline|author|published|date|subtitle|strapline|dek|excerpt|review-meta|review-spec|review-info|time|author)[^"']*["'])[^>]*>([\s\S]*?)<\/\1>/gi;
  for (const match of html.matchAll(headerElementPattern)) {
    const text = htmlToText(match[2] ?? "");
    for (const line of text.split(/\n+/).map((rawLine) => rawLine.trim()).filter(Boolean)) {
      if (line === title || line.length > 260) continue;
      if (/^(menu|close|search|share|sign in|login|newsletter|advertisement|follow|followed|like)$/i.test(line)) continue;
      headerLines.push(line);
    }
  }
  return uniqueTextLines(headerLines).slice(0, 20);
}

function uniqueTextLines(lines: string[]): string[] {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const line of lines) {
    const key = line.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(line);
  }
  return unique;
}

function findLikelyArticleHtml(html: string): string {
  const bodyClassStart = html.search(
    /<(?:article|div|section)\b(?=[^>]*class=["'][^"']*(?:article-body|article__body|article-content|article__content|entry-content|post-content|review-content|review__content|body-content|field--name-body|gi5-body)[^"']*["'])[^>]*>/i,
  );
  if (bodyClassStart >= 0) {
    const bodyHtml = html.slice(bodyClassStart);
    const endIndexes = [
      bodyHtml.search(/<div\b(?=[^>]*class=["'][^"']*(?:post-tags|author|related|comment)[^"']*["'])/i),
      bodyHtml.search(/<section\b(?=[^>]*class=["'][^"']*(?:author|related|comment)[^"']*["'])/i),
      bodyHtml.search(/<\/article>/i),
    ].filter((index) => index > 0);
    const endIndex = endIndexes.length ? Math.min(...endIndexes) : bodyHtml.length;
    return bodyHtml.slice(0, endIndex);
  }

  const articleMatch = extractFirstMatch(html, /<article\b[^>]*>([\s\S]*?)<\/article>/i);
  if (articleMatch) return articleMatch;

  const mainMatch = extractFirstMatch(html, /<main\b[^>]*>([\s\S]*?)<\/main>/i);
  if (mainMatch) return mainMatch;

  return html;
}

function extractFirstMatch(value: string, pattern: RegExp): string | undefined {
  return pattern.exec(value)?.[1];
}

function htmlToText(html: string): string {
  const withoutScripts = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ");

  return decodeHtml(withoutScripts).replace(/\s+/g, " ").trim();
}

function decodeHtml(value: string): string {
  const namedEntities = new Map<string, string>([
    ["amp", "&"],
    ["apos", "'"],
    ["#39", "'"],
    ["quot", '"'],
    ["ldquo", "“"],
    ["rdquo", "”"],
    ["lsquo", "‘"],
    ["rsquo", "’"],
    ["nbsp", " "],
    ["ndash", "–"],
    ["mdash", "—"],
    ["hellip", "…"],
    ["euro", "€"],
    ["pound", "£"],
    ["eacute", "é"],
    ["agrave", "à"],
  ]);

  return value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, rawName: string) => {
    const name = rawName.toLowerCase();
    if (name.startsWith("#x")) return String.fromCodePoint(Number.parseInt(name.slice(2), 16));
    if (name.startsWith("#")) return String.fromCodePoint(Number.parseInt(name.slice(1), 10));
    return namedEntities.get(name) ?? entity;
  });
}

async function extractArticle(context: BrowserContext, url: string): Promise<ExtractedArticle> {
  try {
    return await extractWithBrowser(context, url);
  } catch (browserError) {
    console.warn(`Browser extraction failed for ${url}: ${errorMessage(browserError)}`);
  }

  try {
    const fallback = await extractWithHtml(url);
    if (fallback.text.length < 500) {
      throw new Error(`HTML extraction was too short (${fallback.text.length} chars)`);
    }
    return fallback;
  } catch (htmlError) {
    console.warn(`HTML extraction failed for ${url}: ${errorMessage(htmlError)}`);
  }

  const readerFallback = await extractWithJinaReader(url);
  if (readerFallback.text.length < 500) {
    throw new Error(`Jina Reader extraction was too short (${readerFallback.text.length} chars)`);
  }
  return readerFallback;
}

async function existingText(dataDir: string, txtFile: string): Promise<string | undefined> {
  const file = Bun.file(`${dataDir}/${txtFile}`);
  if (!(await file.exists())) return undefined;
  return file.text();
}

function cleanExtractedText(text: string, url: string, articleTitle = ""): string {
  const domain = new URL(url).hostname.replace(/^www\./, "");
  const isFutureSite = ["pcgamer.com", "gamesradar.com", "tomsguide.com"].some((host) =>
    domain.endsWith(host),
  );

  const lines = cropToArticleStart(
    text.split(/\n+/).map((line) => cleanDownloadedLine(line.trim(), domain)).filter(Boolean),
    articleTitle,
  );
  const cleaned: string[] = [];

  for (const line of lines) {
    if (/^(you must confirm your public display name|please logout)/i.test(line)) break;
    if (isFutureSite && /^(read our review policy|disclaimer\b)/i.test(line)) break;
    if (/^(read this next|more like this|related|latest|comments|recommends|in this article|more reviews|about the author|about the authors)/i.test(line)) break;
    if (/^(discover more|review verdict)$/i.test(line)) break;
    if (/\"collapsible\"|slice\.vanilla\.futurecdn\.net/.test(line)) break;
    if (domain.endsWith("gamerant.com") && /^abducted, infected, lost\./i.test(line)) break;
    if (domain.endsWith("dualshockers.com") && /^(to handhold or not to handhold|reviewed on pc)$/i.test(line)) break;
    if (domain.endsWith("gameinformer.com") && /^(reviewed on |watch our .* review:|you're missing out!|normally this is where|try clearing your browser cache)/i.test(line)) continue;
    if (domain.endsWith("gamescreed.com") && /^(excellent|good stuff|bad stuff)$/i.test(line)) break;

    if (/^(accept cookies|manage cookies?|privacy policy|terms of (use|service)|subscribe to|sign up to|sign in to|login to|please login|username or email|remember me|forgot password|free account|bookmark|public display name|newsletter|follow us|share this|add us on|shop your favorite|why you can trust|all rights reserved|advertisement|please enable javascript|skip to main content|please accept cookies)\b/i.test(line)) continue;

    if (/^(menu|close|search|share|sign in|login|guest|keywords|ethics|terms of service|latest issue|see plans|facebookpost|twittertweet|emailemail|commentcomment|post|tweet|email)$/i.test(line)) continue;
    if (/^(follow|followed|like|threads|more action)$/i.test(line)) continue;
    if (/^follow\s+[a-z0-9]/i.test(line)) continue;
    if (/\bsubmenu$/i.test(line)) continue;
    if (/^\d+\s+comments?$/i.test(line)) continue;
    if (/^(image \d+:|\(?image credit:)/i.test(line)) continue;
    if (!domain.endsWith("eurogamer.net") && /^(caption|attribution)$/i.test(line)) continue;
    if (/\bscreenshot by\b/i.test(line)) continue;
    if (/\.(jpe?g|png|webp|gif)\b/i.test(line)) continue;
    if (/^(.*\s)?avatar$/i.test(line) || /\bcompany logo\b/i.test(line)) continue;
    if (/^(pros|cons|the good|the bad|good stuff|bad stuff|excellent|our verdict|tom's guide verdict|gamesradar\+ verdict|destructoid rating)$/i.test(line)) continue;
    if (/^[+-]\s+/.test(line)) continue;
    if (/^(platforms?|playstation|xbox|nintendo|pc games|mobile|guides|features|reviews|news|trending|latest|all guides)$/i.test(line)) continue;
    if (/^(bubbletron|marathon|shackmaps|summer game fest|arc raiders|jrpg|mina the hollower|far far west)$/i.test(line)) continue;
    if (/^(best .*games|the best .*|new game pass|game pass games|gta 6|tomodachi life personality)/i.test(line)) continue;
    if (/^(nintendo switch|all reviews|pc|shackpass|news editor|source:)/i.test(line)) continue;
    if (/^(get instant access|keep up to date|weekly digests)/i.test(line)) continue;
    if (/^(screenshots|where to buy|share:|\d+)$/i.test(line)) continue;
    if (/^(we interrupt to bring|fans of the 3ds game|we asked the residents|i’m alana|i'm alana)/i.test(line)) continue;
    if (/tomodachi life: living the dream review - screenshot|captured on nintendo switch/i.test(line)) continue;
    if (domain.endsWith("dualshockers.com") && /^(what is esoteric ebb\?|when there is no right answer|morally grey games|2d better|beginner crpgs|the third dimension is overrated|become the cleric|theater of the mind|a politically purposeful story|play the game again|the gateways|great writing|immense freedom|beautiful and interesting|lack of helpful|slow beginning)/i.test(line)) continue;
    if (domain.endsWith("shacknews.com")) {
      if (/^(cat combat|cat calls|feature|a gameplay screenshot|the interior of a mewgenics|shacknews staff)$/i.test(line)) continue;
      if (/^donovan is a journalist/i.test(line)) continue;
    }

    if (domain.endsWith("pcgamer.com")) {
      if (/^(ai am walkin' here)$/i.test(line)) continue;
      if (/^(i've already|my full guide|pragmata's developers|there are dozens|pragmata has sold|here's when)/i.test(line)) {
        continue;
      }
    }

    if (domain.endsWith("giantbomb.com")) {
      if (/^(all reviews|pc)$/i.test(line)) continue;
      if (/^giant bomb traditionally scores/i.test(line)) continue;
    }

    if (cleaned[cleaned.length - 1] === line) continue;
    cleaned.push(line);
  }

  return dedupeAdjacent(cleaned).join("\n\n").trim();
}

function cropToArticleStart(lines: string[], articleTitle: string): string[] {
  const normalizedTitle = normalizeComparableLine(articleTitle);
  let startIndex = -1;

  if (normalizedTitle) {
    startIndex = lines.findIndex((line, index) => {
      if (index > 220) return false;
      const normalizedLine = normalizeComparableLine(line);
      return normalizedLine.length >= 8 && (normalizedLine === normalizedTitle || normalizedLine.includes(normalizedTitle) || normalizedTitle.includes(normalizedLine));
    });
  }

  if (startIndex < 0) {
    startIndex = lines.findIndex((line, index) => {
      if (index > 220) return false;
      return /\breview\b/i.test(line) && !/^(reviews?|reviews & advice|all reviews)$/i.test(line) && line.length >= 10;
    });
  }

  return startIndex > 0 ? lines.slice(startIndex) : lines;
}

function normalizeComparableLine(line: string): string {
  return line
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function dedupeAdjacent(lines: string[]): string[] {
  const deduped: string[] = [];
  for (const line of lines) {
    if (deduped[deduped.length - 1] === line) continue;
    deduped.push(line);
  }
  return deduped;
}

function cleanDownloadedLine(line: string, domain: string): string {
  let cleaned = line
    .replace(/\u00a0/g, " ")
    .replace(/\s*\(image credit:[^)]+\)\s*/gi, " ")
    .replace(/\s+([,.!?;:])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

  if (domain.endsWith("gamespot.com")) {
    cleaned = cleaned
      .replace(/[‘’]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/–/g, "--")
      .replace(/—/g, "--");
  }

  return decodeHtml(cleaned)
    .replace(/\s+([,.!?;:])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function similarityRatio(left: string, right: string): number {
  const leftWords = new Set(wordsForSimilarity(left));
  const rightWords = new Set(wordsForSimilarity(right));
  if (leftWords.size === 0 || rightWords.size === 0) return 0;

  let overlap = 0;
  for (const word of leftWords) {
    if (rightWords.has(word)) overlap += 1;
  }

  return overlap / Math.max(leftWords.size, rightWords.size);
}

function wordsForSimilarity(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9' ]+/g, " ")
    .split(/\s+/)
    .filter((word) => word.length >= 4);
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

async function processEntry(
  context: BrowserContext,
  entry: SummaryEntry,
  options: CliOptions,
): Promise<DownloadResult> {
  const id = idFromTxtFile(entry.txtFile);
  const outputFile = `${options.dataDir}/${id}.txt`;
  const expected = await existingText(options.dataDir, entry.txtFile);
  let article = await extractArticle(context, entry.reviewUrl);
  let cleanedText = cleanExtractedText(article.text, entry.reviewUrl, article.title);
  if (article.source === "browser" && article.rawText) {
    const rawTitle = article.title || inferReviewTitleFromText(article.rawText, entry.gameName);
    const rawBrowserText = cleanExtractedText(article.rawText, entry.reviewUrl, rawTitle);
    cleanedText = article.rawText === article.text ? rawBrowserText : mergeVisibleLead(rawBrowserText, cleanedText);
  }

  const entryDomain = new URL(entry.reviewUrl).hostname.replace(/^www\./, "");
  if (entryDomain.endsWith("gameinformer.com") && cleanedText.length < 500 && article.text.length >= 500) {
    cleanedText = article.text
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
      .filter(
        (line) =>
          !/^(latest issue|see plans|facebookpost|twittertweet|emailemail|commentcomment|post|tweet|email|reviewed on |watch our .* review:|you're missing out!|normally this is where|try clearing your browser cache|please accept cookies)/i.test(
            line,
          ),
      )
      .join("\n\n");
  }

  const preferBrowserDomains = ["shacknews.com", "screenrant.com"];
  if (article.source === "browser" && !preferBrowserDomains.some((domain) => entryDomain.endsWith(domain))) {
    const htmlFallback = await extractWithHtml(entry.reviewUrl).catch(() => undefined);
    const htmlText = htmlFallback ? cleanExtractedText(htmlFallback.text, entry.reviewUrl, htmlFallback.title) : "";
    if (htmlFallback && shouldPreferHtmlBody(cleanedText, htmlText)) {
      article = htmlFallback;
      cleanedText = mergeVisibleLead(cleanedText, htmlText);
    }
  }

  if (cleanedText.length < 500 && article.source !== "jina") {
    const jinaFallback = await extractWithJinaReader(entry.reviewUrl).catch(() => undefined);
    const jinaText = jinaFallback ? cleanExtractedText(jinaFallback.text, entry.reviewUrl, jinaFallback.title) : "";
    if (jinaFallback && jinaText.length > cleanedText.length) {
      article = jinaFallback;
      cleanedText = jinaText;
    }
  }

  const text = `${cleanedText.trim()}\n`;

  if (!options.dryRun) {
    await Bun.write(outputFile, text);
  }

  return {
    id,
    url: entry.reviewUrl,
    outputFile,
    source: article.source,
    characterCount: text.length,
    wordCount: wordCount(text),
    expectedCharacterCount: entry.characterCount,
    expectedWordCount: entry.wordCount,
    similarity: expected ? similarityRatio(expected, text) : undefined,
  };
}

function inferReviewTitleFromText(text: string, gameName: string): string {
  const normalizedGameName = normalizeComparableLine(gameName);
  return (
    text
      .split(/\n+/)
      .map((line) => line.trim())
      .find((line) => {
        const normalizedLine = normalizeComparableLine(line);
        return normalizedLine.includes(normalizedGameName) && /\breview\b/i.test(line) && line.length >= 10;
      }) ?? ""
  );
}

function shouldPreferHtmlBody(browserText: string, htmlText: string): boolean {
  if (htmlText.length < 500) return false;
  if (browserText.length < 500) return true;
  if (htmlText.length > browserText.length * 1.25) return true;
  return htmlText.length >= browserText.length * 0.55 && browserText.length > htmlText.length * 1.05;
}

function mergeVisibleLead(browserText: string, bodyText: string): string {
  const bodyLines = bodyText.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const browserLines = browserText.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const bodyComparable = new Set(bodyLines.map(normalizeComparableLine));
  const firstSharedBodyIndex = browserLines.findIndex((line) => {
    const normalized = normalizeComparableLine(line);
    return line.length >= 80 && bodyComparable.has(normalized);
  });
  const leadLines = firstSharedBodyIndex > 0 ? browserLines.slice(0, firstSharedBodyIndex) : [];
  const safeLeadLines = leadLines
    .filter((line) => !/^(recommended videos|join the conversation|best picks for you|you may like|image \d+ of \d+|view at amazon|the global authority|upgrade your life|social links navigation|post|tweet|email)$/i.test(line))
    .filter((line) => !/^(image credit:|follow\s+[a-z0-9]|\d+\s+comments?|reviewed on |watch our .* review:|you're missing out!|normally this is where|try clearing your browser cache|please accept cookies)\b/i.test(line))
    .filter((line) => !/^[+-]$/.test(line))
    .slice(0, 24);

  return uniqueTextLines([...safeLeadLines, ...bodyLines]).join("\n\n").trim();
}

function printResult(result: DownloadResult): void {
  const expectedChars = result.expectedCharacterCount ? `/${result.expectedCharacterCount}` : "";
  const expectedWords = result.expectedWordCount ? `/${result.expectedWordCount}` : "";
  const similarity = result.similarity === undefined ? "n/a" : `${(result.similarity * 100).toFixed(1)}%`;

  console.log(
    [
      result.id,
      `source=${result.source}`,
      `chars=${result.characterCount}${expectedChars}`,
      `words=${result.wordCount}${expectedWords}`,
      `similarity=${similarity}`,
      `out=${result.outputFile}`,
    ].join(" | "),
  );
}

async function main(): Promise<void> {
  const options = parseCliOptions(process.argv.slice(2));
  const summary = await readSummary(options.summaryFile);
  const entries = selectEntries(summary, options);

  if (!entries.length) {
    console.log("No matching entries found.");
    return;
  }

  if (options.dryRun) {
    for (const entry of entries) {
      const id = idFromTxtFile(entry.txtFile);
      console.log(`${id} <- ${entry.reviewUrl}`);
    }
    return;
  }

  const context = await createContext();
  try {
    for (const entry of entries) {
      try {
        const result = await processEntry(context, entry, options);
        printResult(result);
      } catch (error) {
        console.error(`${idFromTxtFile(entry.txtFile)} failed: ${errorMessage(error)}`);
      }
    }
  } finally {
    await context.browser()?.close();
  }
}

await main();
