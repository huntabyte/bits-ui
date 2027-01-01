<script lang="ts">
	import { Button } from "bits-ui";
	import Check from "phosphor-svelte/lib/Check";
	import LockSimple from "phosphor-svelte/lib/LockSimple";
	import Play from "phosphor-svelte/lib/Play";
	import X from "phosphor-svelte/lib/X";

	export type AgentStepStatus = "idle" | "running" | "done" | "blocked" | "failed";

	let {
		status = "idle",
		target,
		call,
		result = null,
		reserveResultLine = false,
		onRun,
		runDisabled = false,
		runLabel,
	}: {
		status?: AgentStepStatus;
		target: string;
		call: string;
		result?: string | null;
		reserveResultLine?: boolean;
		onRun?: () => void;
		runDisabled?: boolean;
		runLabel?: string;
	} = $props();
</script>

<div class="flex items-start gap-2.5 px-4 py-2.5 font-mono text-xs">
	<span class="mt-0.5 flex size-4 shrink-0 items-center justify-center" aria-hidden="true">
		{#if status === "running"}
			<span class="agent-dot-pulse size-2 rounded-full bg-tertiary"></span>
		{:else if status === "done"}
			<Check class="size-3.5 text-foreground" weight="bold" />
		{:else if status === "blocked"}
			<LockSimple class="size-3.5 text-foreground-alt" weight="bold" />
		{:else if status === "failed"}
			<X class="size-3.5 text-destructive" weight="bold" />
		{:else}
			<span class="size-2 rounded-full border border-foreground-alt/60"></span>
		{/if}
	</span>

	<div class="min-w-0 flex-1 leading-relaxed">
		<div class="break-words">
			<span class="font-medium text-foreground">{target}</span><span
				class="text-foreground-alt">.{call}</span
			>
		</div>
		{#if result || reserveResultLine}
			<div
				class="mt-0.5 min-h-[1rem] text-xs {status === 'failed'
					? 'text-destructive'
					: 'text-foreground-alt'}"
			>
				{result ?? ""}
			</div>
		{/if}
	</div>

	{#if onRun}
		<Button.Root
			type="button"
			onclick={onRun}
			disabled={runDisabled}
			aria-label={runLabel ?? `Run ${target}.${call}`}
			class="inline-flex size-7 shrink-0 items-center justify-center rounded-button border border-border-input bg-background text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden disabled:opacity-40"
		>
			<Play class="size-3" weight="fill" />
		</Button.Root>
	{/if}
</div>
