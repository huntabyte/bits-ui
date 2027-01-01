<script lang="ts">
	import { Button, Input, Label, Select, Switch, Tabs } from "bits-ui";
	import { createAgent, type AgentComponent, type AgentStep } from "bits-ui/experimental/agent";
	import ArrowCounterClockwise from "phosphor-svelte/lib/ArrowCounterClockwise";
	import CaretUpDown from "phosphor-svelte/lib/CaretUpDown";
	import Check from "phosphor-svelte/lib/Check";
	import Play from "phosphor-svelte/lib/Play";
	import AgentSnapshotRow from "./agent/agent-snapshot-row.svelte";
	import AgentStepRow, { type AgentStepStatus } from "./agent/agent-step-row.svelte";
	import {
		findTargetElement,
		formatSnapshotValue,
		formatStepCall,
		ringElement,
		sleep,
	} from "./agent/playback.js";

	const regions = [
		{ value: "us-east", label: "US East" },
		{ value: "eu-central", label: "EU Central" },
		{ value: "ap-northeast", label: "Asia Pacific" },
	];

	const scriptSteps: AgentStep[] = [
		{ ref: "Project name", action: "setValue", args: ["Atlas"] },
		{ ref: "Region", action: "setValue", args: ["EU Central"] },
		{ ref: "Auto deploy", action: "setChecked", args: [true] },
		{ ref: "Billing > Auto renew", action: "setChecked", args: [false] },
	];

	let demoRoot = $state<HTMLElement | null>(null);
	let tab = $state("general");
	let projectName = $state("Apollo");
	let region = $state("us-east");
	let autoDeploy = $state(false);
	let autoRenew = $state(true);

	const initialSnapshot: AgentComponent[] = [
		{
			ref: "c1",
			component: "tabs",
			label: "Settings tabs",
			value: "general",
			actions: ["setValue"],
		},
		{
			ref: "c2",
			component: "input",
			label: "Project name",
			section: "General",
			value: "Apollo",
			actions: ["setValue", "clear"],
		},
		{
			ref: "c3",
			component: "select",
			label: "Region",
			section: "General",
			value: "us-east",
			actions: ["setValue", "setOpen", "clear"],
		},
		{
			ref: "c4",
			component: "switch",
			label: "Auto deploy",
			section: "General",
			checked: false,
			actions: ["setChecked", "toggle"],
		},
	];

	let snapshot = $state<AgentComponent[]>(initialSnapshot);
	let flashKeys = $state<Record<string, number>>({});
	let stepStatuses = $state<AgentStepStatus[]>(scriptSteps.map(() => "idle"));
	let running = $state(false);
	let hasRun = $state(false);

	let runToken = 0;
	let clearActiveRing: (() => void) | null = null;
	const previousValues = new Map<string, string | null>();
	let hasInitialSnapshot = false;

	const agent = createAgent({
		root: () => demoRoot,
		includeNative: false,
	});

	function refreshSnapshot() {
		if (!demoRoot) return;
		const next = agent.snapshot();
		if (hasInitialSnapshot) {
			let changed = false;
			const updatedFlashes = { ...flashKeys };
			for (const item of next) {
				const val = formatSnapshotValue(item);
				const prev = previousValues.get(item.ref);
				if (previousValues.has(item.ref) && prev !== val) {
					updatedFlashes[item.ref] = (updatedFlashes[item.ref] ?? 0) + 1;
					changed = true;
				}
			}
			if (changed) {
				flashKeys = updatedFlashes;
			}
		}
		for (const item of next) {
			previousValues.set(item.ref, formatSnapshotValue(item));
		}
		hasInitialSnapshot = true;
		snapshot = next;
	}

	$effect(() => {
		void demoRoot;
		void tab;
		void projectName;
		void region;
		void autoDeploy;
		void autoRenew;
		queueMicrotask(refreshSnapshot);
	});

	$effect(() => {
		return () => {
			runToken++;
			clearActiveRing?.();
		};
	});

	async function runBatch() {
		if (running) return;
		const token = ++runToken;
		running = true;
		hasRun = false;
		stepStatuses = scriptSteps.map(() => "idle");

		try {
			for (let i = 0; i < scriptSteps.length; i++) {
				if (token !== runToken) return;
				const step = scriptSteps[i];
				stepStatuses[i] = "running";

				let targetEl = findTargetElement(demoRoot, step.ref);
				if (targetEl) {
					clearActiveRing?.();
					clearActiveRing = ringElement(targetEl);
					await sleep(450);
					if (token !== runToken) return;
				} else if (step.ref.includes(">")) {
					const section = step.ref.split(">")[0]?.trim() ?? "";
					const tabTrigger = findTargetElement(demoRoot, section);
					if (tabTrigger) {
						clearActiveRing?.();
						clearActiveRing = ringElement(tabTrigger);
						await sleep(250);
						if (token !== runToken) return;
					}
				}

				const res = await agent.act({ steps: [step] });
				if (token !== runToken) return;

				if (!targetEl) {
					await new Promise<void>((r) => requestAnimationFrame(() => r()));
					if (token !== runToken) return;
					targetEl = findTargetElement(demoRoot, step.ref);
					clearActiveRing?.();
					clearActiveRing = ringElement(targetEl);
					refreshSnapshot();
					await sleep(450);
					if (token !== runToken) return;
				} else {
					refreshSnapshot();
					await sleep(160);
					if (token !== runToken) return;
				}

				clearActiveRing?.();
				clearActiveRing = null;
				stepStatuses[i] = res.ok ? "done" : "failed";

				if (!res.ok) break;
				await sleep(100);
			}

			if (token === runToken) {
				hasRun = true;
			}
		} finally {
			if (token === runToken) {
				clearActiveRing?.();
				clearActiveRing = null;
				running = false;
			}
		}
	}

	function resetDemo() {
		runToken++;
		clearActiveRing?.();
		clearActiveRing = null;
		running = false;
		hasRun = false;
		tab = "general";
		projectName = "Apollo";
		region = "us-east";
		autoDeploy = false;
		autoRenew = true;
		stepStatuses = scriptSteps.map(() => "idle");
		queueMicrotask(refreshSnapshot);
	}
</script>

<div class="my-6 overflow-hidden rounded-card border-2 border-muted" data-llm-ignore>
	<div class="grid md:grid-cols-[5fr_6fr]">
		<!-- Left stage: single elevated Bits UI card on zinc stage -->
		<div class="flex items-center justify-center bg-zinc-50 p-6 sm:p-8 dark:bg-neutral-900/50">
			<div
				bind:this={demoRoot}
				class="min-h-[272px] w-full max-w-[300px] rounded-card border border-muted bg-background-alt p-3 shadow-card"
			>
				<Tabs.Root bind:value={tab}>
					<Tabs.List
						aria-label="Settings tabs"
						class="grid w-full grid-cols-2 gap-1 rounded-9px bg-dark-10 p-1 text-sm leading-[0.01em] font-semibold shadow-mini-inset dark:border dark:border-neutral-600/30 dark:bg-background"
					>
						<Tabs.Trigger
							value="general"
							class="h-8 rounded-[7px] bg-transparent py-2 data-[state=active]:bg-white data-[state=active]:shadow-mini dark:data-[state=active]:bg-muted"
						>
							General
						</Tabs.Trigger>
						<Tabs.Trigger
							value="billing"
							class="h-8 rounded-[7px] bg-transparent py-2 data-[state=active]:bg-white data-[state=active]:shadow-mini dark:data-[state=active]:bg-muted"
						>
							Billing
						</Tabs.Trigger>
					</Tabs.List>

					<Tabs.Content value="general" class="pt-4">
						<section aria-label="General" class="flex flex-col gap-3.5 px-1 pb-1">
							<div class="flex flex-col gap-1.5">
								<Label.Root
									for="agent-demo-name"
									class="text-sm font-medium text-foreground"
								>
									Project name
								</Label.Root>
								<Input.Root
									id="agent-demo-name"
									bind:value={projectName}
									class="h-10 w-full rounded-9px border border-border-input bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-hidden"
								/>
							</div>

							<div class="flex flex-col gap-1.5">
								<span class="text-sm font-medium text-foreground">Region</span>
								<Select.Root type="single" bind:value={region} items={regions}>
									<Select.Trigger
										aria-label="Region"
										class="inline-flex h-10 w-full items-center justify-between rounded-9px border border-border-input bg-background px-3 text-sm text-foreground"
									>
										<Select.Value placeholder="Choose region" />
										<CaretUpDown class="size-4 text-foreground-alt" />
									</Select.Trigger>
									<Select.Portal>
										<Select.Content
											sideOffset={6}
											class="z-50 w-(--bits-select-anchor-width) rounded-xl border border-muted bg-background p-1 shadow-popover"
										>
											{#each regions as item (item.value)}
												<Select.Item
													value={item.value}
													label={item.label}
													class="flex h-9 items-center justify-between rounded-button px-2.5 text-sm outline-hidden select-none data-highlighted:bg-muted"
												>
													{#snippet children({ selected })}
														<span>{item.label}</span>
														{#if selected}
															<Check class="size-3.5" />
														{/if}
													{/snippet}
												</Select.Item>
											{/each}
										</Select.Content>
									</Select.Portal>
								</Select.Root>
							</div>

							<div class="flex items-center justify-between pt-1">
								<Label.Root
									for="agent-demo-deploy"
									class="text-sm font-medium text-foreground"
								>
									Auto deploy
								</Label.Root>
								<Switch.Root
									id="agent-demo-deploy"
									bind:checked={autoDeploy}
									class="peer inline-flex h-[24px] min-h-[24px] w-[42px] shrink-0 cursor-pointer items-center rounded-full px-[3px] transition-colors focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-foreground data-[state=unchecked]:bg-dark-10 data-[state=unchecked]:shadow-mini-inset dark:data-[state=checked]:bg-foreground"
								>
									<Switch.Thumb
										class="pointer-events-none block size-[18px] shrink-0 rounded-full bg-background transition-transform data-[state=checked]:translate-x-[18px] data-[state=unchecked]:translate-x-0 data-[state=unchecked]:shadow-mini dark:border dark:border-background/30 dark:bg-background dark:shadow-popover dark:data-[state=unchecked]:bg-foreground"
									/>
								</Switch.Root>
							</div>
						</section>
					</Tabs.Content>

					<Tabs.Content value="billing" class="pt-4">
						<section aria-label="Billing" class="flex flex-col gap-3 px-1 pb-1">
							<div class="flex items-center justify-between py-1">
								<Label.Root
									for="agent-demo-renew"
									class="text-sm font-medium text-foreground"
								>
									Auto renew
								</Label.Root>
								<Switch.Root
									id="agent-demo-renew"
									bind:checked={autoRenew}
									class="peer inline-flex h-[24px] min-h-[24px] w-[42px] shrink-0 cursor-pointer items-center rounded-full px-[3px] transition-colors focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-foreground data-[state=unchecked]:bg-dark-10 data-[state=unchecked]:shadow-mini-inset dark:data-[state=checked]:bg-foreground"
								>
									<Switch.Thumb
										class="pointer-events-none block size-[18px] shrink-0 rounded-full bg-background transition-transform data-[state=checked]:translate-x-[18px] data-[state=unchecked]:translate-x-0 data-[state=unchecked]:shadow-mini dark:border dark:border-background/30 dark:bg-background dark:shadow-popover dark:data-[state=unchecked]:bg-foreground"
									/>
								</Switch.Root>
							</div>
						</section>
					</Tabs.Content>
				</Tabs.Root>
			</div>
		</div>

		<!-- Right panel: act script + live snapshot stacked -->
		<div
			class="flex flex-col justify-between border-t-2 border-muted bg-background md:border-t-0 md:border-l-2"
		>
			<div>
				<div class="flex items-center justify-between border-b border-border px-4 py-2.5">
					<span class="font-mono text-xs font-medium text-foreground-alt">act</span>
					{#if hasRun}
						<Button.Root
							type="button"
							onclick={resetDemo}
							class="inline-flex h-7 items-center gap-1.5 rounded-button border border-border-input bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden"
						>
							<ArrowCounterClockwise class="size-3.5" />
							Reset
						</Button.Root>
					{:else}
						<Button.Root
							type="button"
							onclick={runBatch}
							disabled={running}
							class="inline-flex h-7 items-center gap-1.5 rounded-button bg-dark px-2.5 text-xs font-semibold text-background transition-colors hover:bg-dark/90 focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden disabled:opacity-50"
						>
							<Play class="size-3" weight="fill" />
							Run
						</Button.Root>
					{/if}
				</div>

				<div class="divide-y divide-border">
					{#each scriptSteps as step, i (step.ref + step.action)}
						<AgentStepRow
							status={stepStatuses[i]}
							target={step.ref}
							call={formatStepCall(step.action, step.args)}
						/>
					{/each}
				</div>

				<div class="border-y border-border px-4 py-2">
					<span class="font-mono text-xs font-medium text-foreground-alt">snapshot</span>
				</div>

				<div class="min-h-[144px] divide-y divide-border">
					{#each snapshot as item (item.ref)}
						<AgentSnapshotRow {item} flashKey={flashKeys[item.ref] ?? 0} />
					{/each}
				</div>
			</div>

			<div class="flex items-center justify-end border-t border-border px-4 py-2">
				<a
					href="/sink/webmcp"
					class="text-xs font-medium text-foreground-alt underline underline-offset-4 hover:text-foreground"
				>
					Workbench
				</a>
			</div>
		</div>
	</div>
</div>
