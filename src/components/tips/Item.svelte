<script lang="ts">
  interface Props {
    text: string;
    href: string;
    title: string;
    children?: import("svelte").Snippet;
  }

  let {
    text,
    href,
    title,
    children
  }: Props = $props();
</script>

<a
  target="_blank"
  rel="noreferrer"
  {href}
  {title}
  class="flex flex-col justify-center items-center h-28 w-full btn gap-2 p-3 btn-info text-xs leading-snug"
>
  {@render children?.()}
  <div class="text-center space-y-2">
    <p>
      {text}
    </p>
  </div>
</a>
