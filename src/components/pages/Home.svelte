<script lang="ts">
  import { _ } from "svelte-i18n";
  import { onDestroy, onMount } from "svelte";
  import { delay, isRightSite, normalizeChannelID } from "src/utils/helper";
  import { runtime, type RuntimeMessage } from "src/utils/communication";
  import {
    channelIDsWritable as channelIDs,
    closeTutorialWritable,
    xpathsWritable,
  } from "src/utils/storage";
  import { blur, slide } from "svelte/transition";
  import log from "src/utils/logger";
  import { toast } from "svelte-sonner";
  import copy from "copy-text-to-clipboard";
  import Timer from "../Timer.svelte";
  import ZipReader from "../data/Zip_Reader.svelte";
  import DocsLink from "../Docs_Link.svelte";
  import { docs } from "src/utils/docs";
  import CopyIcon from "../icons/Copy.svelte";
  import ExternalLinkIcon from "../icons/ExternalLink.svelte";
  import { channelIDsSchema } from "src/utils/schema";
  import Done from "../Done.svelte";
  import Tutorial from "../Tutorial.svelte";
  import StepCarousel from "../StepCarousel.svelte";
  import { YOUTUBE_CHANNELS_FEED_URL } from "src/utils/constants";

  let lastStatusData: RuntimeMessage | undefined = undefined;
  let isRunning = $state(true);
  let ready = $state(false);
  let isRightSiteNow = $state(false);
  let status: { isError: boolean; msg?: string } = $state({ isError: false });
  let storageRemoveListener: () => void;
  let channelPathsText = $state("");
  let saveError = $state(false);
  let isStop = $state(false);
  let isSubRunning = $state(false);
  let channelPathsCount = $state(0);
  let lastChannelIDsTotal = $state(0);
  let failedCount = $state(0);
  let successCount = $state(0);
  let actionName = $state("");
  let tabChangeToastId: string | number = -1;
  let debugLogs: string[] = $state([]);

  function appendLog(line: string) {
    const time = new Date().toLocaleTimeString("vi-VN", { hour12: false });
    debugLogs = [...debugLogs.slice(-99), `[${time}] ${line}`];
  }

  async function stopFun() {
    isStop = true;
    await runtime.send({
      to: "content",
      status: { msg: "Stop signal sent", code: "stop" },
    });
  }

  async function collectSubs() {
    if (isRunning) {
      return false;
    }
    reset();

    actionName = "Collect Channel";

    const isRequestSent = await runtime.send({
      to: "content",
      status: { msg: "Collecting channel ids", code: "collecting" },
    });
    if (isRequestSent) {
      return true;
    } else {
      setStatus("Unable to sent collect signal to the content script", true);
      return false;
    }
  }

  async function collectAndWait() {
    await collectSubs();

    for (let index = 0; index < 30; index++) {
      await delay(500);
      if (!isRunning) {
        return true;
      }
    }
    setStatus(
      "Unable to get the subscriptions list from the content client",
      true,
    );
    return false;
  }

  async function filterUnSubs(mode = true) {
    const currentSubs: string[] = $channelIDs;
    if (!(await collectAndWait())) {
      return;
    }

    if ($channelIDs !== currentSubs) {
      const normalizedCurrentPageSubs = $channelIDs.map(normalizeChannelID);
      let notFoundList: string[];
      if (mode) {
        notFoundList = currentSubs.filter(
          (elem) => !normalizedCurrentPageSubs.includes(normalizeChannelID(elem)),
        );

        if (notFoundList.length === 0) {
          setStatus($_("allAlreadySubscribed"));
        }
      } else {
        notFoundList = currentSubs.filter((elem) =>
          normalizedCurrentPageSubs.includes(normalizeChannelID(elem)),
        );

        if (notFoundList.length === 0) {
          setStatus($_("noMatchToUnsubscribe"));
        }
      }

      saveChannelsIds(notFoundList.map(normalizeChannelID));
    }
    return;
  }

  async function waitingForResponse(msg: string, sec: number, ms: number) {
    let timeoutSub = true;
    for (let index = sec; index >= 0; index--) {
      setStatus(msg + " T-" + index);
      if (ready) {
        timeoutSub = false;
        break;
      }
      if (isStop) {
        return true;
      }
      await delay(ms);
    }

    return timeoutSub;
  }

  async function waitingForResponseReady(msg: string, sec = 10, ms = 1000) {
    if (await waitingForResponse(msg, sec, ms)) {
      return false;
    }

    if (!ready) {
      await readySignalSend();
    } else {
      return false;
    }

    if (await waitingForResponse("[Retry wait] " + msg, sec, ms)) {
      return false;
    }

    setStatus("Error: Content script did not responding", true);

    return true;
  }

  async function subUnSub(mode = true) {
    const un = mode ? "" : "un";
    if (isRunning) {
      return;
    }
    reset();

    try {
      setStatus($_("gettingCurrentChannels"));
      await filterUnSubs(mode);
      actionName = mode ? $_("subscribe") : $_("unsubscribe");

      if ($channelIDs.length === 0) {
        return;
      }

      isRunning = true;
      isSubRunning = true;

      const len = $channelIDs.length;
      lastChannelIDsTotal = len;
      const copyList = [...$channelIDs];

      setStatus(mode ? $_("startingSubscribe") : $_("startingUnsubscribe"));
      for (let indexMain = 0; indexMain < len; indexMain++) {
        const rawChannelID = copyList[indexMain];
        if (!rawChannelID) continue;
        const currentChannelID = normalizeChannelID(rawChannelID);
        // Sending webpage change action
        if (mode) {
          ready = false;
        }
        if (
          mode &&
          !(await runtime.send({
            to: "content",
            status: { code: "changeChannelID", channelID: currentChannelID },
          }))
        ) {
          setStatus("Unable to send messages to the client script", true);
          return;
        }

        if (
          mode &&
          (isStop ||
            (await waitingForResponseReady(
              `Waiting for the ready signal: ` + currentChannelID,
            )))
        ) {
          return;
        }
        // ------------------------------------

        // Sending subscribe, unsubscribe action
        ready = false;
        if (
          !(await runtime.send({
            to: "content",
            status: {
              channelID: currentChannelID.toLowerCase(),
              code: mode ? "subscribe" : "unsubscribe",
            },
          }))
        ) {
          setStatus("Unable to send messages to the client script", true);
          return;
        }
        if (
          isStop ||
          (await waitingForResponseReady(
            `Waiting for the ${un}subscribe signal: ` + copyList[indexMain],
          ))
        ) {
          return;
        }
        // ------------------------------------

        // Checking is subscribe, unsubscribe action successful
        if (
          lastStatusData &&
          lastStatusData.status.code ===
            (mode ? "subscribeSuccessful" : "unsubscribeSuccessful")
        ) {
          const sCList = channelPathsText
            .split(",")
            .map((v) => v.trim())
            .filter((v) => v.length > 0 && normalizeChannelID(v) !== currentChannelID);

          const l = channelsIdsParse(sCList);
          const parsedChannelIDs = await channelIDsSchema.parseAsync(l);
          channelIDs.set(parsedChannelIDs);

          successCount++;
        } else {
          failedCount++;
        }
      }

      setStatus("Done");
    } catch (error) {
      setStatus("Error: " + error, true);
      return;
    } finally {
      isSubRunning = false;
      isRunning = false;
      isRightSiteNow = await isRightSite();
      // channelsIdsStringSave();
    }
  }

  function setStatus(msg: string, isError = false) {
    status = { isError, msg };
  }

  function reset() {
    isRunning = false;
    isStop = false;
    isSubRunning = false;
    saveError = false;
    failedCount = 0;
    successCount = 0;
  }

  async function parseData(
    { status, to }: RuntimeMessage,
    sender?: chrome.runtime.MessageSender,
  ) {
    if (to !== "option") {
      return;
    }

    if (status.code === "debugLog") {
      appendLog(status.msg);
      return;
    }

    if (status.code !== "tabChanged") {
      setStatus("...");

      log.info(status);

      const statusText = "msg" in status ? status.msg : status.code;
      setStatus(statusText);
      appendLog(`[${status.code}] ${statusText}`);
    }

    lastStatusData = { status, to };

    switch (status.code) {
      case "loading":
      case "collecting":
        isRunning = true;
        return;
      case "stop":
        reset();
        return;
      case "ready":
        const tabId = sender?.tab?.id;
        if (tabId && !runtime.tabId) {
          runtime.tabId = tabId;
        }
        ready = true;
        if (!isSubRunning) await xpathSignalSend();
        return;
      case "unsubscribeSuccessful":
      case "subscribeSuccessful":
      case "accept":
        ready = true;
        isRunning = false;
        return;
      case "error":
        setStatus(status.msg, true);
        isRunning = false;
        ready = true;
        return;
      case "channelIDs":
        setStatus($_("collectedSaving"));
        saveChannelsIds(status.channelIDs);
        isRunning = false;
        setStatus($_("collectedSuccess"));
        return;
      case "langError":
        await stopFun();
        setStatus(status.msg, true);
        return;
      case "tabChanged":
        if (isRunning) {
          return;
        }
        isRightSiteNow = await isRightSite();
        if (!isRightSiteNow) {
          await stopFun();
          setStatus($_("refreshOrOpenYoutube"), true);
        }
        return;
      case "windowClose":
        window.close();
        return;
      default:
        return;
    }
  }

  function channelsIdsString(listStr: string[]) {
    channelPathsText = listStr.join(", ");
    channelPathsCount = listStr.length;
  }

  function saveChannelsIds(list: string[]) {
    channelsIdsString(list);
    channelIDs.set(list);
  }

  function channelsIdsParse(listStr: string[]) {
    channelsIdsString(listStr);
    return listStr;
  }

  function channelsIdsStringSave(listStr: string = channelPathsText) {
    const toastId = toast.loading("Saving...");
    const l = channelsIdsParse(
      listStr
        .split(",")
        .map((value) => normalizeChannelID(value))
        .filter((value) => value.length > 0),
    );
    if (l === undefined) {
      toast.error("Save unsuccessful", {
        id: toastId,
      });
      return;
    }
    channelIDs.set(l);
    toast.success("Save successful", {
      id: toastId,
    });
  }

  function channelsIdsTakeoutSave(cIds: string[]) {
    const toastId = toast.loading("Saving...");
    const l = channelsIdsParse(cIds);
    if (l === undefined) {
      toast.error("Save unsuccessful", {
        id: toastId,
      });
      return;
    }
    channelIDs.set(l);
    toast.success("Save successful", {
      id: toastId,
    });
  }

  async function readySignalSend() {
    // Ready signal
    await runtime.send({
      to: "content",
      status: {
        msg: "Is the content script ready?",
        code: "ready",
      },
    });
  }

  async function xpathSignalSend() {
    if (!$xpathsWritable) {
      setStatus(
        "Unable to send xPathValue signal to the content script...",
        true,
      );
      return;
    }
    await runtime.send({
      to: "content",
      status: {
        code: "xpathValues",
        xpathValues: $xpathsWritable,
      },
    });
  }

  onMount(async () => {
    storageRemoveListener = runtime.addListener(parseData);

    isRightSiteNow = await isRightSite();
    if (isRightSiteNow) {
      await readySignalSend();
    }

    channelsIdsParse($channelIDs);

    chrome.tabs.onActivated.addListener(async (activeInfo) => {
      if (activeInfo.tabId !== runtime.tabId) {
        if (tabChangeToastId === -1) {
          tabChangeToastId = toast.loading("Tab changed...");
        }
        toast.error(
          "Please do not change the tab while using this extension.",
          {
            id: tabChangeToastId,
            duration: 10000,
          },
        );
      } else {
        if (tabChangeToastId !== -1) {
          toast.dismiss(tabChangeToastId);
          tabChangeToastId = -1;
        }
      }
    });
  });

  chrome.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
    if (isRightSiteNow) {
      return;
    }

    if (tabId !== runtime.tabId || changeInfo.status !== "complete") {
      return;
    }

    isRightSiteNow = await isRightSite();
    if (isRightSiteNow) {
      await readySignalSend();
    }
  });

  onDestroy(() => {
    storageRemoveListener();
  });
</script>

{#if status.msg === "Done" && successCount / lastChannelIDsTotal >= 0.6}
  <Done />
{/if}

{#if !$closeTutorialWritable}
  <Tutorial bind:isRightSiteNow />
{/if}

{#if isRightSiteNow}
  <div class="space-y-2 relative">
    <div class="font-bold flex gap-1 items-center text-sm">
      {$_("data")}
      <DocsLink href={docs.dataSection} />
    </div>
    <div
      class="collapse collapse-arrow border border-base-300 bg-base-100 rounded-box w-full min-w-0"
    >
      <input id="data-collapse" name="data-collapse" type="checkbox" class="peer !min-h-8" />
      <div
        class="!min-h-8 !py-0 after:!top-4 gap-1 flex items-center collapse-title text-sm tracking-wider font-sans"
      >
        {$_("subscriptions")}:
        {#key channelPathsCount}
          <span in:blur>{channelPathsCount}</span>
        {/key}
      </div>
      <div class="collapse-content min-w-0 overflow-x-hidden">
        <span class="text-xs space-y-2">
          <p>
            {$_("enterOnlyChannelIds")} <span class="font-bold">@</span>.
          </p>
          <div class="flex justify-between items-center pb-1">
            <p>
              {$_("example")}
              <span class="font-bold">@youtube</span>,
              <span class="font-bold">@google</span>
            </p>
            <span
              class="tooltip tooltip-left"
              data-tip={$_("copyTooltip")}
            >
              <button
                class="btn btn-xs"
                onclick={() => {
                  const toastID = toast.loading($_("copyingToast"));
                  if (channelPathsText === "") {
                    toast.error($_("emptyListToast"), {
                      id: toastID,
                    });
                  } else if (copy(channelPathsText)) {
                    toast.success($_("copiedToast"), {
                      id: toastID,
                    });
                  } else {
                    toast.error($_("copyFailedToast"), {
                      id: toastID,
                    });
                  }
                }}><CopyIcon class="h-3 w-3" /></button
              ></span
            >
          </div>
        </span>
        <form
          onsubmit={(e) => {
            e.preventDefault();
            saveError = false;
            channelsIdsStringSave();
          }}
        >
          <textarea
            id="channel-ids-input"
            name="channel-ids"
            bind:value={channelPathsText}
            class="textarea textarea-accent w-full text-xs scrollbar-style"
            placeholder="@google, @youtube"
            required
          ></textarea>
          {#if saveError}
            <div class="alert alert-error shadow-lg mb-4">
              <span>{$_("inputErrorAt")}</span>
            </div>
          {/if}
          <button disabled={!ready || isSubRunning} class="btn w-full"
            >{$_("save")}
          </button>
        </form>
        <ZipReader {channelsIdsTakeoutSave} />
      </div>
    </div>
    <div>
      <div
        transition:slide
        class="font-bold flex items-center justify-between w-full h-6 mb-[2px]"
      >
        <div class="flex items-start gap-1 h-full text-sm">
          {$_("status")}
          {#if isRunning || !ready || isSubRunning}
            <div
              transition:blur
              class="tooltip tooltip-info"
              data-tip={isStop ? $_("pleaseWait") : $_("clickToStop")}
            >
              <button
                disabled={isStop}
                class="btn btn-xs flex normal-case"
                onclick={stopFun}
              >
                <span class="loading loading-infinity"></span>
                <span class="animate-pulse label-text">
                  {#if isStop}
                    <div transition:slide>{$_("wait")}</div>
                  {:else}
                    <div transition:slide>{$_("stop")}</div>
                  {/if}
                </span>
              </button>
            </div>
          {/if}
        </div>
        {#if failedCount !== 0 || successCount !== 0}
          <div
            transition:slide
            class="text-base-content/70 font-normal flex gap-1 text-[10px]"
          >
            <div class="flex gap-1 h-full">
              {$_("failed")}:
              {#key failedCount}
                <div in:blur class="text-error/80">{failedCount}</div>
              {/key}
            </div>
            <div class="flex gap-1 h-full">
              {$_("success")}:
              {#key successCount}
                <div in:blur class="text-success/80">
                  {successCount}
                </div>
              {/key}
            </div>
          </div>
        {/if}
      </div>
      <div
        style={`background-repeat: no-repeat; background-size: ${lastChannelIDsTotal !== 0 ? ((successCount + failedCount) / lastChannelIDsTotal) * 100 : 0}%`}
        class="border-blue-500/50 border-2 w-full py-2 px-2 rounded-md text-xs tracking-wider progress-bar"
      >
        {#if status.msg}
          <div class={status.isError ? "text-red-500" : undefined}>
            {status.msg}
          </div>
        {:else if !ready && !isSubRunning}
          <div transition:slide class="animate-bounce">
            {$_("waitingContentScript")}
          </div>
        {/if}
      </div>
    </div>
    <div class="w-full space-y-2">
      <div class="flex justify-between">
        <div class="font-bold flex items-center gap-1 text-sm">
          {$_("actions")}
          <DocsLink href={docs.action} />
        </div>
        {#if actionName !== ""}
          <div
            transition:blur
            class="font-normal text-base-content/70 flex gap-1 text-[10px]"
          >
            {#if !(isRunning || !ready || isSubRunning)}
              <span transition:blur>{$_("lastRun")}</span>
            {/if}
            <Timer bind:isRunning={isSubRunning} />
            <div>{actionName}</div>
          </div>
        {/if}
      </div>
      <button
        disabled={!isRightSiteNow || !ready || isSubRunning || isRunning}
        class="collect-channel-btn"
        onclick={collectSubs}
        >{$_("collectChannel")}
      </button>
      <button
        disabled={!channelPathsCount || isSubRunning || !ready || isRunning}
        class="subscribe-btn"
        onclick={() => subUnSub(true)}
        >{$_("subscribe")}
      </button>
      <button
        disabled={!channelPathsCount || isSubRunning || !ready || isRunning}
        class="unsubscribe-btn"
        onclick={() => subUnSub(false)}
        >{$_("unsubscribe")}
      </button>
    </div>
    <div
      class="collapse collapse-arrow border border-base-300 bg-base-100 rounded-box w-full min-w-0"
    >
      <input id="debug-log-collapse" name="debug-log-collapse" type="checkbox" class="peer !min-h-8" />
      <div
        class="!min-h-8 !py-0 after:!top-4 gap-1 flex items-center collapse-title text-xs font-mono"
      >
        Log ({debugLogs.length})
      </div>
      <div class="collapse-content space-y-1.5 min-w-0">
        <div class="flex justify-end gap-1">
          <button
            type="button"
            class="btn btn-xs"
            onclick={() => {
              if (debugLogs.length === 0) {
                toast.error("Log trống");
              } else if (copy(debugLogs.join("\n"))) {
                toast.success($_("copiedToast"));
              }
            }}>Copy</button
          >
          <button
            type="button"
            class="btn btn-xs btn-ghost"
            onclick={() => (debugLogs = [])}>Clear</button
          >
        </div>
        <pre
          class="bg-base-200 p-2 rounded text-[10px] leading-snug max-h-40 overflow-auto whitespace-pre-wrap break-all font-mono scrollbar-style"
        >{debugLogs.length > 0 ? debugLogs.join("\n") : "..."}</pre>
      </div>
    </div>
  </div>
{:else}
  <div
    class="text-justify space-y-5 justify-center flex flex-col items-center w-full h-[13rem]"
  >
    <a
      title={$_("openYoutubeTitle")}
      class="btn btn-success"
      target="_blank"
      rel="noreferrer"
      href={YOUTUBE_CHANNELS_FEED_URL}
      onclick={(e) => {
        e.preventDefault();
        chrome.tabs.create({ url: YOUTUBE_CHANNELS_FEED_URL });
        window.close();
      }}
    >
      <ExternalLinkIcon />
      {$_("openSubscriptions")}</a
    >
    <StepCarousel />
  </div>
{/if}
