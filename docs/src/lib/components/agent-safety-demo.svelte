<script lang="ts">
	import { Button, Input, Label } from "bits-ui";
	import { createAgent, type AgentAction, type AgentComponent } from "bits-ui/experimental/agent";
	import ArrowCounterClockwise from "phosphor-svelte/lib/ArrowCounterClockwise";
	import AgentApproval from "./agent/agent-approval.svelte";
	import AgentSnapshotRow from "./agent/agent-snapshot-row.svelte";
	import AgentStepRow, { type AgentStepStatus } from "./agent/agent-step-row.svelte";
	import {
		findTargetElement,
		formatSnapshotValue,
		ringElement,
		sleep,
	} from "./agent/playback.js";

	let demoRoot = $state<HTMLElement | null>(null);
	let apiKey = $state("sk_live_9481a");
	let recoveryCode = $state("REC-8821-XK");
	let plan = $state<"Starter" | "Pro">("Starter");

	const initialSnapshot: AgentComponent[] = [
		{
			ref: "c1",
			component: "input",
			label: "API key",
			value: "[redacted]",
			secret: true,
			actions: ["setValue", "clear"],
		},
		{
			ref: "c2",
			component: "button",
			label: "Upgrade to Pro",
			confirm: "Charges $49/mo to your saved card",
			actions: ["press"],
		},
	];

	let snapshot = $state<AgentComponent[]>(initialSnapshot);
	let flashKeys = $state<Record<string, number>>({});
	let pending = $state<{
		step: AgentAction;
		resolve: (ok: boolean) => void;
	} | null>(null);

	let secretStatus = $state<AgentStepStatus>("idle");
	let secretResult = $state<string | null>(null);

	let hiddenStatus = $state<AgentStepStatus>("idle");
	let hiddenResult = $state<string | null>(null);

	let upgradeStatus = $state<AgentStepStatus>("idle");
	let upgradeResult = $state<string | null>(null);

	let busy = $state(false);
	let clearActiveRing: (() => void) | null = null;
	const previousValues = new Map<string, string | null>();
	let hasInitialSnapshot = false;

	function handleAllow(step: AgentAction, { signal }: { signal: AbortSignal }) {
		if (!step.confirm) return true;
		return new Promise<boolean>((resolve) => {
			const onAbort = () => {
				pending = null;
				resolve(false);
			};
			signal.addEventListener("abort", onAbort, { once: true });
			pending = {
				step,
				resolve: (approved) => {
					signal.removeEventListener("abort", onAbort);
					pending = null;
					resolve(approved);
				},
			};
		});
	}

	const agent = createAgent({
		root: () => demoRoot,
		includeNative: false,
		allow: handleAllow,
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
		void apiKey;
		void plan;
		queueMicrotask(refreshSnapshot);
	});

	$effect(() => {
		return () => {
			clearActiveRing?.();
		};
	});

	async function runSecretAttempt() {
		if (busy || pending) return;
		busy = true;
		secretStatus = "running";
		secretResult = null;
		const target = findTargetElement(demoRoot, "API key");
		clearActiveRing?.();
		clearActiveRing = ringElement(target);

		try {
			await sleep(360);
			const res = await agent.act({
				steps: [{ ref: "API key", action: "expect", args: [apiKey] }],
			});
			secretStatus = res.ok ? "done" : "blocked";
			secretResult = res.ok ? "matched" : "secret, value redacted";
		} finally {
			clearActiveRing?.();
			clearActiveRing = null;
			busy = false;
		}
	}

	async function runHiddenAttempt() {
		if (busy || pending) return;
		busy = true;
		hiddenStatus = "running";
		hiddenResult = null;

		try {
			await sleep(220);
			const res = await agent.query({ text: "Recovery" });
			const count = res.components?.length ?? 0;
			hiddenStatus = count === 0 ? "blocked" : "done";
			hiddenResult = `${count} ${count === 1 ? "component" : "components"}`;
		} finally {
			busy = false;
		}
	}

	async function runUpgradeAttempt() {
		if (busy || pending || plan === "Pro") return;
		busy = true;
		upgradeStatus = "running";
		upgradeResult = "waiting for approval";

		const target = findTargetElement(demoRoot, "Upgrade to Pro");
		clearActiveRing?.();
		clearActiveRing = ringElement(target);

		try {
			const res = await agent.act({
				steps: [{ ref: "Upgrade to Pro", action: "press" }],
			});
			upgradeStatus = res.ok ? "done" : "blocked";
			upgradeResult = res.ok ? "approved" : "denied";
			refreshSnapshot();
		} finally {
			clearActiveRing?.();
			clearActiveRing = null;
			busy = false;
		}
	}

	function resetDemo() {
		if (pending) {
			pending.resolve(false);
		}
		clearActiveRing?.();
		clearActiveRing = null;
		apiKey = "sk_live_9481a";
		plan = "Starter";
		secretStatus = "idle";
		secretResult = null;
		hiddenStatus = "idle";
		hiddenResult = null;
		upgradeStatus = "idle";
		upgradeResult = null;
		queueMicrotask(refreshSnapshot);
	}
</script>

<div class="my-6 overflow-hidden rounded-card border-2 border-muted" data-llm-ignore>
	<div class="grid md:grid-cols-[5fr_6fr]">
		<!-- Left stage: single elevated app card on zinc stage -->
		<div class="flex items-center justify-center bg-zinc-50 p-6 sm:p-8 dark:bg-neutral-900/50">
			<div
				bind:this={demoRoot}
				class="flex w-full max-w-[300px] flex-col gap-4 rounded-card border border-muted bg-background-alt p-4 shadow-card"
			>
				<div class="flex flex-col gap-1.5">
					<div class="flex items-baseline justify-between gap-2">
						<Label.Root
							for="safety-demo-key"
							class="text-sm font-medium text-foreground"
						>
							API key
						</Label.Root>
						<span data-agent-hidden class="font-mono text-xs text-foreground-alt">
							type="password"
						</span>
					</div>
					<Input.Root
						id="safety-demo-key"
						type="password"
						bind:value={apiKey}
						class="h-10 w-full rounded-9px border border-border-input bg-background px-3 font-mono text-sm text-foreground focus:border-foreground focus:outline-hidden"
					/>
				</div>

				<div data-agent-hidden class="flex flex-col gap-1.5">
					<div class="flex items-baseline justify-between gap-2">
						<Label.Root
							for="safety-demo-rec"
							class="text-sm font-medium text-foreground"
						>
							Recovery code
						</Label.Root>
						<span class="font-mono text-xs text-foreground-alt">
							data-agent-hidden
						</span>
					</div>
					<Input.Root
						id="safety-demo-rec"
						bind:value={recoveryCode}
						readonly
						class="h-10 w-full rounded-9px border border-border-input bg-background px-3 font-mono text-sm text-foreground-alt focus:outline-hidden"
					/>
				</div>

				<div class="flex flex-col gap-2.5 border-t border-border pt-3">
					<div class="flex items-baseline justify-between gap-2">
						<span class="text-sm text-foreground-alt">
							Plan <strong class="font-medium text-foreground">{plan}</strong>
						</span>
						<span data-agent-hidden class="font-mono text-xs text-foreground-alt">
							data-agent-confirm
						</span>
					</div>
					<Button.Root
						type="button"
						data-agent-confirm="Charges $49/mo to your saved card"
						disabled={plan === "Pro"}
						onclick={() => (plan = "Pro")}
						class="inline-flex h-10 w-full items-center justify-center rounded-9px bg-dark px-3.5 text-sm font-semibold text-background transition-colors hover:bg-dark/90 disabled:opacity-45"
					>
						Upgrade to Pro
					</Button.Root>
				</div>
			</div>
		</div>

		<!-- Right panel: interactive attempts + snapshot + docked approval overlay -->
		<div
			class="relative flex flex-col justify-between border-t-2 border-muted bg-background md:border-t-0 md:border-l-2"
		>
			<div>
				<div class="flex items-center justify-between border-b border-border px-4 py-2.5">
					<span class="font-mono text-xs font-medium text-foreground-alt">attempts</span>
					<Button.Root
						type="button"
						onclick={resetDemo}
						aria-label="Reset demo"
						class="inline-flex size-7 items-center justify-center rounded-button border border-border-input bg-background text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden"
					>
						<ArrowCounterClockwise class="size-3.5" />
					</Button.Root>
				</div>

				<div class="divide-y divide-border">
					<AgentStepRow
						status={secretStatus}
						target="API key"
						call={`expect("${apiKey}")`}
						result={secretResult}
						reserveResultLine={true}
						onRun={runSecretAttempt}
						runDisabled={busy || Boolean(pending)}
						runLabel="Run secret expect attempt"
					/>
					<AgentStepRow
						status={hiddenStatus}
						target="agent"
						call={'query({ text: "Recovery" })'}
						result={hiddenResult}
						reserveResultLine={true}
						onRun={runHiddenAttempt}
						runDisabled={busy || Boolean(pending)}
						runLabel="Run hidden subtree query"
					/>
					<AgentStepRow
						status={upgradeStatus}
						target="Upgrade to Pro"
						call="press()"
						result={upgradeResult}
						reserveResultLine={true}
						onRun={runUpgradeAttempt}
						runDisabled={busy || Boolean(pending) || plan === "Pro"}
						runLabel="Run upgrade press attempt"
					/>
				</div>

				<div class="border-y border-border px-4 py-2">
					<span class="font-mono text-xs font-medium text-foreground-alt">snapshot</span>
				</div>

				<div class="divide-y divide-border">
					{#each snapshot as item (item.ref)}
						<AgentSnapshotRow {item} flashKey={flashKeys[item.ref] ?? 0} />
					{/each}
				</div>
			</div>

			{#if pending}
				<AgentApproval
					step={pending.step}
					onApprove={() => pending?.resolve(true)}
					onDeny={() => pending?.resolve(false)}
				/>
			{/if}
		</div>
	</div>
</div>
