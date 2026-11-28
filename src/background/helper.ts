import { XPATH_URL } from "src/utils/constants";
import { addDate } from "src/utils/helper";
import {
  XPathModelSchema,
  xpathValues as defaultXpathValues,
  type XPathModel,
} from "src/utils/xpaths";

export async function fetchXPathUpdate(
  signal?: AbortSignal,
): Promise<XPathModel | undefined> {
  try {
    const resJson = await (await fetch(XPATH_URL, { signal })).json();

    const xPathValueValidated = await XPathModelSchema.parseAsync(resJson);

    const xpathValues = addDate({
      ...xPathValueValidated,
      SUPPORTED_LANGS: {
        ...defaultXpathValues.SUPPORTED_LANGS,
        ...xPathValueValidated.SUPPORTED_LANGS,
      },
    });

    return xpathValues;
  } catch (e) {
    return undefined;
  }
}
