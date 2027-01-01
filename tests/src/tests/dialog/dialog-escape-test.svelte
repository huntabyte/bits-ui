<script lang="ts">
	import { DateField, Dialog, Popover, Select, TimeField } from "bits-ui";
	import { parseZonedDateTime } from "@internationalized/date";
	import type { DialogTestProps } from "./dialog-test.svelte";

	let {
		contentProps = {},
		popoverContentProps = {},
	}: DialogTestProps & {
		popoverContentProps?: Omit<Popover.ContentProps, "children" | "child">;
	} = $props();

	const value = parseZonedDateTime("2024-01-15T10:30:45[America/New_York]");
	let suggestionsOpen = $state(true);
</script>

<Dialog.Root>
	<Dialog.Trigger data-testid="trigger">open</Dialog.Trigger>
	<Dialog.Portal>
		<Dialog.Content data-testid="content" {...contentProps}>
			<input
				data-testid="autocomplete"
				onkeydown={(e) => {
					if (e.key !== "Escape" || !suggestionsOpen) return;
					e.preventDefault();
					suggestionsOpen = false;
				}}
			/>
			{#if suggestionsOpen}
				<div data-testid="suggestions">suggestions</div>
			{/if}
			<DateField.Root {value} granularity="second" hourCycle={12}>
				<DateField.Input>
					{#snippet children({ segments })}
						{#each segments as { part, value }, i (i)}
							<DateField.Segment
								{part}
								data-testid={part === "literal" ? undefined : `date-${part}`}
							>
								{value}
							</DateField.Segment>
						{/each}
					{/snippet}
				</DateField.Input>
			</DateField.Root>
			<TimeField.Root {value} granularity="second" hourCycle={12}>
				<TimeField.Input>
					{#snippet children({ segments })}
						{#each segments as { part, value }, i (i)}
							<TimeField.Segment
								{part}
								data-testid={part === "literal" ? undefined : `time-${part}`}
							>
								{value}
							</TimeField.Segment>
						{/each}
					{/snippet}
				</TimeField.Input>
			</TimeField.Root>
			<Select.Root type="single">
				<Select.Trigger data-testid="select-trigger">select</Select.Trigger>
				<Select.Portal>
					<Select.Content data-testid="select-content">
						<Select.Item value="a" label="A">A</Select.Item>
					</Select.Content>
				</Select.Portal>
			</Select.Root>
			<Popover.Root>
				<Popover.Trigger data-testid="popover-trigger">popover</Popover.Trigger>
				<Popover.Portal>
					<Popover.Content data-testid="popover-content" {...popoverContentProps}>
						popover
					</Popover.Content>
				</Popover.Portal>
			</Popover.Root>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
