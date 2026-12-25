<script lang="ts">
	import type { Snippet } from "svelte";
	import { watch } from "runed";

	let {
		content,
		enabled,
		onPlaced,
	}: {
		content?: Snippet<
			[{ props: Record<string, unknown>; wrapperProps: Record<string, unknown> }]
		>;
		enabled: boolean;
		onPlaced?: () => void;
	} = $props();

	// Force-mounted content can open more than once without remounting.
	watch(
		() => enabled,
		(active) => {
			if (active) onPlaced?.();
		}
	);
</script>

{@render content?.({ props: {}, wrapperProps: {} })}
