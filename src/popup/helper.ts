import { XPATH_URL } from "src/utils/constants";
import { addDate } from "src/utils/helper";
import { xpathsWritable } from "src/utils/storage";
import {
  type XPathModel,
  XPathModelSchema,
  xpathValues as defaultXpathValues,
} from "src/utils/xpaths";

export async function fetchXPathUpdate(): Promise<XPathModel | undefined> {
  try {
    const resJson = await (await fetch(XPATH_URL)).json();

    const xPathValueValidated = await XPathModelSchema.parseAsync(resJson);

    const xpathValues = addDate({
      ...xPathValueValidated,
      SUPPORTED_LANGS: {
        ...defaultXpathValues.SUPPORTED_LANGS,
        ...xPathValueValidated.SUPPORTED_LANGS,
      },
    });

    xpathsWritable.update((current) => {
      return { ...current, ...xpathValues };
    });
    return xpathValues;
  } catch (e) {
    return undefined;
  }
}
