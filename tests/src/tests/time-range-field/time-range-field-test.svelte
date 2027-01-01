<script lang="ts" module>
	import type { Time } from "@internationalized/date";
	import {
		TimeRangeField,
		type TimeValue,
		type TimeRangeFieldInputProps,
		type TimeRangeFieldRootProps,
		type WithoutChildrenOrChild,
	} from "bits-ui";

	export type TimeRangeFieldTestProps<T extends TimeValue = Time> = WithoutChildrenOrChild<
		TimeRangeFieldRootProps<T>
	> & {
		startProps?: Omit<TimeRangeFieldInputProps, "type">;
		endProps?: Omit<TimeRangeFieldInputProps, "type">;
		/** Store `undefined` instead of an incomplete range. */
		unsetIncomplete?: boolean;
	};

	type T = unknown;
</script>

<script lang="ts" generics="T extends TimeValue = Time">
	let {
		value,
		placeholder,
		startProps,
		endProps,
		unsetIncomplete = false,
		...restProps
	}: TimeRangeFieldTestProps<T> = $props();
</script>

<main>
	<div data-testid="value">{value}</div>
	<div data-testid="start-value">{value?.start?.toString()}</div>
	<div data-testid="end-value">{value?.end?.toString()}</div>
	<button data-testid="reset" onclick={() => (value = { start: undefined, end: undefined })}>
		reset
	</button>
	<TimeRangeField.Root
		bind:value={
			() => value, (v) => (value = unsetIncomplete && !(v?.start && v.end) ? undefined : v)
		}
		bind:placeholder
		{...restProps}
		data-testid="root"
	>
		<TimeRangeField.Label data-testid="label">Label</TimeRangeField.Label>
		{#each ["start", "end"] as const as type (type)}
			{@const inputProps = type === "start" ? startProps : endProps}
			<TimeRangeField.Input data-testid="{type}-input" {type} {...inputProps}>
				{#snippet children({ segments })}
					{#each segments as { part, value }, i (i)}
						<TimeRangeField.Segment
							{part}
							data-testid={part === "literal" ? undefined : `${type}-${part}`}
						>
							{value}
						</TimeRangeField.Segment>
					{/each}
				{/snippet}
			</TimeRangeField.Input>
		{/each}
	</TimeRangeField.Root>
</main>
