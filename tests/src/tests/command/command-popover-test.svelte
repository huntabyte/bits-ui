<script lang="ts">
	import { Command, Popover } from "bits-ui";

	let { value = "" } = $props();
</script>

<div style="height: 100vh;"></div>
<Popover.Root>
	<Popover.Trigger data-testid="trigger">Open</Popover.Trigger>
	<Popover.Portal>
		<Popover.Content>
			<Command.Root {value}>
				<Command.Input aria-label="Search" />
				<Command.List data-testid="list" style="max-height: 120px; overflow-y: auto;">
					{#each Array.from({ length: 10 }, (_, i) => i) as i (i)}
						<Command.Item style="height: 40px;">Item {i}</Command.Item>
					{/each}
				</Command.List>
			</Command.Root>
		</Popover.Content>
	</Popover.Portal>
</Popover.Root>
<div style="height: 100vh;"></div>
