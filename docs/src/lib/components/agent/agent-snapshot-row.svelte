<script lang="ts">
	import type { AgentComponent } from "bits-ui/experimental/agent";
	import LockSimple from "phosphor-svelte/lib/LockSimple";
	import ShieldWarning from "phosphor-svelte/lib/ShieldWarning";
	import { formatSnapshotValue } from "./playback.js";

	let {
		item,
		flashKey = 0,
		showPath = false,
	}: {
		item: AgentComponent;
		flashKey?: number;
		showPath?: boolean;
	} = $props();

	const valueText = $derived(formatSnapshotValue(item));
	const pathText = $derived.by(() => {
		if (!showPath) return "";
		return [item.section, item.row].filter(Boolean).join(" > ");
	});
</script>

<div
	class="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-baseline gap-x-2.5 px-4 py-2 font-mono text-xs"
>
	<span class="truncate text-foreground-alt">{item.ref}</span>

	<div class="min-w-0">
		<div class="flex items-baseline gap-2">
			<span class="truncate font-medium text-foreground">
				{item.label ?? item.component}
			</span>
			<span class="shrink-0 text-foreground-alt">{item.component}</span>
		</div>
		{#if pathText}
			<div class="mt-0.5 truncate text-foreground-alt">{pathText}</div>
		{/if}
	</div>

	<div class="flex shrink-0 items-center gap-1.5">
		{#if valueText !== null}
			{#key flashKey}
				<span
					class="max-w-[140px] truncate rounded px-1 py-0.5 text-foreground {flashKey > 0
						? 'agent-value-flash'
						: ''}"
				>
					{valueText}
				</span>
			{/key}
		{/if}
		{#if item.secret}
			<span
				class="inline-flex items-center text-foreground-alt"
				title="Secret field (value redacted)"
				aria-label="Secret"
			>
				<LockSimple class="size-3.5" weight="bold" />
			</span>
		{/if}
		{#if item.confirm}
			<span
				class="inline-flex items-center text-foreground-alt"
				title={item.confirm}
				aria-label="Requires approval"
			>
				<ShieldWarning class="size-3.5" weight="bold" />
			</span>
		{/if}
		{#if item.disabled}
			<span class="text-foreground-alt">disabled</span>
		{/if}
	</div>
</div>
