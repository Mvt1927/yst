<script lang="ts">
  import { _ } from "svelte-i18n";
  import { docs } from "src/utils/docs";
  import DocsLink from "../Docs_Link.svelte";
  import { workingModeWritable, xpathsWritable } from "src/utils/storage";

  let isFirefox = import.meta.env.VITE_BROWSER_NAME === "firefox";
</script>

<div
  class="font-bold tracking-wider !mt-0 flex items-center gap-1 text-sm"
>
  {$_("selectMode")}
  <DocsLink href={docs.selectMode} />
</div>
<div class="form-control !py-1 !my-0 hover:bg-base-200 rounded-md">
  <label class="label !py-0 cursor-pointer"
         title={
        $xpathsWritable.XPATH_ENABLE
              ? undefined
              : $_("featureMaintained")}>
    <span class="label-text">XPath</span>
    <input
      type="radio"
      name="radio-10"
      class="radio radio-xs checked:bg-success"
      disabled={!$xpathsWritable.XPATH_ENABLE}
      checked={$workingModeWritable === "xpath"}
      onchange={() => {
        workingModeWritable.set("xpath");
      }}
    />
  </label>
</div>
<div class="form-control !py-1 !my-0 hover:bg-base-200 rounded-md">
  <label class="label !py-0 !my-0 cursor-pointer"
         title={
          isFirefox
           ? $_("firefoxNoApi")
           : $xpathsWritable.API_ENABLE ? undefined : $_("featureMaintained")}>
    <span class="label-text">API</span>
    <input
      type="radio"
      name="radio-10"
      class="radio radio-xs checked:bg-info"
      disabled={!$xpathsWritable.API_ENABLE || isFirefox}
      checked={$workingModeWritable === "api"}
      onchange={() => {
        workingModeWritable.set("api");
      }}
    />
  </label>
</div>
