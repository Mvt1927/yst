<script lang="ts">
  import { _ } from "svelte-i18n";
  import DocsLink from "../../Docs_Link.svelte";
  import { docs } from "src/utils/docs";
  import { apiReqDelayWritable, workingModeWritable } from "src/utils/storage";
  import { toast } from "svelte-sonner";
</script>

<div class="form-control w-full max-w-xs !my-0">
  <label class="label">
    <p class="flex items-center gap-1">
      <span class="text-sm font-bold">{$_("apiDelayLabel")}</span>
      <DocsLink href={docs.apiDelay} />
    </p>
    <input
      id="api-delay"
      name="api-delay"
      disabled={$workingModeWritable !== "api"}
      type="number"
      placeholder="ms"
      value={$apiReqDelayWritable}
      min="0"
      onchange={(e) => {
        const delay = +e.currentTarget.value;
        toast.success("Delay : " + delay);
        apiReqDelayWritable.set(delay);
      }}
      class="input input-xs input-bordered w-20"
    />
  </label>
</div>
