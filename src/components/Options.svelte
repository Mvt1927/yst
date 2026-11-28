<script lang="ts">
  import "src/options/styles.css";
  import "src/utils/i18n";
  import Footer from "./Footer.svelte";
  import Header from "./Header.svelte";
  import Main from "./Main.svelte";
  import Update_XPath from "./Update_XPath.svelte";
  import { onMount } from "svelte";
  import { runtime } from "src/utils/communication";
  import { Toaster } from "svelte-sonner";
  import ExpiredAlert from "./Expired_Alert.svelte";
  import { themeModeWritable } from "src/utils/storage";
  import OverLayer from "./Over_Layer.svelte";

  onMount(() => {
    runtime.fromMsg = "option";
  });
</script>

<Update_XPath />
<ExpiredAlert />
<div
  class="w-80 min-h-full py-3 px-3 items-center overflow-x-hidden justify-between flex flex-col gap-2 tracking-normal"
>
  <div class="w-full min-w-0">
    <Header />
    <Main />
  </div>
  <Footer />
</div>
<Toaster
  position="top-center"
  theme={$themeModeWritable}
  toastOptions={{
		class: "ring-1 ring-base-content !tracking-wider !font-bold !bg-base-300/40 !backdrop-blur !text-base-content",
	}}
/>
<OverLayer />
