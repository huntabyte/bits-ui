<script lang="ts" module>
	import { Slider } from "bits-ui";

	export type SliderDefaultValueTestProps = {
		type: "single" | "multiple";
		initialValue?: number | number[];
		min?: number;
		onValueChange?: (value: number | number[]) => void;
	};
</script>

<script lang="ts">
	let { type, initialValue, min, onValueChange }: SliderDefaultValueTestProps = $props();

	// no fallback: the slider has to provide the default
	let value = $state(initialValue);
</script>

{#snippet thumbs({ thumbItems }: { thumbItems: { index: number }[] })}
	{#each thumbItems as { index } (index)}
		<Slider.Thumb {index} aria-label="Volume" data-testid="thumb" />
	{/each}
{/snippet}

<main>
	{#if type === "single"}
		<Slider.Root
			type="single"
			bind:value={value as number}
			{min}
			{onValueChange}
			children={thumbs}
		/>
	{:else}
		<Slider.Root
			type="multiple"
			bind:value={value as number[]}
			{min}
			{onValueChange}
			children={thumbs}
		/>
	{/if}
	<p data-testid="value">{String(JSON.stringify(value))}</p>
	<button data-testid="clear" onclick={() => (value = undefined)}>Clear</button>
</main>
