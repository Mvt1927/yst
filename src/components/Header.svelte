<script lang="ts">
  import { _ } from "svelte-i18n";
  import icon48 from "src/assets/icons/icon128.png";
  import ThemeSwitch from "./Theme_Switch.svelte";
  import { blur } from "svelte/transition";
  import { uiLangWritable, workingModeWritable } from "src/utils/storage";
  import ExternalLinkIcon from "./icons/ExternalLink.svelte";
  import { toast } from "svelte-sonner";
  import { onMount } from "svelte";
  import { isSidePanelOpen } from "../utils/sidePanel";

  const { name, version } = chrome.runtime.getManifest();
  let isFirefox = import.meta.env.VITE_BROWSER_NAME === "firefox";
  let isSideBarOpen = $state(false);
  onMount(async () => {
    isSideBarOpen = await isSidePanelOpen(isFirefox);
  });
</script>

<div class="flex items-center justify-between gap-2 mb-3 w-full">
  <div class="flex items-center gap-2 min-w-0">
    <div class="w-10 shrink-0 flex justify-center items-center flex-col gap-0.5">
      <img src={icon48} alt="Logo" class="w-9 h-9 mx-auto" />
      <abbr title={$_("workingModeTitle")}>
        {#key $workingModeWritable}
          <div
            in:blur
            class="h-fit text-[9px] leading-none text-center uppercase font-mono opacity-80"
          >
            {$workingModeWritable}
          </div>
        {/key}
      </abbr>
    </div>
    <span class="text-sm font-extrabold leading-tight line-clamp-2 min-w-0">{name}</span>
  </div>
  <div class="flex flex-col items-end shrink-0 gap-0.5">
    <span class="text-[11px] font-mono opacity-75">v{version}</span>
    <div class="flex items-center gap-0.5">
      <button
        class="btn btn-xs btn-ghost px-1.5 font-mono text-[11px] font-bold min-h-6 h-6"
        title={$_("uiLanguage")}
        aria-label={$_("uiLanguage")}
        onclick={() => uiLangWritable.set($uiLangWritable === "vi" ? "en" : "vi")}
      >
        {$uiLangWritable.toUpperCase()}
      </button>
      <ThemeSwitch />
      {#if !isSideBarOpen}
        <abbr title={$_("openSidePanel")} class="tooltip tooltip-left">
          <button
            class="btn btn-xs btn-ghost btn-circle"
            aria-label={$_("openSidePanel")}
            onclick={async () => {
              if (isFirefox) {
                await browser.sidebarAction.open();
              } else {
                const [tab] = await chrome.tabs.query({
                  active: true,
                  currentWindow: true,
                });

                if (!tab || !tab.id) {
                  toast.error($_("noActiveTab"));
                  return;
                }

                await chrome.sidePanel.open({
                   tabId: tab.id,
                 });
              }
              window.close();
            }}
          >
            <ExternalLinkIcon class="h-4 w-4" />
          </button>
        </abbr>
      {/if}
    </div>
  </div>
</div>

<style>
  abbr[title] {
    border-bottom: none !important;
    cursor: inherit !important;
    text-decoration: none !important;
  }
</style>
