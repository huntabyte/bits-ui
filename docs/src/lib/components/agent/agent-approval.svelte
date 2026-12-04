<script lang="ts">
	import { Button } from "bits-ui";
	import type { AgentAction } from "bits-ui/experimental/agent";

	let {
		step,
		onApprove,
		onDeny,
	}: {
		step: AgentAction;
		onApprove: () => void;
		onDeny: () => void;
	} = $props();

	let denyBtn = $state<HTMLElement | null>(null);

	$effect(() => {
		denyBtn?.focus();
	});

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === "Escape") {
			event.preventDefault();
			onDeny();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div
	role="alertdialog"
	aria-modal="false"
	aria-label={step.confirm ?? "Approve action"}
	class="agent-approval-enter absolute inset-x-0 bottom-0 z-20 border-t-2 border-t-tertiary bg-background p-4 shadow-popover"
>
	<p class="text-sm font-semibold text-foreground">
		{step.confirm ?? "Approve this action?"}
	</p>
	<p class="mt-1 font-mono text-xs text-foreground-alt">
		{step.action} · {step.label ?? step.component}
	</p>
	<div class="mt-3 flex items-center justify-end gap-2">
		<Button.Root
			bind:ref={denyBtn}
			type="button"
			onclick={onDeny}
			class="inline-flex h-9 items-center justify-center rounded-button border border-border-input bg-background px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden"
		>
			Deny
		</Button.Root>
		<Button.Root
			type="button"
			onclick={onApprove}
			class="inline-flex h-9 items-center justify-center rounded-button bg-dark px-3.5 text-xs font-semibold text-background transition-colors hover:bg-dark/90 focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden"
		>
			Approve
		</Button.Root>
	</div>
</div>
