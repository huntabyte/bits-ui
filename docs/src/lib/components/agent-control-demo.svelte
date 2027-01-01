<script lang="ts">
	import { Button, Input, Label, Select, Switch } from "bits-ui";
	import {
		createAgent,
		type AgentAction,
		type AgentToolCallEvent,
	} from "bits-ui/experimental/agent";
	import ArrowCounterClockwise from "phosphor-svelte/lib/ArrowCounterClockwise";
	import CaretUpDown from "phosphor-svelte/lib/CaretUpDown";
	import Check from "phosphor-svelte/lib/Check";
	import Play from "phosphor-svelte/lib/Play";
	import { ringElement, sleep } from "./agent/playback.js";

	let cardEl = $state<HTMLElement | null>(null);
	let projectName = $state("Apollo");
	let region = $state("us-east");
	let autoDeploy = $state(false);
	let deployedAt = $state<string | null>(null);

	const regions = [
		{ value: "us-east", label: "US East (Virginia)" },
		{ value: "eu-central", label: "EU Central (Frankfurt)" },
		{ value: "ap-northeast", label: "Asia Pacific (Tokyo)" },
	];

	const regionLabel = $derived(regions.find((r) => r.value === region)?.label ?? "Select region");

	// Driven directly by `onToolCall` + `onAction`
	let activeCalls = $state(0);
	let controlActive = $state(false);
	let statusText = $state("Reading controls");
	let lastNote = $state<string | null>(null);
	let busy = $state(false);

	let activeAbort: (() => void) | null = null;
	let fadeTimer: ReturnType<typeof setTimeout> | null = null;
	let clearRing: (() => void) | null = null;
	let runToken = 0;

	function describeAction(action: AgentAction): string {
		const target = action.label ?? action.component;
		switch (action.action) {
			case "setValue":
				return `Setting ${target}`;
			case "setChecked":
				return `${action.args[0] ? "Enabling" : "Disabling"} ${target}`;
			case "press":
				return `Pressing ${target}`;
			default:
				return `${action.action} ${target}`;
		}
	}

	function handleToolCall(event: AgentToolCallEvent) {
		if (event.phase === "start") {
			if (fadeTimer) {
				clearTimeout(fadeTimer);
				fadeTimer = null;
			}
			activeCalls++;
			controlActive = true;
			activeAbort = event.abort;
			statusText =
				event.tool === "snapshot"
					? "Reading controls"
					: event.tool === "query"
						? "Searching controls"
						: "Running actions";
		} else {
			activeCalls = Math.max(0, activeCalls - 1);
			if (activeCalls === 0) activeAbort = null;
			if (activeCalls === 0 && !busy) {
				if (fadeTimer) clearTimeout(fadeTimer);
				fadeTimer = setTimeout(() => {
					fadeTimer = null;
					if (activeCalls === 0 && !busy) {
						controlActive = false;
					}
				}, 900);
			}
		}
	}

	const agent = createAgent({
		root: () => cardEl,
		includeNative: false,
		onToolCall: handleToolCall,
		onAction(event) {
			if (event.phase === "before") {
				statusText = describeAction(event.action);
				clearRing?.();
				clearRing = ringElement(event.element ?? null);
			} else {
				clearRing?.();
				clearRing = null;
			}
		},
	});

	$effect(() => {
		return () => {
			runToken++;
			activeAbort?.();
			clearRing?.();
			if (fadeTimer) clearTimeout(fadeTimer);
		};
	});

	async function runDemo() {
		if (busy) return;
		const token = ++runToken;
		busy = true;
		lastNote = null;

		const steps = [
			{ ref: "Project name", action: "setValue", args: ["Atlas Cloud"] },
			{ ref: "Region", action: "setValue", args: ["EU Central"] },
			{ ref: "Auto-deploy", action: "setChecked", args: [true] },
			{ ref: "Deploy", action: "press" },
		];

		try {
			for (const step of steps) {
				if (token !== runToken) return;
				const res = await agent.act({ steps: [step] });
				if (token !== runToken) return;
				if (!res.ok) {
					lastNote = res.error ?? "Stopped";
					return;
				}
				await sleep(650);
			}
			if (token === runToken) {
				lastNote = "Completed 4 steps";
			}
		} finally {
			if (token === runToken) {
				busy = false;
				if (activeCalls === 0) {
					if (fadeTimer) clearTimeout(fadeTimer);
					fadeTimer = setTimeout(() => {
						fadeTimer = null;
						if (activeCalls === 0 && !busy) {
							controlActive = false;
						}
					}, 900);
				}
			}
		}
	}

	async function runQueryDemo() {
		if (busy) return;
		const res = await agent.query({ text: "Region" });
		const count = res.components?.length ?? 0;
		lastNote = `query("Region") found ${count} ${count === 1 ? "control" : "controls"}`;
	}

	function stopControl() {
		runToken++;
		activeAbort?.();
		activeAbort = null;
		clearRing?.();
		clearRing = null;
		busy = false;
		activeCalls = 0;
		if (fadeTimer) {
			clearTimeout(fadeTimer);
			fadeTimer = null;
		}
		controlActive = false;
		lastNote = "Stopped by user";
	}

	function resetDemo() {
		stopControl();
		projectName = "Apollo";
		region = "us-east";
		autoDeploy = false;
		deployedAt = null;
		lastNote = null;
	}
</script>

<div
	bind:this={cardEl}
	class="relative my-6 overflow-hidden rounded-xl border border-border bg-background-alt"
>
	<!-- Scoped Bits UI-themed control frame (hidden from agent discovery) -->
	<div
		data-agent-hidden
		aria-live="polite"
		class="pointer-events-none absolute inset-0 z-20 rounded-xl transition-opacity duration-200 {controlActive
			? 'opacity-100'
			: 'opacity-0'}"
	>
		<div class="bits-agent-frame absolute inset-0 rounded-xl"></div>

		{#if controlActive}
			<div class="absolute bottom-3 left-1/2 -translate-x-1/2">
				<div
					class="pointer-events-auto flex items-center gap-2 rounded-full border border-tertiary/45 bg-background/95 py-1 pr-1 pl-3 text-xs shadow-md backdrop-blur-md"
				>
					<span class="relative flex size-2 shrink-0">
						<span
							class="absolute inline-flex h-full w-full animate-ping rounded-full bg-tertiary opacity-75"
						></span>
						<span class="relative inline-flex size-2 rounded-full bg-tertiary"></span>
					</span>
					<span class="font-medium whitespace-nowrap text-foreground">
						Agent in control
					</span>
					<span class="text-foreground-alt/40">·</span>
					<span class="max-w-[180px] truncate font-mono text-[11px] text-foreground-alt">
						{statusText}
					</span>
					<button
						type="button"
						onclick={stopControl}
						class="ml-0.5 inline-flex h-5.5 items-center rounded-full bg-tertiary px-2.5 text-[11px] font-medium text-neutral-950 transition-opacity hover:opacity-90"
					>
						Stop
					</button>
				</div>
			</div>
		{/if}
	</div>

	<!-- Demo toolbar (hidden from agent) -->
	<div
		data-agent-hidden
		class="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-4 py-2.5"
	>
		<div class="flex items-center gap-2">
			<button
				type="button"
				onclick={runDemo}
				disabled={busy}
				class="inline-flex h-7 items-center gap-1.5 rounded-md bg-dark px-2.5 text-xs font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-50"
			>
				<Play class="size-3" weight="fill" />
				Run agent
			</button>
			<button
				type="button"
				onclick={runQueryDemo}
				disabled={busy}
				class="inline-flex h-7 items-center rounded-md border border-border-input bg-background px-2.5 font-mono text-xs text-foreground transition-colors hover:bg-muted disabled:opacity-50"
			>
				query()
			</button>
			<button
				type="button"
				onclick={resetDemo}
				aria-label="Reset demo"
				class="inline-flex size-7 items-center justify-center rounded-md border border-border-input bg-background text-foreground-alt transition-colors hover:bg-muted hover:text-foreground"
			>
				<ArrowCounterClockwise class="size-3.5" />
			</button>
		</div>

		{#if lastNote}
			<span class="font-mono text-[11px] text-foreground-alt">{lastNote}</span>
		{/if}
	</div>

	<!-- Real Bits UI controls driven by the agent -->
	<div class="grid gap-4 p-5 pb-14 sm:grid-cols-2">
		<div class="space-y-1.5">
			<Label.Root for="control-demo-name" class="text-xs font-medium text-foreground">
				Project name
			</Label.Root>
			<Input.Root
				id="control-demo-name"
				bind:value={projectName}
				class="flex h-9 w-full rounded-md border border-border-input bg-background px-3 text-sm text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-foreground/20"
			/>
		</div>

		<div class="space-y-1.5">
			<Label.Root class="text-xs font-medium text-foreground">Region</Label.Root>
			<Select.Root type="single" bind:value={region} items={regions}>
				<Select.Trigger
					aria-label="Region"
					class="flex h-9 w-full items-center justify-between rounded-md border border-border-input bg-background px-3 text-sm text-foreground"
				>
					<span class="truncate">{regionLabel}</span>
					<CaretUpDown class="size-3.5 text-foreground-alt" />
				</Select.Trigger>
				<Select.Portal>
					<Select.Content
						sideOffset={4}
						class="z-50 min-w-[var(--bits-select-anchor-width)] rounded-lg border border-border bg-background p-1 shadow-popover"
					>
						{#each regions as item (item.value)}
							<Select.Item
								value={item.value}
								label={item.label}
								class="flex cursor-pointer items-center justify-between rounded-md px-2.5 py-1.5 text-sm text-foreground data-[highlighted]:bg-muted"
							>
								{#snippet children({ selected })}
									<span>{item.label}</span>
									{#if selected}
										<Check class="size-3.5 text-foreground" />
									{/if}
								{/snippet}
							</Select.Item>
						{/each}
					</Select.Content>
				</Select.Portal>
			</Select.Root>
		</div>

		<div
			class="flex items-center justify-between rounded-lg border border-border bg-background px-3.5 py-2.5"
		>
			<Label.Root for="control-demo-autodeploy" class="text-xs font-medium text-foreground">
				Auto-deploy
			</Label.Root>
			<Switch.Root
				id="control-demo-autodeploy"
				bind:checked={autoDeploy}
				class="inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent bg-dark-10 px-0.5 transition-colors data-[state=checked]:bg-dark"
			>
				<Switch.Thumb
					class="pointer-events-none block size-4 rounded-full bg-background shadow-sm transition-transform data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0"
				/>
			</Switch.Root>
		</div>

		<div class="flex items-center justify-between gap-3">
			<Button.Root
				type="button"
				onclick={() => {
					deployedAt = new Date().toLocaleTimeString([], {
						hour: "2-digit",
						minute: "2-digit",
						second: "2-digit",
					});
				}}
				class="inline-flex h-9 items-center rounded-md bg-dark px-4 text-xs font-medium text-background transition-opacity hover:opacity-90"
			>
				Deploy
			</Button.Root>
			{#if deployedAt}
				<span class="font-mono text-[11px] text-foreground-alt">
					Deployed {deployedAt}
				</span>
			{/if}
		</div>
	</div>
</div>

<style>
	.bits-agent-frame {
		box-shadow:
			inset 0 0 0 1.5px color-mix(in srgb, var(--tertiary) 85%, transparent),
			inset 0 0 22px 0px color-mix(in srgb, var(--tertiary) 24%, transparent);
		background:
			radial-gradient(
				60% 24% at 50% 0%,
				color-mix(in srgb, var(--tertiary) 14%, transparent),
				transparent
			),
			radial-gradient(
				60% 28% at 50% 100%,
				color-mix(in srgb, var(--tertiary) 18%, transparent),
				transparent
			);
		animation: bits-agent-breathe 2.4s ease-in-out infinite;
	}

	@keyframes bits-agent-breathe {
		0%,
		100% {
			box-shadow:
				inset 0 0 0 1.5px color-mix(in srgb, var(--tertiary) 75%, transparent),
				inset 0 0 18px 0px color-mix(in srgb, var(--tertiary) 18%, transparent);
		}
		50% {
			box-shadow:
				inset 0 0 0 1.5px color-mix(in srgb, var(--tertiary) 95%, transparent),
				inset 0 0 28px 2px color-mix(in srgb, var(--tertiary) 30%, transparent);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.bits-agent-frame {
			animation: none;
		}
	}
</style>
