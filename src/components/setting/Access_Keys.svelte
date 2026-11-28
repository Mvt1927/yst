<script>
  import { _ } from "svelte-i18n";
  import { docs } from "src/utils/docs";
  import { apiKeyWritable, clientIDWritable } from "src/utils/storage";
  import { toast } from "svelte-sonner";
  import DocsLink from "../Docs_Link.svelte";
</script>

<div
  class="font-bold tracking-wider !mt-0 flex items-center gap-1 text-sm"
>
  {$_("apiKeysTitle")} <DocsLink href={docs.apiConsoleKey} />
</div>

<label class="form-control w-full !my-0">
  <div class="label">
    <span class="label-text">Client ID</span>
  </div>
  <input
    onchange={() => toast.success($_("clientIdSaved"))}
    bind:value={$clientIDWritable}
    type="text"
    placeholder={$_("clientIdPlaceholder")}
    class="input input-bordered w-full input-xs"
  />
</label>
<label class="form-control w-full !my-0">
  <div class="label">
    <span class="label-text">API key</span>
  </div>
  <input
    onchange={() => toast.success($_("apiKeySaved"))}
    bind:value={$apiKeyWritable}
    type="text"
    placeholder={$_("apiKeyPlaceholder")}
    class="input input-bordered w-full input-xs"
  />
</label>
