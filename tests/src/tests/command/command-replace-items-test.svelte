<script lang="ts">
	import { Command } from "bits-ui";
	let { disabledReplacement = false }: { disabledReplacement?: boolean } = $props();
	let replaced = $state(false);
	let value = $state("previous");
</script>

<button onclick={() => (replaced = true)}>Replace items</button>
<Command.Root bind:value>
	<Command.Input aria-label="Search models" data-testid="input" />
	<Command.List>
		<Command.Viewport>
			{#if replaced}
				<Command.Item value="next" disabled={disabledReplacement} data-testid="next"
					>Next</Command.Item
				>
			{:else}
				<Command.Item value="previous" data-testid="previous">Previous</Command.Item>
			{/if}
		</Command.Viewport>
	</Command.List>
</Command.Root>
<output data-testid="selected-value">{value}</output>
