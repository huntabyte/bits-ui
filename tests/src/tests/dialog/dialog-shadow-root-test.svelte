<script lang="ts">
	import { Dialog, Popover } from "bits-ui";

	let { portalTo, withPopover = false }: { portalTo: HTMLElement; withPopover?: boolean } =
		$props();
</script>

<Dialog.Root>
	<Dialog.Trigger data-testid="trigger">open</Dialog.Trigger>
	<Dialog.Portal to={portalTo}>
		<Dialog.Content data-testid="content">
			<Dialog.Title>title</Dialog.Title>
			<!-- explicit tabindex: WebKit on macOS skips buttons on Tab by default -->
			<button data-testid="first" tabindex="0">first</button>
			<button data-testid="second" tabindex="0">second</button>
			<Dialog.Close data-testid="close">close</Dialog.Close>
			{#if withPopover}
				<Popover.Root>
					<Popover.Trigger data-testid="popover-trigger">popover</Popover.Trigger>
					<Popover.Portal>
						<Popover.Content trapFocus={false}>
							<button data-testid="in-popover">in popover</button>
						</Popover.Content>
					</Popover.Portal>
				</Popover.Root>
			{/if}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
