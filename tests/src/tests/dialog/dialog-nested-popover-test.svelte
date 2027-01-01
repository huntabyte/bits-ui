<script lang="ts">
	import { Dialog, Popover } from "bits-ui";

	let {
		dialogPortalDisabled = false,
		popoverPortalDisabled = false,
	}: { dialogPortalDisabled?: boolean; popoverPortalDisabled?: boolean } = $props();
</script>

<button data-testid="behind">Behind the dialog</button>

<Dialog.Root>
	<Dialog.Trigger data-testid="trigger">Open dialog</Dialog.Trigger>
	<Dialog.Portal disabled={dialogPortalDisabled}>
		<Dialog.Content data-testid="content">
			<button data-testid="first">First</button>
			<Popover.Root>
				<Popover.Trigger data-testid="popover-trigger">Open popover</Popover.Trigger>
				<Popover.Portal disabled={popoverPortalDisabled}>
					<Popover.Content data-testid="popover-content" trapFocus={false}>
						<button data-testid="in-popover">In popover</button>
					</Popover.Content>
				</Popover.Portal>
			</Popover.Root>
			<button data-testid="last">Last</button>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>

<button data-testid="after">After the dialog</button>
