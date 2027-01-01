<script lang="ts">
	import { Combobox, Select } from "bits-ui";

	let {
		combobox,
		multiple,
		onValueChange,
	}: {
		combobox: boolean;
		multiple: boolean;
		onValueChange: (value: string | string[]) => void;
	} = $props();

	const Root = $derived(combobox ? Combobox.Root : Select.Root);
	const Content = $derived(combobox ? Combobox.Content : Select.Content);
	const Item = $derived(combobox ? Combobox.Item : Select.Item);
	const rootProps = $derived(
		multiple
			? { type: "multiple" as const, value: ["morning"] }
			: { type: "single" as const, value: "morning" }
	);
	let disabled = $state(false);
</script>

<button data-testid="disable-option" onclick={() => (disabled = true)}>Disable afternoon</button>
<Root {...rootProps} {onValueChange}>
	{#if combobox}
		<Combobox.Input data-testid="control" aria-label="Time" />
	{:else}
		<Select.Trigger data-testid="control">Time</Select.Trigger>
	{/if}
	<Content>
		<Item value="morning" label="Morning">Morning</Item>
		<Item data-testid="afternoon" value="afternoon" label="Afternoon" {disabled}>Afternoon</Item
		>
	</Content>
</Root>
