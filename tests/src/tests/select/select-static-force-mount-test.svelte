<script lang="ts">
	import "../../app.css";
	import { Select } from "bits-ui";

	const items = Array.from({ length: 50 }, (_, i) => ({
		value: String(i),
		label: `Item ${i}`,
	}));
</script>

<Select.Root type="single" value="40" {items}>
	<Select.Trigger data-testid="trigger">Open</Select.Trigger>
	<Select.ContentStatic forceMount>
		{#snippet child({ props, open })}
			{#if open}
				<div {...props}>
					<Select.ScrollUpButton data-testid="scroll-up-button">up</Select.ScrollUpButton>
					<Select.Viewport data-testid="viewport" style="max-height: 200px">
						{#each items as item (item.value)}
							<Select.Item {...item} data-testid={`item-${item.value}`}>
								{item.label}
							</Select.Item>
						{/each}
					</Select.Viewport>
					<Select.ScrollDownButton data-testid="scroll-down-button">
						down
					</Select.ScrollDownButton>
				</div>
			{/if}
		{/snippet}
	</Select.ContentStatic>
</Select.Root>
