import { type XPathModel } from "./xpaths";

export type SupportedLangs = Record<
  string,
  Record<string, string> | { __same__: string | null }
>;

const xpathCache = new Map<string, HTMLElement | undefined>();

export async function isXPathExpressionExists(
  expression: string,
  contextNode?: Node,
): Promise<boolean> {
  if (typeof document === "undefined") return false;
  const ctx = contextNode || document;
  return new Promise((resolve) => {
    try {
      const result = document.evaluate(
        expression,
        ctx,
        null,
        XPathResult.FIRST_ORDERED_NODE_TYPE,
        null,
      );
      resolve(result.singleNodeValue !== null);
    } catch (e) {
      console.error(`Invalid XPath expression: ${expression}`, e);
      resolve(false);
    }
  });
}

export async function delay(ms: number) {
  return await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function isRightSite(isOptions = true) {
  let url: string;
  if (isOptions) {
    const [tab] = await chrome.tabs.query({
      active: true,
      lastFocusedWindow: true,
    });
    if (tab && tab.url) {
      url = tab.url;
    } else {
      url = "";
    }
  } else {
    url = typeof window !== "undefined" ? window.location.href : "";
  }

  if (url.length === 0) {
    return false;
  }

  return url.startsWith("https://www.youtube.com/feed/channels");
}

export async function getXpathFromElement(
  xpath: string,
  contextNode?: Node,
): Promise<HTMLElement | undefined> {
  if (typeof document === "undefined") return undefined;
  const ctx = contextNode || document;

  if (xpathCache.has(xpath)) {
    const cached = xpathCache.get(xpath);
    if (cached && cached.isConnected) {
      return cached;
    }
    xpathCache.delete(xpath);
  }

  return new Promise((resolve) => {
    try {
      const dom = document.evaluate(
        xpath,
        ctx,
        null,
        XPathResult.FIRST_ORDERED_NODE_TYPE,
        null,
      );

      const reactNode = dom.singleNodeValue;
      const result = reactNode instanceof HTMLElement ? reactNode : undefined;

      if (result) {
        xpathCache.set(xpath, result);
      }

      resolve(result);
    } catch (e) {
      console.error(`Invalid XPath: ${xpath}`, e);
      resolve(undefined);
    }
  });
}

export async function getXpathFromElements(
  xpath: string,
  contextNode?: Node,
): Promise<HTMLElement[] | undefined> {
  if (typeof document === "undefined") return undefined;
  const ctx = contextNode || document;

  return new Promise((resolve) => {
    try {
      const dom = document.evaluate(
        xpath,
        ctx,
        null,
        XPathResult.ORDERED_NODE_ITERATOR_TYPE,
        null,
      );

      const listNodes: HTMLElement[] = [];
      let reactNode = dom.iterateNext();

      while (reactNode) {
        if (reactNode instanceof HTMLElement) {
          listNodes.push(reactNode);
        }
        reactNode = dom.iterateNext();
      }

      resolve(listNodes.length > 0 ? listNodes : undefined);
    } catch (e) {
      console.error(`Invalid XPath: ${xpath}`, e);
      resolve(undefined);
    }
  });
}

export function addDate(xpathValues: XPathModel) {
  const currentDate = new Date();
  return {
    ...xpathValues,
    UPDATE_DATE: currentDate.toISOString(),
  } as XPathModel;
}

export async function promisedParseJSON(json: string | null): Promise<any> {
  if (!json) {
    return null;
  }
  return new Promise((resolve, reject) => {
    try {
      resolve(JSON.parse(json));
    } catch (e) {
      reject(e);
    }
  });
}

export async function promisedStringifyJSON(value: any) {
  return new Promise((resolve, reject) => {
    try {
      resolve(JSON.stringify(value, null, 2));
    } catch (e) {
      reject(e);
    }
  });
}

export function normalizeChannelID(id: string): string {
  let decoded = id.trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Keep original string if percent-encoding is malformed
  }
  return decoded.normalize("NFC").toLowerCase();
}

export function resolveSupportedLang(
  supportedLangs: SupportedLangs,
  lang: string,
  visited = new Set<string>(),
): Record<string, string> | null {
  if (!lang) return null;

  const findKey = (target: string): string | undefined => {
    if (target in supportedLangs) return target;
    const lower = target.toLowerCase();
    return Object.keys(supportedLangs).find((k) => k.toLowerCase() === lower);
  };

  let matchedKey = findKey(lang);
  if (!matchedKey && lang.includes("-")) {
    matchedKey = findKey(lang.split("-")[0] ?? "");
  }
  if (!matchedKey || visited.has(matchedKey)) return null;

  visited.add(matchedKey);
  const entry = supportedLangs[matchedKey];
  if (!entry) return null;

  if (typeof entry === "object" && "__same__" in entry) {
    const sameLang = entry.__same__;
    return sameLang
      ? resolveSupportedLang(supportedLangs, sameLang, visited)
      : null;
  }

  return entry as Record<string, string>;
}

export function replaceLangKeys(
  supportedLangs: SupportedLangs,
  lang: string,
  str: string,
): string {
  const resolvedLang = resolveSupportedLang(supportedLangs, lang);
  if (!resolvedLang) {
    console.warn(`Language "${lang}" not found or could not be resolved.`);
    return str;
  }

  return str.replace(/\{\{(.*?)\}\}/g, (match, key) => {
    return resolvedLang[key] || match;
  });
}
