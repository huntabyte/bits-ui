<script lang="ts">
	import { Button } from "bits-ui";
	import CaretDown from "phosphor-svelte/lib/CaretDown";
	import CaretRight from "phosphor-svelte/lib/CaretRight";
	import JsonTree from "./json-tree.svelte";

	let {
		value,
		keyName,
		depth = 0,
		defaultOpenDepth = 2,
		isLast = true,
	}: {
		value: unknown;
		keyName?: string;
		depth?: number;
		defaultOpenDepth?: number;
		isLast?: boolean;
	} = $props();

	const isArray = $derived(Array.isArray(value));
	const isObject = $derived(value !== null && typeof value === "object" && !isArray);
	const isExpandable = $derived(isArray || isObject);

	const entries = $derived.by<[string, unknown][]>(() => {
		if (isArray) {
			return (value as unknown[]).map((v, i) => [String(i), v]);
		}
		if (isObject) {
			return Object.entries(value as Record<string, unknown>);
		}
		return [];
	});

	let open = $state(depth < defaultOpenDepth);

	const openBracket = $derived(isArray ? "[" : "{");
	const closeBracket = $derived(isArray ? "]" : "}");
	const summaryLabel = $derived.by(() => {
		if (isArray) {
			return `${entries.length} ${entries.length === 1 ? "item" : "items"}`;
		}
		return `${entries.length} ${entries.length === 1 ? "key" : "keys"}`;
	});
</script>

<div class="font-mono text-xs leading-5">
	{#if isExpandable}
		{#if entries.length === 0}
			<div class="flex items-baseline pl-4">
				{#if keyName !== undefined}
					<span class="text-foreground">"{keyName}"</span><span
						class="mr-1 text-foreground-alt">:</span
					>
				{/if}
				<span class="text-foreground-alt">{openBracket}{closeBracket}</span
				>{#if !isLast}<span class="text-foreground-alt">,</span>{/if}
			</div>
		{:else}
			<div class="flex items-start">
				<Button.Root
					type="button"
					onclick={() => (open = !open)}
					aria-expanded={open}
					aria-label={open ? "Collapse node" : "Expand node"}
					class="mt-0.5 mr-1 inline-flex size-4 shrink-0 items-center justify-center rounded text-foreground-alt transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-hidden"
				>
					{#if open}
						<CaretDown class="size-3" weight="bold" />
					{:else}
						<CaretRight class="size-3" weight="bold" />
					{/if}
				</Button.Root>

				<div class="min-w-0 flex-1">
					<button
						type="button"
						onclick={() => (open = !open)}
						class="inline-flex flex-wrap items-baseline text-left hover:underline"
					>
						{#if keyName !== undefined}
							<span class="text-foreground">"{keyName}"</span><span
								class="mr-1 text-foreground-alt">:</span
							>
						{/if}
						<span class="text-foreground-alt">{openBracket}</span>
						{#if !open}
							<span class="mx-1 text-foreground-alt">{summaryLabel}</span>
							<span class="text-foreground-alt">{closeBracket}</span
							>{#if !isLast}<span class="text-foreground-alt">,</span>{/if}
						{/if}
					</button>

					{#if open}
						<div class="ml-1.5 border-l border-border pl-2.5">
							{#each entries as [k, v], i (k)}
								<JsonTree
									value={v}
									keyName={isArray ? undefined : k}
									depth={depth + 1}
									{defaultOpenDepth}
									isLast={i === entries.length - 1}
								/>
							{/each}
						</div>
						<div class="text-foreground-alt">
							{closeBracket}{#if !isLast},{/if}
						</div>
					{/if}
				</div>
			</div>
		{/if}
	{:else}
		<div class="flex flex-wrap items-baseline pl-5 break-all">
			{#if keyName !== undefined}
				<span class="text-foreground">"{keyName}"</span><span
					class="mr-1 text-foreground-alt">:</span
				>
			{/if}
			{#if typeof value === "string"}
				<span class="text-[#0040A7] dark:text-[#E3D891]">{JSON.stringify(value)}</span>
			{:else if typeof value === "number" || typeof value === "boolean"}
				<span class="text-[#0f766e] dark:text-[#5BA2D0]">{String(value)}</span>
			{:else}
				<span class="text-foreground-alt">{String(value)}</span>
			{/if}{#if !isLast}<span class="text-foreground-alt">,</span>{/if}
		</div>
	{/if}
</div>
