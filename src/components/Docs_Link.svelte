<script lang="ts">
  import { _ } from "svelte-i18n";
  import HelpCircleIcon from "./icons/HelpCircle.svelte";

  interface Props {
    href: string;
  }

  let { href }: Props = $props();
</script>

<span class="tooltip tooltip-right" data-tip={$_("readDocs")}>
  <a class="link-hover" target="_blank" rel="noreferrer" {href} aria-label={$_("readDocs")}>
    <HelpCircleIcon class="h-3 w-3" />
  </a>
</span>
