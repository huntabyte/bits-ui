<script lang="ts">
	import { Select } from "bits-ui";
	let {
		items,
		value = $bindable(""),
	}: { items: { value: string; label: string }[]; value?: string } = $props();
</script>

<Select.Root type="single" bind:value {items}>
	<Select.Trigger data-testid="trigger">open</Select.Trigger>
	<Select.Portal>
		<Select.Content data-testid="content">
			{#each items as item (item.value)}
				<Select.Item value={item.value} label={item.label}>{item.label}</Select.Item>
			{/each}
		</Select.Content>
	</Select.Portal>
</Select.Root>
<span data-testid="value">{value || "empty"}</span>
