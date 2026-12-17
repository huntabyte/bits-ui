<script lang="ts">
	import { Popover } from "bits-ui";

	let showFirst = $state(false);
	let showSecond = $state(false);
</script>

<button data-testid="toggle-first" onclick={() => (showFirst = !showFirst)}>first</button>
<button data-testid="toggle-second" onclick={() => (showSecond = !showSecond)}>second</button>

<div style="margin: 200px">
	<Popover.Root>
		{#if showFirst}
			<Popover.Trigger data-testid="trigger-1">trigger-1</Popover.Trigger>
		{/if}
		{#if showSecond}
			<Popover.Trigger data-testid="trigger-2">trigger-2</Popover.Trigger>
		{/if}
		<Popover.Portal>
			<Popover.Content data-testid="content">content</Popover.Content>
		</Popover.Portal>
	</Popover.Root>
</div>
