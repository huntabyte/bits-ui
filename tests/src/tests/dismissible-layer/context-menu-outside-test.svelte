<script lang="ts">
	import { ContextMenu, Popover } from "bits-ui";
</script>

<Popover.Root>
	<Popover.Trigger data-testid="trigger">open</Popover.Trigger>
	<Popover.Portal>
		<Popover.Content data-testid="content">content</Popover.Content>
	</Popover.Portal>
</Popover.Root>

<ContextMenu.Root>
	<ContextMenu.Trigger
		data-testid="outside-context-trigger"
		style="position: absolute; bottom: 0; right: 0"
	>
		outside
	</ContextMenu.Trigger>
</ContextMenu.Root>
