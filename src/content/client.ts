import { runtime, type RuntimeMessage } from "src/utils/communication";
import {
  delay,
  getXpathFromElement,
  getXpathFromElements,
  isXPathExpressionExists,
  normalizeChannelID,
  replaceLangKeys,
  resolveSupportedLang,
  type SupportedLangs,
} from "src/utils/helper";
import log from "src/utils/logger";
import {
  xpathValues as defaultXpathValues,
  type XPathModel,
} from "src/utils/xpaths";

let isRunning: boolean = false;
let stop: boolean = false;
let xpathValues: XPathModel | undefined;
let isNotTabRegister = true;
let lang = "en";

function ensureXpathValues(): XPathModel {
  const currentDocLang =
    typeof document !== "undefined" && document.documentElement?.lang
      ? document.documentElement.lang
      : "en";
  if (!xpathValues || lang !== currentDocLang) {
    xpathValues = replaceAllLangKeysFlat(defaultXpathValues);
  }
  return xpathValues;
}

function debugLog(msg: string) {
  console.log("[YST-DEBUG]", msg);
  runtime
    .send({
      to: "option",
      status: {
        code: "debugLog",
        msg,
      },
    })
    .catch(() => {});
}

function getAlreadySubscribeXpath(channelID: string) {
  return ensureXpathValues().ALREADY_SUBSCRIBE.replace(
    "{{channelID}}",
    normalizeChannelID(channelID),
  );
}

function getSubscribeButton(channelID: string) {
  return ensureXpathValues().SUBSCRIBE_BTN.replace(
    "{{channelID}}",
    normalizeChannelID(channelID),
  );
}

function isOnChannelPage(channelID: string): boolean {
  if (typeof window === "undefined") return false;
  const target = normalizeChannelID(channelID);
  const currentPath = normalizeChannelID(removeAtNSlash(window.location.pathname));
  return currentPath === target || currentPath.startsWith(target + "/");
}

function findButtonByLabelInRoot(
  root: ParentNode,
  expectedLabel: string,
): { btn?: HTMLElement; seen: string[] } {
  const buttons = root.querySelectorAll("button");
  const seen: string[] = [];
  for (const btn of buttons) {
    const htmlBtn = btn as HTMLElement;
    const isHidden =
      htmlBtn.offsetParent === null ||
      Boolean(htmlBtn.closest("[hidden], [invisible]"));
    const btnText = (htmlBtn.textContent ?? "").normalize("NFC").trim();
    seen.push(
      `"${btnText}"(aria=${htmlBtn.getAttribute("aria-label") ?? ""}${isHidden ? ",hidden" : ""})`,
    );
    if (isHidden) continue;
    if (btnText === expectedLabel) {
      return { btn: htmlBtn, seen };
    }
    const innerEls = htmlBtn.querySelectorAll("span, div, yt-formatted-string");
    for (const inner of innerEls) {
      if ((inner.textContent ?? "").normalize("NFC").trim() === expectedLabel) {
        return { btn: htmlBtn, seen };
      }
    }
  }
  return { seen };
}

function findChannelActionButton(
  channelID: string,
  labelKey: "subscribe" | "subscribed",
  debug = false,
): HTMLElement | undefined {
  if (typeof document === "undefined") return undefined;
  const xv = ensureXpathValues();
  const resolvedLang = resolveSupportedLang(xv.SUPPORTED_LANGS, lang);
  const expectedLabel = resolvedLang?.[labelKey]?.normalize("NFC").trim();
  if (!expectedLabel) {
    if (debug) debugLog(`No expectedLabel for lang=${lang} key=${labelKey}`);
    return undefined;
  }

  // Fast path: when directly on the channel's own page, look in the channel header directly
  if (isOnChannelPage(channelID)) {
    const headerRoots = document.querySelectorAll(
      "yt-page-header-view-model, yt-subscribe-button-view-model, #channel-header, #inner-header-container",
    );
    const allSeen: string[] = [];
    for (const root of headerRoots) {
      const { btn, seen } = findButtonByLabelInRoot(root, expectedLabel);
      allSeen.push(...seen);
      if (btn) {
        if (debug) debugLog(`Matched channel-page btn: "${expectedLabel}"`);
        return btn;
      }
    }
    if (debug) {
      debugLog(
        `Channel page scan (${window.location.pathname}): headers=${headerRoots.length} expected="${expectedLabel}" seen=[${allSeen.slice(0, 6).join(" | ")}]`,
      );
    }
  }

  const targetID = normalizeChannelID(channelID);
  const containers = document.querySelectorAll(
    "ytd-channel-renderer, yt-page-header-view-model, #info-section",
  );
  if (debug) {
    debugLog(
      `DOM scan: target=${targetID} label="${expectedLabel}" lang=${lang} containers=${containers.length} url=${window.location.pathname}${window.location.search}`,
    );
  }

  for (const container of containers) {
    if ((container as HTMLElement).offsetParent === null) continue;
    let matchedChannel = false;

    const links = container.querySelectorAll("a[href]");
    for (const link of links) {
      const href = link.getAttribute("href");
      if (isValidChannelPath(href)) {
        const norm = normalizeChannelID(removeAtNSlash(href!));
        if (norm === targetID) {
          matchedChannel = true;
          break;
        }
      }
    }

    if (!matchedChannel) {
      const textEls = container.querySelectorAll(
        "yt-formatted-string, span, #channel-handle",
      );
      for (const el of textEls) {
        if (normalizeChannelID(el.textContent ?? "") === targetID) {
          matchedChannel = true;
          break;
        }
      }
    }

    if (!matchedChannel) continue;

    const { btn, seen } = findButtonByLabelInRoot(container, expectedLabel);
    if (btn) {
      if (debug) debugLog(`Matched container btn: "${expectedLabel}"`);
      return btn;
    }
    if (debug) {
      debugLog(
        `Matched ${container.tagName} for ${targetID}, but "${expectedLabel}" not found! btns=[${seen.join(" | ")}]`,
      );
    }
  }

  return undefined;
}

function replaceLang(str: string, supportedLangs: SupportedLangs) {
  lang = typeof document !== "undefined" ? document.documentElement.lang : "en";
  return replaceLangKeys(supportedLangs, lang, str);
}

function replaceAllLangKeysFlat(xpathValues: XPathModel): XPathModel {
  const updatedValues: Record<string, any> = {};

  for (const [key, value] of Object.entries(xpathValues)) {
    if (typeof value === "string") {
      updatedValues[key] = replaceLang(value, xpathValues.SUPPORTED_LANGS);
    } else {
      updatedValues[key] = value;
    }
  }

  return updatedValues as XPathModel;
}

async function searchChannel(channelID: string) {
  const query = normalizeChannelID(channelID);
  const search = (await getXpathFromElement(
    ensureXpathValues().SEARCH_INPUT_QUERY,
  )) as HTMLInputElement | undefined;
  debugLog(
    `searchChannel: query="${query}" searchInput=${Boolean(search)} url=${window.location.pathname}`,
  );

  if (search) {
    search.focus();
    if (isNotTabRegister) {
      search.dispatchEvent(new KeyboardEvent("keypress", { key: "Tab", bubbles: true }));
      await delay(100);
    }

    // Use native value setter so YouTube's yt-searchbox / Polymer state picks up the change
    const valueSetter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )?.set;
    if (valueSetter) {
      valueSetter.call(search, query);
    } else {
      search.value = query;
    }

    search.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    search.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    await delay(80);

    // Prefer clicking YouTube's search submit button (works reliably on yt-searchbox)
    const submitBtn = (search
      .closest("form")
      ?.querySelector(
        "button[type='submit'], button.ytSearchboxComponentSearchButton",
      ) ??
      document.querySelector(
        "button.ytSearchboxComponentSearchButton, #search-icon-legacy",
      )) as HTMLElement | null;

    debugLog(`submitBtn=${Boolean(submitBtn)} cls="${submitBtn?.className ?? ""}"`);
    if (submitBtn) {
      submitBtn.click();
      return true;
    }

    if (search.form) {
      search.form.requestSubmit();
      return true;
    }

    search.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        code: "Enter",
        keyCode: 13,
        which: 13,
        bubbles: true,
        cancelable: true,
      }),
    );
    return true;
  }
  return false;
}

async function switchChannel(channelID: string) {
  const normalized = normalizeChannelID(channelID);
  const pathPart = normalized.startsWith("/") ? normalized : `/${normalized}`;
  const targetUrl = `https://www.youtube.com${encodeURI(pathPart)}`;

  if (isOnChannelPage(normalized)) {
    debugLog(`Already on channel page: ${window.location.pathname}`);
    await readySignalSend();
    return;
  }

  debugLog(`Navigating directly to: ${targetUrl}`);
  window.location.href = targetUrl;
}

function isNavigationProgressActive(): boolean {
  if (typeof document === "undefined") return false;
  const el = document.querySelector("yt-page-navigation-progress");
  if (!el) return false;
  return !el.hasAttribute("hidden") && el.getAttribute("aria-valuenow") !== "100";
}

async function waitingForProgressEnd(prevHref?: string) {
  // 1. Wait up to 2.5s for navigation to actually start (URL change or progress bar active)
  for (let i = 0; i < 25; i++) {
    if (
      (prevHref && window.location.href !== prevHref) ||
      isNavigationProgressActive()
    ) {
      if (isNotTabRegister) {
        isNotTabRegister = false;
      }
      break;
    }
    await delay(100);
  }

  // 2. Wait up to 4s for YouTube navigation progress to finish
  for (let index = 0; index < 40; index++) {
    if (!isNavigationProgressActive()) {
      break;
    }
    await delay(100);
  }

  // 3. Brief settle delay for search results DOM to render
  await delay(300);
  return true;
}


async function isStopping() {
  if (stop) {
    await runtime.send({
      to: "option",
      status: {
        msg: "Stop back",
        code: "stop",
      },
    });
    return true;
  }
  return false;
}

async function changeToAllSubscriptionsPage() {
  const targetURL = "https://www.youtube.com/feed/channels";
  if (window.location.href === targetURL) {
    return true;
  }

  window.location.href = targetURL;
  return false;
}

async function collectHref() {
  try {
    isRunning = true;
    await runtime.send({
      to: "option",
      status: {
        msg: "Collecting channel IDs...",
        code: "loading",
      },
    });

    if (!(await changeToAllSubscriptionsPage())) {
      return false;
    }

    if (await isStopping()) {
      return false;
    }

    const channelPaths = await parseHref();
    if (channelPaths) {
      await runtime.send({
        to: "option",
        status: {
          channelIDs: channelPaths,
          code: "channelIDs",
        },
      });
    } else {
      await runtime.send({
        to: "option",
        status: {
          msg: "Channels unable to be detected",
          code: "error",
        },
      });
    }
    return false;
  } finally {
    isRunning = false;
  }
}

function isValidChannelPath(path: string | null) {
  return path && (path.startsWith("/@") || path.startsWith("/channel/"));
}

function removeAtNSlash(path: string) {
  if (path.startsWith("/")) {
    return path.slice(1);
  }
  return path;
}

async function parseHref() {
  const fullEle = await getXpathFromElements(
    ensureXpathValues().ALL_SUBSCRIPTIONS_ITEMS,
  );

  if (fullEle) {
    const channelsPaths: string[] = [];
    for (let l of fullEle) {
      if (await isStopping()) {
        return undefined;
      }
      const path = l.getAttribute("href");
      if (isValidChannelPath(path)) {
        channelsPaths.push(normalizeChannelID(removeAtNSlash(path!)));
      }
    }
    return channelsPaths;
  }
  return undefined;
}

export async function readySignalSend() {
  // Ready signal
  await runtime.send({
    to: "option",
    status: {
      msg: "Ready for accept request...",
      code: "ready",
    },
  });
}

async function acceptSignalSend() {
  await runtime.send({
    to: "option",
    status: {
      msg: "Ready for accept request...",
      code: "accept",
    },
  });
}

async function isAlreadySubscribe(channelID: string, retries = 3) {
  for (let index = 0; index < retries; index++) {
    if (
      (await isXPathExpressionExists(getAlreadySubscribeXpath(channelID))) ||
      findChannelActionButton(channelID, "subscribed") !== undefined
    ) {
      return true;
    }
    await delay(200);
  }
  return false;
}

async function subSubNow(channelID: string) {
  let subButton: HTMLElement | undefined;
  const subXpath = getSubscribeButton(channelID);
  debugLog(
    `subSubNow: id=${channelID} lang=${lang} url=${window.location.pathname}${window.location.search}`,
  );

  for (let index = 0; index < 25; index++) {
    const domBtn = findChannelActionButton(
      channelID,
      "subscribe",
      index === 0 || index === 24,
    );
    const xpathBtn = domBtn ? undefined : await getXpathFromElement(subXpath);
    subButton = domBtn ?? xpathBtn;
    if (subButton) {
      debugLog(
        `CLICK subButton via ${domBtn ? "DOM" : "XPath"}: tag=${subButton.tagName} text="${(subButton.textContent ?? "").trim()}" aria="${subButton.getAttribute("aria-label") ?? ""}"`,
      );
      subButton.click();
      break;
    }
    // Check early if channel is already subscribed so we don't wait the full 5s
    if (
      index >= 3 &&
      (findChannelActionButton(channelID, "subscribed") !== undefined ||
        (await isXPathExpressionExists(getAlreadySubscribeXpath(channelID))))
    ) {
      await runtime.send({
        to: "option",
        status: {
          msg: `Already subscribed - ${channelID}`,
          code: "error",
        },
      });
      return;
    }
    await delay(200);
  }

  if (subButton) {
    await delay(250);
    if (await isAlreadySubscribe(channelID, 10)) {
      await runtime.send({
        to: "option",
        status: {
          msg: `Channel subscribe successful - ${channelID}`,
          code: "subscribeSuccessful",
        },
      });
      return;
    }
  }

  // If subscribe button wasn't found, check if channel was already subscribed
  if (await isAlreadySubscribe(channelID)) {
    await runtime.send({
      to: "option",
      status: {
        msg: `Already subscribed - ${channelID}`,
        code: "error",
      },
    });
    return;
  }

  await runtime.send({
    to: "option",
    status: {
      msg: `Unable to subscribe this channel - ${channelID}`,
      code: "error",
    },
  });
}

async function unSubSubNow(channelID: string) {
  const errorStatus: RuntimeMessage = {
    to: "option",
    status: {
      msg: `Unable to unsubscribe this channel - ${channelID}`,
      code: "error",
    },
  };

  let unSubButton: HTMLElement | undefined;
  for (let index = 0; index < 3; index++) {
    unSubButton =
      (await getXpathFromElement(getAlreadySubscribeXpath(channelID))) ??
      findChannelActionButton(channelID, "subscribed");
    if (unSubButton) {
      break;
    }
    await delay(100);
  }

  if (unSubButton) {
    unSubButton.click();
    await delay(50);
    const xv = ensureXpathValues();
    for (let index = 0; index < 3; index++) {
      let unSub1 = await getXpathFromElement(xv.UNSUB1);
      if (!unSub1 && xv.UNSUB1.includes("Hủy")) {
        unSub1 = await getXpathFromElement(xv.UNSUB1.replace("Hủy", "Huỷ"));
      }
      if (unSub1) {
        unSub1.click();
        await delay(50);
        for (let index = 0; index < 5; index++) {
          const unSub2 = await getXpathFromElement(xv.UNSUB2);
          if (unSub2) {
            unSub2.click();
            await delay(50);
            if (
              (await isXPathExpressionExists(getSubscribeButton(channelID))) ||
              findChannelActionButton(channelID, "subscribe") !== undefined
            ) {
              await runtime.send({
                to: "option",
                status: {
                  msg: `Channel unsubscribe successful - ${channelID}`,
                  code: "unsubscribeSuccessful",
                },
              });
            } else {
              await runtime.send(errorStatus);
            }
            return;
          }
          await delay(50);
        }
      }
      await delay(50);
    }
  }

  // If unsubscribe button was not found, check if it's because channel is already unsubscribed
  if (
    (await isXPathExpressionExists(getSubscribeButton(channelID))) ||
    findChannelActionButton(channelID, "subscribe") !== undefined
  ) {
    await runtime.send({
      to: "option",
      status: {
        msg: `Already unsubscribed - ${channelID}`,
        code: "error",
      },
    });
    return;
  }

  await runtime.send(errorStatus);
}

async function isInSupportedLanguage() {
  lang = typeof document !== "undefined" ? document.documentElement.lang : "en";
  return resolveSupportedLang(ensureXpathValues().SUPPORTED_LANGS, lang) !== null;
}

export async function parseData({ status, to: type }: RuntimeMessage) {
  if (type !== "content") {
    return;
  }

  log.info(status);

  switch (status.code) {
    case "loading":
      isRunning = true;
      break;
    case "collecting":
      if (isRunning) {
        alert(
          "[Youtube Subscriptions Transfer Extension] Collecting... Wait or Refresh page",
        );
        return;
      }
      await collectHref();
      break;
    case "changeChannelID":
      if (isRunning) {
        alert(
          "[Youtube Subscriptions Transfer Extension] Changing page... Wait or Refresh page",
        );
        return;
      }
      await switchChannel(status.channelID);
      break;
    case "subscribe":
      if (isRunning) {
        alert(
          "[Youtube Subscriptions Transfer Extension] Changing page... Wait or Refresh page",
        );
        return;
      }
      await subSubNow(status.channelID);
      break;
    case "unsubscribe":
      if (isRunning) {
        alert(
          "[Youtube Subscriptions Transfer Extension] Changing page... Wait or Refresh page",
        );
        return;
      }
      await unSubSubNow(status.channelID);
      break;
    case "stop":
      isRunning = false;
      stop = false;
      await isStopping();
      break;
    case "error":
      isRunning = false;
      stop = false;
      break;
    case "ready":
      await readySignalSend();
      break;
    case "xpathValues":
      xpathValues = replaceAllLangKeysFlat({
        ...status.xpathValues,
        SUPPORTED_LANGS: {
          ...defaultXpathValues.SUPPORTED_LANGS,
          ...status.xpathValues.SUPPORTED_LANGS,
        },
      });
      if (!(await isInSupportedLanguage())) {
        await runtime.send({
          to: "option",
          status: {
            code: "langError",
            msg: `Unfortunately, YST does not support your current YouTube language (${lang}). Supported languages: ${Object.keys(xpathValues.SUPPORTED_LANGS).join(", ")}. Please click on your profile icon (in the top right corner) > Language to switch to a supported language (e.g. English or Tiếng Việt).`,
          },
        });
        return;
      }
      await acceptSignalSend();
      break;
    default:
      break;
  }
}
