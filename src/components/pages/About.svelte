<script>
  import { _ } from "svelte-i18n";
  import packageJson from "../../../package.json" with { type: "json" };
  import { REPO_URL } from "src/utils/constants";
  import SliderTips from "../tips/Slider_Tips.svelte";
  import TutorialCard from "../Tutorial_Card.svelte";
  import BDIcon from "../icons/BD_Icon.svelte";

  const { name, version } = chrome.runtime.getManifest();
  const extensionID = chrome.runtime.id;

  const author = packageJson.author;
  const authorEmail = typeof author === "object" && author !== null ? author.email : author;
</script>

<div class="text-xs">
  <div><span class="font-bold">{$_("appName")}:</span> {name}</div>
  <div><span class="font-bold">ID:</span> {extensionID}</div>
  <div><span class="font-bold">{$_("version")}:</span> v{version}</div>
  <div class="text-success font-semibold my-0.5">{$_("forkNote")}</div>
  <div>
    <span class="font-bold">Email:</span>
    <a
      class="link link-hover"
      href={`mailto:${authorEmail}`}
      rel="noreferrer"
      target="_blank">{authorEmail}</a
    >
  </div>
  <div>
    <span class="font-bold">{$_("sourceCode")}:</span>
    <a class="link link-hover" href={`https://${REPO_URL}`} rel="noreferrer" target="_blank"
    >{REPO_URL}</a
    >
  </div>
  <div>
    <span class="font-bold">Blogs:</span>
    <a
      class="link link-hover"
      href="https://biplobsd.github.io"
      rel="noreferrer"
      target="_blank">biplobsd.github.io</a
    >
  </div>
  <div>
    <span class="font-bold">{$_("originalAuthor")}:</span>
    <a
      class="link link-hover"
      href="https://github.com/biplobsd"
      rel="noreferrer"
      target="_blank">Biplob Kumar Sutradhar</a
    >
  </div>
  <a class="link link-hover font-bold flex justify-start gap-1 my-1 items-center" href="https://en.wikipedia.org/wiki/Bangladesh"
     rel="noreferrer"
     target="_blank" title="Open Bangladesh Wikipedia page">Made in
    <BDIcon />
    Bangladesh
  </a>
  <divider class="divider !my-1"></divider>
  <div class="pb-2">
    <TutorialCard closingProgress={100} />
  </div>
  <div class="w-full">
    <SliderTips />
  </div>
</div>