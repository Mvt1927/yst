<script lang="ts">
  import { _ } from "svelte-i18n";
  import { uiLangWritable } from "src/utils/storage";
</script>

<div class="font-bold tracking-wider !mt-0 flex items-center gap-1 text-sm">
  {$_("uiLanguage")}
</div>
<div class="form-control !py-1 !my-0 hover:bg-base-200 rounded-md">
  <label class="label !py-0 cursor-pointer">
    <span class="label-text">Tiếng Việt</span>
    <input
      type="radio"
      name="ui-lang"
      class="radio radio-xs checked:bg-success"
      checked={$uiLangWritable === "vi"}
      onchange={() => {
        uiLangWritable.set("vi");
      }}
    />
  </label>
</div>
<div class="form-control !py-1 !my-0 hover:bg-base-200 rounded-md">
  <label class="label !py-0 !my-0 cursor-pointer">
    <span class="label-text">English</span>
    <input
      type="radio"
      name="ui-lang"
      class="radio radio-xs checked:bg-info"
      checked={$uiLangWritable === "en"}
      onchange={() => {
        uiLangWritable.set("en");
      }}
    />
  </label>
</div>
