import {
  addMessages,
  getLocaleFromNavigator,
  init,
  locale,
} from "svelte-i18n";
import en from "src/locales/en.json";
import vi from "src/locales/vi.json";

export type UILang = "vi" | "en";

export function detectDefaultUILang(): UILang {
  try {
    const browserLang =
      (typeof chrome !== "undefined" && chrome.i18n?.getUILanguage?.()) ||
      getLocaleFromNavigator() ||
      "vi";
    return browserLang.toLowerCase().startsWith("vi") ? "vi" : "en";
  } catch {
    return "vi";
  }
}

addMessages("en", en);
addMessages("vi", vi);

init({
  fallbackLocale: "en",
  initialLocale: detectDefaultUILang(),
});

export { locale };
