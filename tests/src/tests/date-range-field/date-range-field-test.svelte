<script lang="ts" module>
	import {
		DateRangeField,
		type DateRangeFieldInputProps,
		type DateRangeFieldRootProps,
		type WithoutChildrenOrChild,
	} from "bits-ui";
	export type DateRangeFieldTestProps = WithoutChildrenOrChild<DateRangeFieldRootProps> & {
		startProps?: Omit<DateRangeFieldInputProps, "type">;
		endProps?: Omit<DateRangeFieldInputProps, "type">;
		/** Store `undefined` instead of an incomplete range. */
		unsetIncomplete?: boolean;
	};
</script>

<script lang="ts">
	let {
		value,
		placeholder,
		startProps,
		endProps,
		unsetIncomplete = false,
		...restProps
	}: DateRangeFieldTestProps = $props();
</script>

<main>
	<div data-testid="value">{value}</div>
	<div data-testid="start-value">{value?.start}</div>
	<div data-testid="end-value">{value?.end}</div>
	<button data-testid="reset" onclick={() => (value = { start: undefined, end: undefined })}>
		reset
	</button>
	<DateRangeField.Root
		bind:value={
			() => value, (v) => (value = unsetIncomplete && !(v?.start && v.end) ? undefined : v)
		}
		bind:placeholder
		{...restProps}
		data-testid="root"
	>
		<DateRangeField.Label data-testid="label">Label</DateRangeField.Label>
		{#each ["start", "end"] as const as type (type)}
			{@const inputProps = type === "start" ? startProps : endProps}
			<DateRangeField.Input data-testid="{type}-input" {type} {...inputProps}>
				{#snippet children({ segments })}
					{#each segments as { part, value }, i (i)}
						<DateRangeField.Segment
							{part}
							data-testid={part === "literal" ? undefined : `${type}-${part}`}
						>
							{value}
						</DateRangeField.Segment>
					{/each}
				{/snippet}
			</DateRangeField.Input>
		{/each}
	</DateRangeField.Root>
</main>
