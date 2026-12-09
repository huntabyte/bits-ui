<script lang="ts">
	import { onMount } from "svelte";
	import { toggleMode } from "mode-watcher";
	import {
		Accordion,
		AlertDialog,
		Button,
		Checkbox,
		Collapsible,
		Dialog,
		DropdownMenu,
		Input,
		Label,
		PinInput,
		Popover,
		RadioGroup,
		RatingGroup,
		ScrollArea,
		Select,
		Slider,
		Switch,
		Tabs,
		Textarea,
		ToggleGroup,
	} from "bits-ui";
	import {
		agentTools,
		createAgent,
		isWebMCPSupported,
		registerTools,
		type AgentActResult,
		type AgentAction,
		type AgentComponent,
		type AgentQueryResult,
		type AgentStep,
		type AgentToolCallEvent,
		type BitsAgent,
		type WebMCPModelContext,
		type WebMCPToolRegistration,
	} from "bits-ui/experimental/agent";
	import ArrowCounterClockwise from "phosphor-svelte/lib/ArrowCounterClockwise";
	import CaretUpDown from "phosphor-svelte/lib/CaretUpDown";
	import Check from "phosphor-svelte/lib/Check";
	import CopySimple from "phosphor-svelte/lib/CopySimple";
	import DotsThree from "phosphor-svelte/lib/DotsThree";
	import MagnifyingGlass from "phosphor-svelte/lib/MagnifyingGlass";
	import Minus from "phosphor-svelte/lib/Minus";
	import Moon from "phosphor-svelte/lib/Moon";
	import Play from "phosphor-svelte/lib/Play";
	import Plus from "phosphor-svelte/lib/Plus";
	import Star from "phosphor-svelte/lib/Star";
	import Sun from "phosphor-svelte/lib/Sun";
	import { Logo } from "#icons/index.js";
	import AgentApproval from "#lib/components/agent/agent-approval.svelte";
	import AgentSnapshotRow from "#lib/components/agent/agent-snapshot-row.svelte";
	import AgentStepRow, {
		type AgentStepStatus,
	} from "#lib/components/agent/agent-step-row.svelte";
	import JsonTree from "#lib/components/agent/json-tree.svelte";
	import {
		findTargetElement,
		formatSnapshotValue,
		formatStepCall,
		ringElement,
		sleep,
	} from "#lib/components/agent/playback.js";

	// --- Workspace App State ---
	let activeTab = $state("general");
	let projectName = $state("Apollo");
	let customDomain = $state("apollo.dev");
	let webhookUrl = $state("https://hooks.apollo.dev/deploy");
	let releaseNotes = $state("Initial edge rollout with zero-downtime swaps.");
	let region = $state("us-east");
	let tier = $state("pro");
	let autoDeploy = $state(true);
	let enableAnalytics = $state(true);
	let concurrency = $state(8);
	let priority = $state(3);
	let buildTargets = $state<string[]>(["web", "edge"]);
	let quickNote = $state("Check canary metrics before promoting.");
	let popoverOpen = $state(false);

	let members = $state([
		{ id: "m1", name: "Jane Doe", email: "jane@apollo.dev", role: "Editor" },
		{ id: "m2", name: "Alex Rivera", email: "alex@apollo.dev", role: "Viewer" },
	]);

	let inviteOpen = $state(false);
	let inviteEmail = $state("");
	let inviteRole = $state("editor");

	let deleteOpen = $state(false);
	let projectDeleted = $state(false);

	let autoRenew = $state(true);
	let billingPlan = $state("growth");
	let taxOpen = $state(false);
	let taxId = $state("US-98-7654321");
	let credits = $state(250);

	let twoFactorCode = $state("482910");
	let signingSecret = $state("whsec_live_super_secret_99");
	let policyOpen = $state("");
	let enforceSso = $state(false);
	let allowedCidrs = $state("10.0.0.0/8");
	let recoveryCode = $state("ABCD-1234-EFGH-5678");

	let lastSavedAt = $state<string | null>(null);

	const regions = [
		{ value: "us-east", label: "US East (Virginia)" },
		{ value: "us-west", label: "US West (Oregon)" },
		{ value: "eu-central", label: "EU Central (Frankfurt)" },
		{ value: "eu-west", label: "EU West (Dublin)" },
		{ value: "ap-northeast", label: "Asia Pacific (Tokyo)" },
		{ value: "sa-east", label: "South America (Sao Paulo)" },
	];

	const billingPlans = [
		{ value: "starter", label: "Starter ($19/mo)" },
		{ value: "growth", label: "Growth ($79/mo)" },
		{ value: "scale", label: "Scale ($299/mo)" },
	];

	const inviteRoles = [
		{ value: "viewer", label: "Viewer" },
		{ value: "editor", label: "Editor" },
		{ value: "admin", label: "Admin" },
	];

	type TimelineEntry = {
		id: number;
		label: string;
		meta: string;
		kind: "event" | "tool" | "error";
	};

	let timeline = $state<TimelineEntry[]>([]);
	let timelineId = 0;

	function pushTimeline(label: string, meta?: string, kind: TimelineEntry["kind"] = "event") {
		const time =
			meta ??
			new Date().toLocaleTimeString([], {
				hour: "2-digit",
				minute: "2-digit",
				second: "2-digit",
			});
		timeline = [{ id: ++timelineId, label, meta: time, kind }, ...timeline].slice(0, 40);
	}

	function saveWorkspace() {
		lastSavedAt = new Date().toLocaleTimeString([], {
			hour: "2-digit",
			minute: "2-digit",
			second: "2-digit",
		});
		pushTimeline(`Saved "${projectName}" (${region})`);
	}

	function handleInviteSubmit() {
		if (!inviteEmail.trim()) return;
		const roleLabel = inviteRoles.find((r) => r.value === inviteRole)?.label ?? inviteRole;
		members = [
			...members,
			{
				id: `m${Date.now()}`,
				name: inviteEmail.split("@")[0] ?? "New member",
				email: inviteEmail.trim(),
				role: roleLabel,
			},
		];
		pushTimeline(`Invited ${inviteEmail.trim()} (${roleLabel})`);
		inviteEmail = "";
		inviteOpen = false;
	}

	function promoteMember(id: string) {
		members = members.map((m) => (m.id === id ? { ...m, role: "Admin" } : m));
		const target = members.find((m) => m.id === id);
		if (target) pushTimeline(`Promoted ${target.name} to Admin`);
	}

	function removeMember(id: string) {
		const target = members.find((m) => m.id === id);
		members = members.filter((m) => m.id !== id);
		if (target) pushTimeline(`Removed ${target.name}`);
	}

	function buyCredits() {
		credits += 1000;
		pushTimeline(`Purchased 1,000 credits (${credits.toLocaleString()})`);
	}

	// --- WebMCP & Agent Console State ---
	let workspaceEl = $state<HTMLElement | null>(null);
	let agent = $state<BitsAgent | null>(null);
	let consoleTab = $state<string>("run");
	let nativeWebMCP = $state(false);
	let polyfillEnabled = $state(true);
	let registeredWebMCPTools = $state<WebMCPToolRegistration[]>([]);

	const webmcpSupported = $derived.by(() => {
		void polyfillEnabled;
		void registeredWebMCPTools.length;
		return isWebMCPSupported();
	});

	let snapshotData = $state<AgentComponent[]>([]);
	let flashKeys = $state<Record<string, number>>({});
	const previousValues = new Map<string, string | null>();
	let hasInitialSnapshot = false;
	let snapshotFilter = $state("");
	let showRawSnapshot = $state(false);
	let copiedSnapshot = $state(false);
	let copiedSnippet = $state(false);

	const filteredSnapshot = $derived.by(() => {
		const q = snapshotFilter.trim().toLowerCase();
		if (!q) return snapshotData;
		return snapshotData.filter((item) => {
			return (
				item.ref.toLowerCase().includes(q) ||
				item.component.toLowerCase().includes(q) ||
				(item.label ?? "").toLowerCase().includes(q) ||
				(item.section ?? "").toLowerCase().includes(q) ||
				(item.row ?? "").toLowerCase().includes(q)
			);
		});
	});

	let pendingConfirm = $state<{
		step: AgentAction;
		resolve: (approved: boolean) => void;
	} | null>(null);

	const playbooks: { id: string; title: string; steps: AgentStep[] }[] = [
		{
			id: "configure",
			title: "Configure workspace",
			steps: [
				{ ref: "Project name", action: "setValue", args: ["Atlas Cloud"] },
				{
					ref: "Webhook URL",
					action: "setValue",
					args: ["https://api.atlas.dev/hooks"],
				},
				{ ref: "Deployment region", action: "setValue", args: ["EU Central"] },
				{ ref: "Environment tier", action: "setValue", args: ["Enterprise"] },
				{ ref: "Auto-deploy on push", action: "setChecked", args: [false] },
				{ ref: "Concurrency limit", action: "setValue", args: [24] },
				{ ref: "Default priority", action: "setValue", args: [5] },
				{ ref: "Save changes", action: "press" },
			],
		},
		{
			id: "cross-tab",
			title: "Cross-tab reveal",
			steps: [
				{ ref: "Billing > Auto renew", action: "setChecked", args: [false] },
				{ ref: "Billing > Billing plan", action: "setValue", args: ["Scale"] },
				{
					ref: "Billing > Tax details > Tax ID",
					action: "setValue",
					args: ["EU-44-001122"],
				},
			],
		},
		{
			id: "row-menu",
			title: "Row dropdown menu",
			steps: [{ ref: "Jane Doe", action: "press", args: ["Promote to Admin"] }],
		},
		{
			id: "dialog-flow",
			title: "Invite member dialog",
			steps: [
				{ ref: "Invite member", action: "open" },
				{ ref: "Member email", action: "setValue", args: ["ada@apollo.dev"] },
				{ ref: "Member role", action: "setValue", args: ["Admin"] },
				{ ref: "dialog", action: "press", args: ["Send invite"] },
			],
		},
		{
			id: "confirm-gate",
			title: "Approval gate",
			steps: [{ ref: "Buy 1,000 credits", action: "press" }],
		},
		{
			id: "privacy-audit",
			title: "Secret probe",
			steps: [
				{
					ref: "Security > API signing secret",
					action: "expect",
					args: ["whsec_live_super_secret_99"],
				},
			],
		},
	];

	const defaultSteps: AgentStep[] = [
		{ ref: "Project name", action: "setValue", args: ["Atlas"] },
		{ ref: "Deployment region", action: "setValue", args: ["EU Central"] },
		{ ref: "Auto-deploy on push", action: "setChecked", args: [false] },
		{ ref: "Concurrency limit", action: "setValue", args: [16] },
		{ ref: "Save changes", action: "press" },
	];

	let actJson = $state(JSON.stringify({ steps: defaultSteps }, null, 2));
	let editingJson = $state(false);
	let stepStates = $state<{ status: AgentStepStatus; result: string | null }[]>(
		defaultSteps.map(() => ({ status: "idle", result: null }))
	);
	let runSummary = $state<string | null>(null);
	let runningAct = $state(false);
	let stepCursor = $state(0);

	const parsedPayload = $derived.by<{ steps: AgentStep[]; error: string | null }>(() => {
		try {
			const parsed = JSON.parse(actJson) as { steps?: AgentStep[] };
			if (!parsed || !Array.isArray(parsed.steps)) {
				return { steps: [], error: 'Payload must contain a "steps" array.' };
			}
			return { steps: parsed.steps, error: null };
		} catch (err) {
			return {
				steps: [],
				error: err instanceof Error ? err.message : "Invalid JSON",
			};
		}
	});

	const parsedSteps = $derived(parsedPayload.steps);
	const jsonError = $derived(parsedPayload.error);

	$effect(() => {
		const count = parsedSteps.length;
		if (stepStates.length !== count) {
			stepStates = Array.from({ length: count }, () => ({ status: "idle", result: null }));
			stepCursor = 0;
			runSummary = null;
		}
	});

	let queryText = $state("");
	let queryWithin = $state("");
	let queryKind = $state("");
	let queryClosed = $state(false);
	let queryResult = $state<AgentQueryResult | null>(null);

	let unregisterToolsFn: (() => void) | null = null;
	let originalModelContext: WebMCPModelContext | undefined;
	let suppressExternalToolLog = false;
	let runToken = 0;
	let clearActiveRing: (() => void) | null = null;

	// --- Agent Control Frame State (driven by onToolCall + onAction) ---
	let activeToolCalls = $state(0);
	let controlActive = $state(false);
	let controlStatus = $state("Controlling this page");
	let controlFadeTimer: ReturnType<typeof setTimeout> | null = null;
	let activeToolAbort: (() => void) | null = null;

	function describeAction(action: AgentAction): string {
		const target = action.label ?? action.component;
		switch (action.action) {
			case "setValue":
				return `Setting ${target}`;
			case "setChecked":
				return `${action.args[0] ? "Enabling" : "Disabling"} ${target}`;
			case "setOpen":
				return `${action.args[0] ? "Opening" : "Closing"} ${target}`;
			case "open":
				return `Opening ${target}`;
			case "close":
				return `Closing ${target}`;
			case "press":
				return action.args[0] ? `Pressing ${String(action.args[0])}` : `Pressing ${target}`;
			case "expect":
				return `Checking ${target}`;
			default:
				return `${action.action} · ${target}`;
		}
	}

	function scheduleControlFade(graceMs = 950) {
		if (controlFadeTimer) clearTimeout(controlFadeTimer);
		controlFadeTimer = setTimeout(() => {
			controlFadeTimer = null;
			if (activeToolCalls === 0 && !runningAct) {
				controlActive = false;
			}
		}, graceMs);
	}

	function handleToolCall(event: AgentToolCallEvent) {
		if (event.phase === "start") {
			if (controlFadeTimer) {
				clearTimeout(controlFadeTimer);
				controlFadeTimer = null;
			}
			activeToolCalls++;
			controlActive = true;
			activeToolAbort = event.abort;
			controlStatus =
				event.tool === "snapshot"
					? "Reading page"
					: event.tool === "query"
						? "Searching components"
						: "Running actions";
		} else {
			activeToolCalls = Math.max(0, activeToolCalls - 1);
			if (activeToolCalls === 0) activeToolAbort = null;
			if (activeToolCalls === 0 && !runningAct) {
				scheduleControlFade();
			}
		}
	}

	function stopAgentControl() {
		runToken++;
		activeToolAbort?.();
		activeToolAbort = null;
		clearActiveRing?.();
		clearActiveRing = null;
		runningAct = false;
		if (pendingConfirm) pendingConfirm.resolve(false);
		if (controlFadeTimer) {
			clearTimeout(controlFadeTimer);
			controlFadeTimer = null;
		}
		activeToolCalls = 0;
		controlActive = false;
		pushTimeline("User took back control");
	}

	const devtoolsSnippet = 'await document.modelContext.executeTool("snapshot", {})';

	function copyText(text: string, onFlag: (v: boolean) => void) {
		if (typeof navigator === "undefined" || !navigator.clipboard) return;
		navigator.clipboard.writeText(text);
		onFlag(true);
		setTimeout(() => onFlag(false), 1600);
	}

	function requestHumanApproval(step: AgentAction, signal: AbortSignal): Promise<boolean> {
		return new Promise((resolve) => {
			if (signal.aborted) {
				resolve(false);
				return;
			}
			const onAbort = () => {
				if (pendingConfirm?.step === step) pendingConfirm = null;
				resolve(false);
			};
			signal.addEventListener("abort", onAbort, { once: true });
			pendingConfirm = {
				step,
				resolve: (approved) => {
					signal.removeEventListener("abort", onAbort);
					pendingConfirm = null;
					pushTimeline(
						`${approved ? "Approved" : "Denied"} ${step.label ?? step.component}`
					);
					resolve(approved);
				},
			};
		});
	}

	function setupWebMCPBridge() {
		unregisterToolsFn?.();
		unregisterToolsFn = null;
		registeredWebMCPTools = [];

		const doc = document as Document & { modelContext?: WebMCPModelContext };
		nativeWebMCP = Boolean(originalModelContext?.registerTool);

		if (!nativeWebMCP && polyfillEnabled) {
			const toolMap = new Map<string, WebMCPToolRegistration>();
			const shim: WebMCPModelContext = {
				registerTool(tool, opts) {
					toolMap.set(tool.name, tool);
					registeredWebMCPTools = [...toolMap.values()];
					opts?.signal?.addEventListener(
						"abort",
						() => {
							toolMap.delete(tool.name);
							registeredWebMCPTools = [...toolMap.values()];
						},
						{ once: true }
					);
					return Promise.resolve();
				},
				async executeTool(name, input, opts) {
					const tool = toolMap.get(name);
					if (!tool) throw new Error(`WebMCP tool "${name}" is not registered.`);
					const start = performance.now();
					try {
						const out = await tool.execute(input, opts);
						if (!suppressExternalToolLog) {
							pushTimeline(
								`tool:${name}`,
								`${Math.round(performance.now() - start)}ms`,
								"tool"
							);
						}
						return out;
					} catch (err) {
						if (!suppressExternalToolLog) {
							pushTimeline(
								`tool:${name} failed`,
								`${Math.round(performance.now() - start)}ms`,
								"error"
							);
						}
						throw err;
					}
				},
			};
			doc.modelContext = shim;
		} else if (!nativeWebMCP && !polyfillEnabled) {
			delete doc.modelContext;
		}

		if (agent) {
			unregisterToolsFn = registerTools(agent, {
				allow: (step, { signal }) => {
					if (step.confirm) return requestHumanApproval(step, signal);
					return true;
				},
				onToolCall: handleToolCall,
			});
		}
	}

	let snapshotFrame: number | null = null;
	function refreshSnapshot() {
		if (!agent) return;
		const next = agent.snapshot();
		if (hasInitialSnapshot) {
			let changed = false;
			const updated = { ...flashKeys };
			for (const item of next) {
				const val = formatSnapshotValue(item);
				if (previousValues.has(item.ref) && previousValues.get(item.ref) !== val) {
					updated[item.ref] = (updated[item.ref] ?? 0) + 1;
					changed = true;
				}
			}
			if (changed) flashKeys = updated;
		}
		for (const item of next) {
			previousValues.set(item.ref, formatSnapshotValue(item));
		}
		hasInitialSnapshot = true;
		snapshotData = next;
	}

	function scheduleSnapshotRefresh() {
		if (snapshotFrame !== null) return;
		snapshotFrame = requestAnimationFrame(() => {
			snapshotFrame = null;
			refreshSnapshot();
		});
	}

	async function invokeViaWebMCPOrAgent<T>(
		name: "snapshot" | "query" | "act",
		input: unknown
	): Promise<T> {
		const doc = document as Document & { modelContext?: WebMCPModelContext };
		if (doc.modelContext?.executeTool) {
			return (await doc.modelContext.executeTool(name, input)) as T;
		}
		if (!agent) throw new Error("Agent not initialized");
		if (name === "snapshot") return agent.snapshot() as T;
		if (name === "query") return (await agent.query(input as Record<string, unknown>)) as T;
		return (await agent.act(input as { steps: AgentStep[] })) as T;
	}

	async function executeSingleStep(
		step: AgentStep,
		index: number,
		token: number
	): Promise<boolean> {
		stepStates[index] = { status: "running", result: null };

		let targetEl = findTargetElement(workspaceEl, step.ref);
		if (targetEl) {
			clearActiveRing?.();
			clearActiveRing = ringElement(targetEl, { scroll: true });
			await sleep(450);
			if (token !== runToken) return false;
		} else if (step.ref.includes(">")) {
			const section = step.ref.split(">")[0]?.trim() ?? "";
			const tabEl = findTargetElement(workspaceEl, section);
			if (tabEl) {
				clearActiveRing?.();
				clearActiveRing = ringElement(tabEl, { scroll: true });
				await sleep(240);
				if (token !== runToken) return false;
			}
		}

		let res: AgentActResult;
		suppressExternalToolLog = true;
		try {
			res = await invokeViaWebMCPOrAgent<AgentActResult>("act", { steps: [step] });
		} finally {
			suppressExternalToolLog = false;
		}
		if (token !== runToken) return false;

		if (!targetEl) {
			await new Promise<void>((r) => requestAnimationFrame(() => r()));
			if (token !== runToken) return false;
			targetEl = findTargetElement(workspaceEl, step.ref);
			clearActiveRing?.();
			clearActiveRing = ringElement(targetEl, { scroll: true });
			refreshSnapshot();
			await sleep(450);
			if (token !== runToken) return false;
		} else {
			refreshSnapshot();
			await sleep(140);
			if (token !== runToken) return false;
		}

		clearActiveRing?.();
		clearActiveRing = null;

		const first = res.results[0];
		if (res.ok) {
			const valStr = first?.value !== undefined ? JSON.stringify(first.value) : null;
			stepStates[index] = { status: "done", result: valStr };
			return true;
		}

		const errText = res.error ?? "Blocked";
		const isGuardBlock = /secret|confirm|denied|approval|refused/i.test(errText);
		stepStates[index] = {
			status: isGuardBlock ? "blocked" : "failed",
			result: errText,
		};
		return false;
	}

	async function runAllSteps(stepsOverride?: AgentStep[], label?: string) {
		if (!agent || runningAct) return;
		if (stepsOverride) {
			actJson = JSON.stringify({ steps: stepsOverride }, null, 2);
			editingJson = false;
		}

		const steps = stepsOverride ?? parsedSteps;
		if (!steps.length) return;

		consoleTab = "run";
		const token = ++runToken;
		runningAct = true;
		if (controlFadeTimer) {
			clearTimeout(controlFadeTimer);
			controlFadeTimer = null;
		}
		controlActive = true;
		controlStatus = label ? `Running ${label}` : "Running actions";
		runSummary = null;
		stepCursor = 0;
		stepStates = steps.map(() => ({ status: "idle", result: null }));

		const start = performance.now();
		let passed = 0;

		try {
			for (let i = 0; i < steps.length; i++) {
				if (token !== runToken) return;
				const ok = await executeSingleStep(steps[i], i, token);
				if (token !== runToken) return;
				if (ok) {
					passed++;
					stepCursor = i + 1;
				} else {
					stepCursor = i;
					break;
				}
				await sleep(100);
			}

			if (token === runToken) {
				const elapsed = Math.round(performance.now() - start);
				runSummary = `${passed}/${steps.length} · ${elapsed}ms`;
				pushTimeline(
					`${label ?? "act"} · ${passed}/${steps.length}`,
					`${elapsed}ms`,
					passed === steps.length ? "tool" : "error"
				);
			}
		} finally {
			if (token === runToken) {
				clearActiveRing?.();
				clearActiveRing = null;
				runningAct = false;
				if (activeToolCalls === 0) scheduleControlFade();
			}
		}
	}

	async function runNextStep() {
		if (!agent || runningAct || !parsedSteps.length) return;
		consoleTab = "run";
		editingJson = false;

		if (stepCursor >= parsedSteps.length) {
			stepCursor = 0;
			stepStates = parsedSteps.map(() => ({ status: "idle", result: null }));
			runSummary = null;
		}

		const idx = stepCursor;
		const token = ++runToken;
		runningAct = true;
		const start = performance.now();

		try {
			const ok = await executeSingleStep(parsedSteps[idx], idx, token);
			if (token === runToken) {
				const elapsed = Math.round(performance.now() - start);
				if (ok) stepCursor = idx + 1;
				const doneCount = stepStates.filter((s) => s.status === "done").length;
				runSummary = `${doneCount}/${parsedSteps.length} · ${elapsed}ms`;
				pushTimeline(
					`step ${idx + 1}/${parsedSteps.length} · ${parsedSteps[idx].ref}`,
					`${elapsed}ms`,
					ok ? "tool" : "error"
				);
			}
		} finally {
			if (token === runToken) {
				clearActiveRing?.();
				clearActiveRing = null;
				runningAct = false;
				if (activeToolCalls === 0) scheduleControlFade();
			}
		}
	}

	async function runQueryExplorer() {
		if (!agent) return;
		const payload: Record<string, unknown> = {};
		if (queryText.trim()) payload.text = queryText.trim();
		if (queryWithin.trim()) payload.within = queryWithin.trim();
		if (queryKind.trim()) payload.kind = queryKind.trim();
		if (queryClosed) payload.closed = true;

		const start = performance.now();
		suppressExternalToolLog = true;
		try {
			queryResult = await invokeViaWebMCPOrAgent<AgentQueryResult>("query", payload);
		} finally {
			suppressExternalToolLog = false;
		}
		const elapsed = Math.round(performance.now() - start);
		const count = queryResult.within
			? `${queryResult.within.items.length} items`
			: `${queryResult.components?.length ?? 0} components`;
		pushTimeline(`query · ${count}`, `${elapsed}ms`, "tool");
		refreshSnapshot();
	}

	function resetWorkspace() {
		runToken++;
		clearActiveRing?.();
		clearActiveRing = null;
		runningAct = false;
		if (pendingConfirm) pendingConfirm.resolve(false);

		activeTab = "general";
		projectName = "Apollo";
		customDomain = "apollo.dev";
		webhookUrl = "https://hooks.apollo.dev/deploy";
		releaseNotes = "Initial edge rollout with zero-downtime swaps.";
		region = "us-east";
		tier = "pro";
		autoDeploy = true;
		enableAnalytics = true;
		concurrency = 8;
		priority = 3;
		buildTargets = ["web", "edge"];
		quickNote = "Check canary metrics before promoting.";
		popoverOpen = false;
		members = [
			{ id: "m1", name: "Jane Doe", email: "jane@apollo.dev", role: "Editor" },
			{ id: "m2", name: "Alex Rivera", email: "alex@apollo.dev", role: "Viewer" },
		];
		inviteOpen = false;
		inviteEmail = "";
		inviteRole = "editor";
		deleteOpen = false;
		projectDeleted = false;
		autoRenew = true;
		billingPlan = "growth";
		taxOpen = false;
		taxId = "US-98-7654321";
		credits = 250;
		twoFactorCode = "482910";
		signingSecret = "whsec_live_super_secret_99";
		policyOpen = "";
		enforceSso = false;
		allowedCidrs = "10.0.0.0/8";
		lastSavedAt = null;
		stepStates = parsedSteps.map(() => ({ status: "idle", result: null }));
		stepCursor = 0;
		runSummary = null;
		pushTimeline("Workspace reset");
		scheduleSnapshotRefresh();
	}

	function handleGlobalKeydown(event: KeyboardEvent) {
		if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
			if (consoleTab === "run" && !runningAct && !pendingConfirm) {
				event.preventDefault();
				runAllSteps();
			}
		}
	}

	onMount(() => {
		const doc = document as Document & { modelContext?: WebMCPModelContext };
		originalModelContext = doc.modelContext;

		agent = createAgent({
			includeNative: true,
			onAction(event) {
				if (event.phase === "before") {
					if (controlFadeTimer) {
						clearTimeout(controlFadeTimer);
						controlFadeTimer = null;
					}
					controlActive = true;
					controlStatus = describeAction(event.action);
				}
			},
		});
		(window as unknown as { __bitsAgent?: BitsAgent }).__bitsAgent = agent;
		refreshSnapshot();

		const observer = new MutationObserver(() => {
			if (!runningAct) scheduleSnapshotRefresh();
		});
		if (workspaceEl) {
			observer.observe(workspaceEl, {
				subtree: true,
				childList: true,
				attributes: true,
				attributeFilter: ["data-state", "aria-checked", "aria-expanded", "hidden"],
			});
			workspaceEl.addEventListener("input", scheduleSnapshotRefresh, true);
			workspaceEl.addEventListener("change", scheduleSnapshotRefresh, true);
			workspaceEl.addEventListener("click", scheduleSnapshotRefresh, true);
		}

		return () => {
			runToken++;
			activeToolAbort?.();
			if (controlFadeTimer) clearTimeout(controlFadeTimer);
			clearActiveRing?.();
			observer.disconnect();
			if (workspaceEl) {
				workspaceEl.removeEventListener("input", scheduleSnapshotRefresh, true);
				workspaceEl.removeEventListener("change", scheduleSnapshotRefresh, true);
				workspaceEl.removeEventListener("click", scheduleSnapshotRefresh, true);
			}
			if (snapshotFrame !== null) cancelAnimationFrame(snapshotFrame);
			unregisterToolsFn?.();
			if (!originalModelContext && doc.modelContext) {
				delete doc.modelContext;
			}
		};
	});

	$effect(() => {
		void polyfillEnabled;
		if (agent) {
			setupWebMCPBridge();
		}
	});
</script>

<svelte:head>
	<title>WebMCP workbench - Bits UI</title>
</svelte:head>

<svelte:window onkeydown={handleGlobalKeydown} />

<div class="grid h-dvh grid-rows-[48px_1fr] overflow-hidden bg-background text-foreground">
	<!-- Top Bar (48px) -->
	<header
		data-agent-hidden
		class="flex h-12 items-center justify-between gap-4 border-b border-border bg-background px-4"
	>
		<div class="flex items-center gap-2.5">
			<a
				href="/docs/agents/overview"
				class="inline-flex items-center text-foreground transition-opacity hover:opacity-80"
				aria-label="Bits UI Agent docs"
			>
				<Logo />
			</a>
			<span class="text-sm text-foreground-alt">WebMCP workbench</span>
		</div>

		<div class="flex items-center gap-3">
			<span
				class="hidden items-center gap-1.5 font-mono text-xs text-foreground-alt sm:inline-flex"
			>
				<span
					class="size-2 rounded-full {nativeWebMCP || polyfillEnabled
						? 'bg-tertiary'
						: 'bg-foreground-alt/40'}"
				></span>
				{#if nativeWebMCP}
					native · {registeredWebMCPTools.length} tools
				{:else if polyfillEnabled}
					shim · {registeredWebMCPTools.length} tools
				{:else}
					bridge only
				{/if}
			</span>

			{#if !nativeWebMCP}
				<div class="flex items-center gap-2">
					<Label.Root
						for="workbench-shim"
						class="text-xs font-medium text-foreground-alt"
					>
						Shim
					</Label.Root>
					<Switch.Root
						id="workbench-shim"
						bind:checked={polyfillEnabled}
						class="peer inline-flex h-[20px] min-h-[20px] w-[36px] shrink-0 cursor-pointer items-center rounded-full px-[2px] transition-colors focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden data-[state=checked]:bg-foreground data-[state=unchecked]:bg-dark-10 data-[state=unchecked]:shadow-mini-inset dark:data-[state=checked]:bg-foreground"
					>
						<Switch.Thumb
							class="pointer-events-none block size-[16px] shrink-0 rounded-full bg-background transition-transform data-[state=checked]:translate-x-[16px] data-[state=unchecked]:translate-x-0 data-[state=unchecked]:shadow-mini dark:border dark:border-background/30 dark:bg-background dark:shadow-popover dark:data-[state=unchecked]:bg-foreground"
						/>
					</Switch.Root>
				</div>
			{/if}

			<div class="flex items-center gap-1">
				<Button.Root
					type="button"
					onclick={resetWorkspace}
					aria-label="Reset workspace"
					title="Reset workspace"
					class="inline-flex size-8 items-center justify-center rounded-button border border-border-input bg-background text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-foreground focus-visible:outline-hidden"
				>
					<ArrowCounterClockwise class="size-4" />
				</Button.Root>
				<Button.Root
					type="button"
					onclick={toggleMode}
					aria-label="Toggle theme"
					title="Toggle theme"
					class="inline-flex size-8 items-center justify-center rounded-button border border-border-input bg-background text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-foreground focus-visible:outline-hidden"
				>
					<Sun class="hidden size-4 dark:block" />
					<Moon class="block size-4 dark:hidden" />
				</Button.Root>
			</div>
		</div>
	</header>

	<!-- Main Split Workbench -->
	<div class="grid min-h-0 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_440px]">
		<!-- LEFT STAGE: Single centered Bits UI settings card on zinc stage -->
		<main
			bind:this={workspaceEl}
			class="min-h-0 overflow-y-auto bg-zinc-50 p-6 lg:p-8 dark:bg-neutral-900/50"
		>
			<div
				class="mx-auto max-w-[640px] rounded-card border border-muted bg-background-alt p-5 shadow-card"
			>
				<div class="mb-4 flex items-center justify-between gap-2">
					<h1 class="text-base font-semibold text-foreground">Workspace settings</h1>
					{#if lastSavedAt}
						<span
							class="inline-flex items-center gap-1 font-mono text-xs text-foreground-alt"
						>
							<Check class="size-3.5 text-foreground" weight="bold" />
							Saved {lastSavedAt}
						</span>
					{/if}
				</div>

				{#if projectDeleted}
					<div
						class="mb-4 rounded-9px border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive"
					>
						Project deleted.
					</div>
				{/if}

				<Tabs.Root bind:value={activeTab}>
					<Tabs.List
						aria-label="Settings sections"
						class="grid w-full grid-cols-3 gap-1 rounded-9px bg-dark-10 p-1 text-sm leading-[0.01em] font-semibold shadow-mini-inset dark:border dark:border-neutral-600/30 dark:bg-background"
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
						<Tabs.Trigger
							value="security"
							class="h-8 rounded-[7px] bg-transparent py-2 data-[state=active]:bg-white data-[state=active]:shadow-mini dark:data-[state=active]:bg-muted"
						>
							Security
						</Tabs.Trigger>
					</Tabs.List>

					<!-- TAB 1: GENERAL -->
					<Tabs.Content value="general" class="space-y-6 pt-5">
						<section aria-label="General">
							<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
								<div class="space-y-1.5">
									<Label.Root
										for="project-name"
										class="text-sm font-medium text-foreground"
									>
										Project name
									</Label.Root>
									<Input.Root
										id="project-name"
										bind:value={projectName}
										required
										class="h-10 w-full rounded-input border border-border-input bg-background px-3 text-sm outline-hidden focus:border-foreground"
									/>
								</div>

								<div class="space-y-1.5">
									<Label.Root
										for="custom-domain"
										class="text-sm font-medium text-foreground"
									>
										Custom domain
									</Label.Root>
									<Input.Root
										id="custom-domain"
										bind:value={customDomain}
										placeholder="app.example.com"
										class="h-10 w-full rounded-input border border-border-input bg-background px-3 text-sm outline-hidden focus:border-foreground"
									/>
								</div>

								<div class="space-y-1.5 sm:col-span-2">
									<label
										for="webhook-url"
										class="block text-sm font-medium text-foreground"
									>
										Webhook URL
									</label>
									<input
										id="webhook-url"
										type="url"
										bind:value={webhookUrl}
										placeholder="https://example.com/webhook"
										class="h-10 w-full rounded-input border border-border-input bg-background px-3 text-sm outline-hidden focus:border-foreground"
									/>
								</div>

								<div class="space-y-1.5 sm:col-span-2">
									<Label.Root
										for="release-notes"
										class="text-sm font-medium text-foreground"
									>
										Release notes
									</Label.Root>
									<Textarea.Root
										id="release-notes"
										bind:value={releaseNotes}
										rows={2}
										class="w-full rounded-input border border-border-input bg-background px-3 py-2 text-sm outline-hidden focus:border-foreground"
									/>
								</div>

								<div class="space-y-1.5">
									<Label.Root
										for="region-trigger"
										class="text-sm font-medium text-foreground"
									>
										Deployment region
									</Label.Root>
									<Select.Root type="single" bind:value={region} items={regions}>
										<Select.Trigger
											id="region-trigger"
											aria-label="Deployment region"
											class="flex h-10 w-full items-center justify-between rounded-input border border-border-input bg-background px-3 text-sm"
										>
											<span class="truncate">
												{regions.find((r) => r.value === region)?.label ??
													"Select region"}
											</span>
											<CaretUpDown
												class="size-4 shrink-0 text-foreground-alt"
											/>
										</Select.Trigger>
										<Select.Portal>
											<Select.Content
												sideOffset={6}
												class="z-50 w-(--bits-select-anchor-width) rounded-xl border border-muted bg-background p-1 shadow-popover"
											>
												{#each regions as r (r.value)}
													<Select.Item
														value={r.value}
														label={r.label}
														class="flex h-9 cursor-pointer items-center justify-between rounded-button px-2.5 text-sm outline-hidden select-none data-highlighted:bg-muted"
													>
														{#snippet children({ selected })}
															<span>{r.label}</span>
															{#if selected}
																<Check
																	class="size-3.5"
																	weight="bold"
																/>
															{/if}
														{/snippet}
													</Select.Item>
												{/each}
											</Select.Content>
										</Select.Portal>
									</Select.Root>
								</div>

								<div class="space-y-1.5">
									<span
										id="tier-label"
										class="block text-sm font-medium text-foreground"
									>
										Environment tier
									</span>
									<RadioGroup.Root
										bind:value={tier}
										aria-labelledby="tier-label"
										class="flex flex-wrap items-center gap-4 pt-2"
									>
										{#each [{ value: "hobby", label: "Hobby" }, { value: "pro", label: "Pro" }, { value: "enterprise", label: "Enterprise" }] as opt (opt.value)}
											<div class="flex items-center gap-1.5">
												<RadioGroup.Item
													id={`tier-${opt.value}`}
													value={opt.value}
													class="flex size-4 items-center justify-center rounded-full border border-border-input data-[state=checked]:border-dark data-[state=checked]:bg-dark"
												>
													{#snippet children({ checked })}
														{#if checked}
															<span
																class="size-1.5 rounded-full bg-background"
															></span>
														{/if}
													{/snippet}
												</RadioGroup.Item>
												<Label.Root
													for={`tier-${opt.value}`}
													class="text-sm text-foreground"
												>
													{opt.label}
												</Label.Root>
											</div>
										{/each}
									</RadioGroup.Root>
								</div>
							</div>

							<!-- Flat Settings List -->
							<div class="mt-5 divide-y divide-border border-t border-border">
								<div class="flex items-center justify-between py-3">
									<Label.Root
										for="auto-deploy"
										class="text-sm font-medium text-foreground"
									>
										Auto-deploy on push
									</Label.Root>
									<Switch.Root
										id="auto-deploy"
										bind:checked={autoDeploy}
										class="peer inline-flex h-[24px] min-h-[24px] w-[42px] shrink-0 cursor-pointer items-center rounded-full px-[3px] transition-colors focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-foreground data-[state=unchecked]:bg-dark-10 data-[state=unchecked]:shadow-mini-inset dark:data-[state=checked]:bg-foreground"
									>
										<Switch.Thumb
											class="pointer-events-none block size-[18px] shrink-0 rounded-full bg-background transition-transform data-[state=checked]:translate-x-[18px] data-[state=unchecked]:translate-x-0 data-[state=unchecked]:shadow-mini dark:border dark:border-background/30 dark:bg-background dark:shadow-popover dark:data-[state=unchecked]:bg-foreground"
										/>
									</Switch.Root>
								</div>

								<div class="flex items-center justify-between py-3">
									<Label.Root
										for="analytics"
										class="text-sm font-medium text-foreground"
									>
										Enable web analytics
									</Label.Root>
									<Checkbox.Root
										id="analytics"
										bind:checked={enableAnalytics}
										class="flex size-5 items-center justify-center rounded-5px border border-border-input bg-background data-[state=checked]:border-dark data-[state=checked]:bg-dark data-[state=checked]:text-background"
									>
										{#snippet children({ checked })}
											{#if checked}
												<Check class="size-3.5" weight="bold" />
											{/if}
										{/snippet}
									</Checkbox.Root>
								</div>

								<div class="space-y-2 py-3">
									<div class="flex items-center justify-between">
										<span
											id="concurrency-label"
											class="text-sm font-medium text-foreground"
										>
											Concurrency limit
										</span>
										<span class="font-mono text-xs text-foreground-alt">
											{concurrency} workers
										</span>
									</div>
									<Slider.Root
										type="single"
										bind:value={concurrency}
										min={1}
										max={32}
										step={1}
										aria-labelledby="concurrency-label"
										class="relative flex w-full touch-none items-center py-2 select-none"
									>
										<span
											class="relative h-1.5 w-full grow overflow-hidden rounded-full bg-dark-10"
										>
											<Slider.Range class="absolute h-full bg-foreground" />
										</span>
										<Slider.Thumb
											index={0}
											aria-label="Concurrency limit"
											class="block size-4 rounded-full border border-dark bg-background shadow-mini"
										/>
									</Slider.Root>
								</div>

								<div class="flex items-center justify-between py-3">
									<div class="flex items-baseline gap-2">
										<span
											id="priority-label"
											class="text-sm font-medium text-foreground"
										>
											Default priority
										</span>
										<span class="font-mono text-xs text-foreground-alt">
											{priority}/5
										</span>
									</div>
									<RatingGroup.Root
										bind:value={priority}
										max={5}
										aria-labelledby="priority-label"
										class="flex items-center gap-1"
									>
										{#snippet children({ items })}
											{#each items as item (item.index)}
												<RatingGroup.Item
													index={item.index}
													class="rounded p-0.5 transition-colors {item.state ===
													'active'
														? 'text-foreground'
														: 'text-foreground-alt/35'}"
												>
													<Star
														class="size-4"
														weight={item.state === "active"
															? "fill"
															: "regular"}
													/>
												</RatingGroup.Item>
											{/each}
										{/snippet}
									</RatingGroup.Root>
								</div>

								<div class="flex flex-wrap items-center justify-between gap-2 py-3">
									<span
										id="targets-label"
										class="text-sm font-medium text-foreground"
									>
										Build targets
									</span>
									<ToggleGroup.Root
										type="multiple"
										bind:value={buildTargets}
										aria-labelledby="targets-label"
										class="inline-flex gap-1.5"
									>
										{#each [{ value: "web", label: "Web" }, { value: "edge", label: "Edge" }, { value: "node", label: "Node" }, { value: "cron", label: "Cron" }] as t (t.value)}
											<ToggleGroup.Item
												value={t.value}
												class="h-8 rounded-button border border-border-input px-2.5 text-xs font-medium text-foreground transition-colors data-[state=on]:border-dark data-[state=on]:bg-dark data-[state=on]:text-background"
											>
												{t.label}
											</ToggleGroup.Item>
										{/each}
									</ToggleGroup.Root>
								</div>
							</div>
						</section>

						<!-- Team Members -->
						<section aria-label="Team members" class="border-t border-border pt-5">
							<div class="mb-2 flex items-center justify-between">
								<h2 class="text-sm font-semibold text-foreground">Team members</h2>
								<Dialog.Root bind:open={inviteOpen}>
									<Dialog.Trigger
										class="inline-flex h-8 items-center rounded-button border border-border-input bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
									>
										Invite member
									</Dialog.Trigger>
									<Dialog.Portal>
										<Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
										<Dialog.Content
											class="fixed top-1/2 left-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-card border border-muted bg-background p-5 shadow-popover"
										>
											<Dialog.Title class="text-base font-semibold">
												Invite team member
											</Dialog.Title>

											<div class="mt-4 space-y-3.5">
												<div class="space-y-1.5">
													<Label.Root
														for="invite-email"
														class="text-sm font-medium"
													>
														Member email
													</Label.Root>
													<Input.Root
														id="invite-email"
														type="email"
														bind:value={inviteEmail}
														placeholder="colleague@company.com"
														class="h-10 w-full rounded-input border border-border-input bg-background px-3 text-sm outline-hidden focus:border-foreground"
													/>
												</div>

												<div class="space-y-1.5">
													<Label.Root
														for="invite-role"
														class="text-sm font-medium"
													>
														Member role
													</Label.Root>
													<Select.Root
														type="single"
														bind:value={inviteRole}
														items={inviteRoles}
													>
														<Select.Trigger
															id="invite-role"
															aria-label="Member role"
															class="flex h-10 w-full items-center justify-between rounded-input border border-border-input bg-background px-3 text-sm"
														>
															<span>
																{inviteRoles.find(
																	(r) => r.value === inviteRole
																)?.label}
															</span>
															<CaretUpDown
																class="size-4 text-foreground-alt"
															/>
														</Select.Trigger>
														<Select.Portal>
															<Select.Content
																sideOffset={4}
																class="z-60 w-(--bits-select-anchor-width) rounded-xl border border-muted bg-background p-1 shadow-popover"
															>
																{#each inviteRoles as role (role.value)}
																	<Select.Item
																		value={role.value}
																		label={role.label}
																		class="flex h-9 cursor-pointer items-center justify-between rounded-button px-2.5 text-sm outline-hidden data-highlighted:bg-muted"
																	>
																		{#snippet children({
																			selected,
																		})}
																			<span>{role.label}</span
																			>
																			{#if selected}
																				<Check
																					class="size-3.5"
																					weight="bold"
																				/>
																			{/if}
																		{/snippet}
																	</Select.Item>
																{/each}
															</Select.Content>
														</Select.Portal>
													</Select.Root>
												</div>
											</div>

											<div class="mt-5 flex justify-end gap-2">
												<Dialog.Close
													class="inline-flex h-9 items-center rounded-button border border-border-input px-3 text-xs font-medium hover:bg-muted"
												>
													Cancel
												</Dialog.Close>
												<Button.Root
													type="button"
													onclick={handleInviteSubmit}
													class="inline-flex h-9 items-center rounded-button bg-dark px-3.5 text-xs font-semibold text-background hover:bg-dark/90"
												>
													Send invite
												</Button.Root>
											</div>
										</Dialog.Content>
									</Dialog.Portal>
								</Dialog.Root>
							</div>

							<div class="overflow-x-auto">
								<table class="w-full min-w-[420px] text-left text-sm">
									<tbody class="divide-y divide-border">
										{#each members as member (member.id)}
											<tr data-agent-row>
												<td class="py-2.5 pr-3 font-medium text-foreground">
													{member.name}
												</td>
												<td class="py-2.5 pr-3 text-xs text-foreground-alt">
													{member.email}
												</td>
												<td
													class="py-2.5 pr-3 font-mono text-xs text-foreground-alt"
												>
													{member.role}
												</td>
												<td class="py-2.5 text-right">
													<DropdownMenu.Root>
														<DropdownMenu.Trigger
															aria-label="Member actions"
															class="inline-flex size-8 items-center justify-center rounded-button border border-border-input bg-background text-foreground transition-colors hover:bg-muted"
														>
															<DotsThree
																class="size-4"
																weight="bold"
															/>
														</DropdownMenu.Trigger>
														<DropdownMenu.Portal>
															<DropdownMenu.Content
																sideOffset={4}
																class="z-50 min-w-[170px] rounded-xl border border-muted bg-background p-1 shadow-popover"
															>
																<DropdownMenu.Item
																	onSelect={() =>
																		promoteMember(member.id)}
																	class="flex h-8 cursor-pointer items-center rounded-button px-2.5 text-xs outline-hidden data-highlighted:bg-muted"
																>
																	Promote to Admin
																</DropdownMenu.Item>
																<DropdownMenu.Item
																	onSelect={() => {
																		pushTimeline(
																			`Copied email for ${member.name}`
																		);
																	}}
																	class="flex h-8 cursor-pointer items-center rounded-button px-2.5 text-xs outline-hidden data-highlighted:bg-muted"
																>
																	Copy email
																</DropdownMenu.Item>
																<DropdownMenu.Item
																	data-agent-confirm={`Remove ${member.name} from workspace`}
																	onSelect={() =>
																		removeMember(member.id)}
																	class="flex h-8 cursor-pointer items-center rounded-button px-2.5 text-xs text-destructive outline-hidden data-highlighted:bg-destructive/10"
																>
																	Remove member
																</DropdownMenu.Item>
															</DropdownMenu.Content>
														</DropdownMenu.Portal>
													</DropdownMenu.Root>
												</td>
											</tr>
										{/each}
									</tbody>
								</table>
							</div>
						</section>

						<!-- Footer Actions -->
						<div
							class="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4"
						>
							<div class="flex flex-wrap items-center gap-2">
								<Popover.Root bind:open={popoverOpen}>
									<Popover.Trigger
										class="inline-flex h-9 items-center rounded-button border border-border-input bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
									>
										Deployment notes
									</Popover.Trigger>
									<Popover.Portal>
										<Popover.Content
											sideOffset={6}
											class="z-50 w-72 rounded-xl border border-muted bg-background p-3.5 shadow-popover"
										>
											<div class="space-y-2.5">
												<Label.Root
													for="quick-note"
													class="text-sm font-medium"
												>
													Quick deployment note
												</Label.Root>
												<Input.Root
													id="quick-note"
													bind:value={quickNote}
													class="h-9 w-full rounded-input border border-border-input bg-background px-2.5 text-sm outline-hidden focus:border-foreground"
												/>
												<div class="flex justify-end">
													<Popover.Close
														class="inline-flex h-8 items-center rounded-button bg-dark px-3 text-xs font-semibold text-background"
													>
														Done
													</Popover.Close>
												</div>
											</div>
										</Popover.Content>
									</Popover.Portal>
								</Popover.Root>

								<AlertDialog.Root bind:open={deleteOpen}>
									<AlertDialog.Trigger
										class="inline-flex h-9 items-center rounded-button border border-destructive/40 px-3 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10"
									>
										Delete project
									</AlertDialog.Trigger>
									<AlertDialog.Portal>
										<AlertDialog.Overlay
											class="fixed inset-0 z-50 bg-black/50"
										/>
										<AlertDialog.Content
											class="fixed top-1/2 left-1/2 z-50 w-full max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-card border border-muted bg-background p-5 shadow-popover"
										>
											<AlertDialog.Title class="text-base font-semibold">
												Delete {projectName}?
											</AlertDialog.Title>
											<AlertDialog.Description
												class="mt-1 text-sm text-foreground-alt"
											>
												This permanently removes deployments and cannot be
												undone.
											</AlertDialog.Description>
											<div class="mt-5 flex justify-end gap-2">
												<AlertDialog.Cancel
													class="inline-flex h-9 items-center rounded-button border border-border-input px-3 text-xs font-medium hover:bg-muted"
												>
													Cancel
												</AlertDialog.Cancel>
												<AlertDialog.Action
													data-agent-confirm={`Permanently delete project ${projectName}`}
													onclick={() => {
														projectDeleted = true;
														deleteOpen = false;
														pushTimeline(
															`Deleted project "${projectName}"`
														);
													}}
													class="inline-flex h-9 items-center rounded-button bg-destructive px-3.5 text-xs font-semibold text-white"
												>
													Confirm delete
												</AlertDialog.Action>
											</div>
										</AlertDialog.Content>
									</AlertDialog.Portal>
								</AlertDialog.Root>
							</div>

							<Button.Root
								type="button"
								onclick={saveWorkspace}
								class="inline-flex h-9 items-center rounded-button bg-dark px-4 text-xs font-semibold text-background shadow-btn transition-colors hover:bg-dark/90"
							>
								Save changes
							</Button.Root>
						</div>
					</Tabs.Content>

					<!-- TAB 2: BILLING -->
					<Tabs.Content value="billing" class="pt-5">
						<section aria-label="Billing" class="divide-y divide-border">
							<div class="flex items-center justify-between pb-3.5">
								<Label.Root
									for="auto-renew"
									class="text-sm font-medium text-foreground"
								>
									Auto renew
								</Label.Root>
								<Switch.Root
									id="auto-renew"
									bind:checked={autoRenew}
									class="peer inline-flex h-[24px] min-h-[24px] w-[42px] shrink-0 cursor-pointer items-center rounded-full px-[3px] transition-colors focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-foreground data-[state=unchecked]:bg-dark-10 data-[state=unchecked]:shadow-mini-inset dark:data-[state=checked]:bg-foreground"
								>
									<Switch.Thumb
										class="pointer-events-none block size-[18px] shrink-0 rounded-full bg-background transition-transform data-[state=checked]:translate-x-[18px] data-[state=unchecked]:translate-x-0 data-[state=unchecked]:shadow-mini dark:border dark:border-background/30 dark:bg-background dark:shadow-popover dark:data-[state=unchecked]:bg-foreground"
									/>
								</Switch.Root>
							</div>

							<div class="space-y-1.5 py-4">
								<Label.Root
									for="billing-plan"
									class="text-sm font-medium text-foreground"
								>
									Billing plan
								</Label.Root>
								<Select.Root
									type="single"
									bind:value={billingPlan}
									items={billingPlans}
								>
									<Select.Trigger
										id="billing-plan"
										aria-label="Billing plan"
										class="flex h-10 w-full items-center justify-between rounded-input border border-border-input bg-background px-3 text-sm"
									>
										<span>
											{billingPlans.find((p) => p.value === billingPlan)
												?.label}
										</span>
										<CaretUpDown class="size-4 text-foreground-alt" />
									</Select.Trigger>
									<Select.Portal>
										<Select.Content
											sideOffset={6}
											class="z-50 w-(--bits-select-anchor-width) rounded-xl border border-muted bg-background p-1 shadow-popover"
										>
											{#each billingPlans as p (p.value)}
												<Select.Item
													value={p.value}
													label={p.label}
													class="flex h-9 cursor-pointer items-center justify-between rounded-button px-2.5 text-sm outline-hidden data-highlighted:bg-muted"
												>
													{#snippet children({ selected })}
														<span>{p.label}</span>
														{#if selected}
															<Check class="size-3.5" weight="bold" />
														{/if}
													{/snippet}
												</Select.Item>
											{/each}
										</Select.Content>
									</Select.Portal>
								</Select.Root>
							</div>

							<Collapsible.Root bind:open={taxOpen} class="py-4">
								<Collapsible.Trigger
									class="flex w-full items-center justify-between text-sm font-medium text-foreground"
								>
									<span>Tax details</span>
									{#if taxOpen}
										<Minus class="size-3.5 text-foreground-alt" />
									{:else}
										<Plus class="size-3.5 text-foreground-alt" />
									{/if}
								</Collapsible.Trigger>
								<Collapsible.Content class="pt-3">
									<div data-agent-secret class="space-y-1.5">
										<div class="flex items-baseline justify-between gap-2">
											<Label.Root
												for="tax-id"
												class="text-sm font-medium text-foreground"
											>
												Tax ID
											</Label.Root>
											<span
												data-agent-hidden
												class="font-mono text-xs text-foreground-alt"
											>
												data-agent-secret
											</span>
										</div>
										<Input.Root
											id="tax-id"
											bind:value={taxId}
											class="h-10 w-full rounded-input border border-border-input bg-background px-3 font-mono text-sm outline-hidden focus:border-foreground"
										/>
									</div>
								</Collapsible.Content>
							</Collapsible.Root>

							<div class="flex flex-wrap items-center justify-between gap-3 pt-4">
								<div>
									<p class="text-sm font-medium text-foreground">
										Compute credits: {credits.toLocaleString()}
									</p>
									<p
										data-agent-hidden
										class="mt-0.5 font-mono text-xs text-foreground-alt"
									>
										data-agent-confirm
									</p>
								</div>
								<Button.Root
									type="button"
									data-agent-confirm="Charges $20 to your saved card for 1,000 compute credits"
									onclick={buyCredits}
									class="inline-flex h-9 items-center rounded-button bg-dark px-3.5 text-xs font-semibold text-background hover:bg-dark/90"
								>
									Buy 1,000 credits
								</Button.Root>
							</div>
						</section>
					</Tabs.Content>

					<!-- TAB 3: SECURITY -->
					<Tabs.Content value="security" class="pt-5">
						<section aria-label="Security" class="space-y-5">
							<div class="space-y-1.5">
								<div class="flex items-baseline justify-between gap-2">
									<Label.Root
										for="two-factor"
										class="text-sm font-medium text-foreground"
									>
										2FA verification code
									</Label.Root>
									<span
										data-agent-hidden
										class="font-mono text-xs text-foreground-alt"
									>
										secret
									</span>
								</div>
								<PinInput.Root
									inputId="two-factor"
									bind:value={twoFactorCode}
									maxlength={6}
									class="flex items-center gap-2"
								>
									{#snippet children({ cells })}
										{#each cells as cell, i (i)}
											<PinInput.Cell
												{cell}
												class="flex h-10 w-9 items-center justify-center rounded-input border border-border-input bg-background font-mono text-sm font-semibold"
											>
												{cell.char ?? ""}
											</PinInput.Cell>
										{/each}
									{/snippet}
								</PinInput.Root>
							</div>

							<div class="space-y-1.5">
								<div class="flex items-baseline justify-between gap-2">
									<Label.Root
										for="signing-secret"
										class="text-sm font-medium text-foreground"
									>
										API signing secret
									</Label.Root>
									<span
										data-agent-hidden
										class="font-mono text-xs text-foreground-alt"
									>
										type="password"
									</span>
								</div>
								<Input.Root
									id="signing-secret"
									type="password"
									bind:value={signingSecret}
									class="h-10 w-full rounded-input border border-border-input bg-background px-3 font-mono text-sm outline-hidden focus:border-foreground"
								/>
							</div>

							<Accordion.Root
								type="single"
								bind:value={policyOpen}
								aria-label="Security policies"
								class="divide-y divide-border border-y border-border"
							>
								<Accordion.Item value="sso" class="py-3">
									<Accordion.Header>
										<Accordion.Trigger
											class="flex w-full items-center justify-between text-sm font-medium text-foreground"
										>
											<span>Single Sign-On policy</span>
											{#if policyOpen === "sso"}
												<Minus class="size-3.5 text-foreground-alt" />
											{:else}
												<Plus class="size-3.5 text-foreground-alt" />
											{/if}
										</Accordion.Trigger>
									</Accordion.Header>
									<Accordion.Content class="pt-3">
										<div class="flex items-center justify-between">
											<Label.Root
												for="enforce-sso"
												class="text-sm font-medium text-foreground"
											>
												Enforce SSO
											</Label.Root>
											<Switch.Root
												id="enforce-sso"
												bind:checked={enforceSso}
												class="peer inline-flex h-[24px] min-h-[24px] w-[42px] shrink-0 cursor-pointer items-center rounded-full px-[3px] transition-colors focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-foreground data-[state=unchecked]:bg-dark-10 data-[state=unchecked]:shadow-mini-inset dark:data-[state=checked]:bg-foreground"
											>
												<Switch.Thumb
													class="pointer-events-none block size-[18px] shrink-0 rounded-full bg-background transition-transform data-[state=checked]:translate-x-[18px] data-[state=unchecked]:translate-x-0 data-[state=unchecked]:shadow-mini dark:border dark:border-background/30 dark:bg-background dark:shadow-popover dark:data-[state=unchecked]:bg-foreground"
												/>
											</Switch.Root>
										</div>
									</Accordion.Content>
								</Accordion.Item>

								<Accordion.Item value="ip" class="py-3">
									<Accordion.Header>
										<Accordion.Trigger
											class="flex w-full items-center justify-between text-sm font-medium text-foreground"
										>
											<span>IP allowlist</span>
											{#if policyOpen === "ip"}
												<Minus class="size-3.5 text-foreground-alt" />
											{:else}
												<Plus class="size-3.5 text-foreground-alt" />
											{/if}
										</Accordion.Trigger>
									</Accordion.Header>
									<Accordion.Content class="pt-3">
										<Label.Root
											for="allowed-cidrs"
											class="mb-1.5 block text-sm font-medium text-foreground"
										>
											Allowed CIDR blocks
										</Label.Root>
										<Textarea.Root
											id="allowed-cidrs"
											bind:value={allowedCidrs}
											rows={2}
											class="w-full rounded-input border border-border-input bg-background px-3 py-2 font-mono text-sm outline-hidden focus:border-foreground"
										/>
									</Accordion.Content>
								</Accordion.Item>
							</Accordion.Root>

							<div data-agent-hidden class="space-y-1.5">
								<div class="flex items-baseline justify-between gap-2">
									<Label.Root
										for="recovery-codes"
										class="text-sm font-medium text-foreground"
									>
										Recovery backup codes
									</Label.Root>
									<span class="font-mono text-xs text-foreground-alt">
										data-agent-hidden
									</span>
								</div>
								<Input.Root
									id="recovery-codes"
									aria-label="Recovery codes"
									bind:value={recoveryCode}
									class="h-10 w-full rounded-input border border-border-input bg-background px-3 font-mono text-sm text-foreground-alt outline-hidden focus:border-foreground"
								/>
							</div>
						</section>
					</Tabs.Content>
				</Tabs.Root>
			</div>
		</main>

		<!-- RIGHT CONSOLE: Playbooks + Tabs + Docked Timeline + Approval Overlay -->
		<aside
			data-agent-hidden
			class="relative flex min-h-0 flex-col border-t border-border bg-background lg:border-t-0 lg:border-l"
		>
			<!-- 1. Compact Playbooks List -->
			<div class="shrink-0 border-b border-border">
				<div class="border-b border-border px-4 py-2 font-mono text-xs text-foreground-alt">
					playbooks
				</div>
				<div class="divide-y divide-border">
					{#each playbooks as pb (pb.id)}
						<Button.Root
							type="button"
							disabled={runningAct || Boolean(pendingConfirm)}
							onclick={() => runAllSteps(pb.steps, pb.title)}
							class="flex h-9 w-full items-center justify-between gap-2 px-4 text-left text-xs transition-colors hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-hidden disabled:opacity-45"
						>
							<span
								class="flex min-w-0 items-center gap-2 font-medium text-foreground"
							>
								<Play class="size-3 shrink-0 text-foreground-alt" weight="fill" />
								<span class="truncate">{pb.title}</span>
							</span>
							<span class="shrink-0 font-mono text-xs text-foreground-alt">
								{pb.steps.length}
							</span>
						</Button.Root>
					{/each}
				</div>
			</div>

			<!-- 2 & 3. Console Tabs (Real Bits UI Tabs) -->
			<Tabs.Root
				bind:value={consoleTab}
				onValueChange={(value) => {
					if (value === "snapshot") refreshSnapshot();
				}}
				class="flex min-h-0 flex-1 flex-col"
			>
				<Tabs.List
					aria-label="Console views"
					class="flex shrink-0 items-center gap-1 border-b border-border px-3"
				>
					{#each [{ id: "run", label: "Run" }, { id: "snapshot", label: "Snapshot" }, { id: "query", label: "Query" }, { id: "tools", label: "Tools" }] as t (t.id)}
						<Tabs.Trigger
							value={t.id}
							class="-mb-px h-9 border-b-2 border-transparent px-2.5 text-xs font-medium text-foreground-alt transition-colors hover:text-foreground focus-visible:outline-hidden data-[state=active]:border-foreground data-[state=active]:text-foreground"
						>
							{t.label}
						</Tabs.Trigger>
					{/each}
				</Tabs.List>

				<Tabs.Content
					value="run"
					class="min-h-0 flex-1 flex-col overflow-hidden data-[state=active]:flex"
				>
					<div
						class="flex shrink-0 items-center justify-between border-b border-border px-4 py-2 font-mono text-xs"
					>
						<span class="text-foreground-alt">
							{runSummary ??
								`${parsedSteps.length} ${parsedSteps.length === 1 ? "step" : "steps"}`}
						</span>
						<Button.Root
							type="button"
							onclick={() => (editingJson = !editingJson)}
							class="text-foreground-alt underline underline-offset-4 hover:text-foreground"
						>
							{editingJson ? "Steps" : "Edit JSON"}
						</Button.Root>
					</div>

					<ScrollArea.Root class="relative min-h-0 flex-1 overflow-hidden">
						<ScrollArea.Viewport class="h-full w-full">
							{#if editingJson}
								<Textarea.Root
									bind:value={actJson}
									aria-label="Act JSON payload"
									spellcheck={false}
									class="min-h-[260px] w-full resize-none bg-background p-4 font-mono text-xs leading-relaxed text-foreground outline-hidden"
								/>
							{:else if jsonError}
								<p class="p-4 font-mono text-xs text-destructive">{jsonError}</p>
							{:else}
								<div class="divide-y divide-border">
									{#each parsedSteps as step, i (i + step.ref + step.action)}
										<AgentStepRow
											status={stepStates[i]?.status ?? "idle"}
											target={step.ref}
											call={formatStepCall(step.action, step.args)}
											result={stepStates[i]?.result ?? null}
										/>
									{/each}
								</div>
							{/if}
						</ScrollArea.Viewport>
						<ScrollArea.Scrollbar
							orientation="vertical"
							class="flex w-2.5 touch-none rounded-full border-l border-l-transparent bg-muted p-px transition-all duration-200 select-none hover:w-3 hover:bg-dark-10 data-[state=hidden]:animate-out data-[state=hidden]:fade-out-0 data-[state=visible]:animate-in data-[state=visible]:fade-in-0"
						>
							<ScrollArea.Thumb class="flex-1 rounded-full bg-muted-foreground" />
						</ScrollArea.Scrollbar>
					</ScrollArea.Root>

					<div
						class="flex shrink-0 items-center justify-between gap-2 border-t border-border bg-background px-4 py-2.5"
					>
						<Button.Root
							type="button"
							disabled={runningAct || Boolean(pendingConfirm) || !parsedSteps.length}
							onclick={runNextStep}
							class="inline-flex h-8 items-center rounded-button border border-border-input bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-45"
						>
							Step
						</Button.Root>
						<Button.Root
							type="button"
							disabled={runningAct || Boolean(pendingConfirm) || !parsedSteps.length}
							onclick={() => runAllSteps()}
							class="inline-flex h-8 items-center gap-1.5 rounded-button bg-dark px-3 text-xs font-semibold text-background transition-colors hover:bg-dark/90 disabled:opacity-45"
						>
							<Play class="size-3" weight="fill" />
							<span>Run</span>
							<kbd class="ml-1 font-mono text-[10px] opacity-75">⌘↵</kbd>
						</Button.Root>
					</div>
				</Tabs.Content>

				<Tabs.Content
					value="snapshot"
					class="min-h-0 flex-1 flex-col overflow-hidden data-[state=active]:flex"
				>
					<div class="flex shrink-0 items-center gap-2 border-b border-border px-3 py-2">
						<div class="relative flex-1">
							<MagnifyingGlass
								class="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-foreground-alt"
							/>
							<Input.Root
								bind:value={snapshotFilter}
								placeholder="Filter snapshot"
								aria-label="Filter snapshot"
								class="h-8 w-full rounded-button border border-border-input bg-background pr-2.5 pl-8 font-mono text-xs text-foreground outline-hidden focus:border-foreground"
							/>
						</div>
						{#if showRawSnapshot}
							<Button.Root
								type="button"
								onclick={() =>
									copyText(
										JSON.stringify(filteredSnapshot, null, 2),
										(v) => (copiedSnapshot = v)
									)}
								aria-label="Copy JSON"
								class="inline-flex items-center justify-center rounded-md px-2 py-1.5 text-sm font-medium text-foreground-alt transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden"
							>
								{#if copiedSnapshot}
									<Check class="size-4" />
								{:else}
									<CopySimple class="size-4" />
								{/if}
							</Button.Root>
						{/if}
						<Button.Root
							type="button"
							onclick={() => (showRawSnapshot = !showRawSnapshot)}
							class="shrink-0 font-mono text-xs text-foreground-alt underline underline-offset-4 hover:text-foreground"
						>
							{showRawSnapshot ? "Rows" : "JSON"}
						</Button.Root>
					</div>

					<ScrollArea.Root class="relative min-h-0 flex-1 overflow-hidden">
						<ScrollArea.Viewport class="h-full w-full">
							{#if showRawSnapshot}
								<div class="p-3 pr-4">
									<JsonTree value={filteredSnapshot} defaultOpenDepth={2} />
								</div>
							{:else}
								<div class="divide-y divide-border">
									{#each filteredSnapshot as comp (comp.ref)}
										<AgentSnapshotRow
											item={comp}
											flashKey={flashKeys[comp.ref] ?? 0}
											showPath={true}
										/>
									{/each}
								</div>
							{/if}
						</ScrollArea.Viewport>
						<ScrollArea.Scrollbar
							orientation="vertical"
							class="flex w-2.5 touch-none rounded-full border-l border-l-transparent bg-muted p-px transition-all duration-200 select-none hover:w-3 hover:bg-dark-10 data-[state=hidden]:animate-out data-[state=hidden]:fade-out-0 data-[state=visible]:animate-in data-[state=visible]:fade-in-0"
						>
							<ScrollArea.Thumb class="flex-1 rounded-full bg-muted-foreground" />
						</ScrollArea.Scrollbar>
					</ScrollArea.Root>
				</Tabs.Content>

				<Tabs.Content
					value="query"
					class="min-h-0 flex-1 flex-col overflow-hidden data-[state=active]:flex"
				>
					<div class="shrink-0 space-y-3 border-b border-border p-4">
						<div class="grid grid-cols-2 gap-2.5">
							<div class="space-y-1">
								<Label.Root
									for="query-text"
									class="font-mono text-xs text-foreground-alt"
								>
									text
								</Label.Root>
								<Input.Root
									id="query-text"
									bind:value={queryText}
									placeholder="renew, Jane"
									class="h-8 w-full rounded-button border border-border-input bg-background px-2.5 font-mono text-xs outline-hidden focus:border-foreground"
								/>
							</div>
							<div class="space-y-1">
								<Label.Root
									for="query-within"
									class="font-mono text-xs text-foreground-alt"
								>
									within
								</Label.Root>
								<Input.Root
									id="query-within"
									bind:value={queryWithin}
									placeholder="Deployment region"
									class="h-8 w-full rounded-button border border-border-input bg-background px-2.5 font-mono text-xs outline-hidden focus:border-foreground"
								/>
							</div>
							<div class="space-y-1">
								<Label.Root
									for="query-kind"
									class="font-mono text-xs text-foreground-alt"
								>
									kind
								</Label.Root>
								<Input.Root
									id="query-kind"
									bind:value={queryKind}
									placeholder="select, switch"
									class="h-8 w-full rounded-button border border-border-input bg-background px-2.5 font-mono text-xs outline-hidden focus:border-foreground"
								/>
							</div>
							<div class="flex items-end pb-1.5">
								<div class="flex items-center gap-2">
									<Checkbox.Root
										id="query-closed"
										bind:checked={queryClosed}
										class="flex size-4 items-center justify-center rounded-5px border border-border-input bg-background data-[state=checked]:border-dark data-[state=checked]:bg-dark data-[state=checked]:text-background"
									>
										{#snippet children({ checked })}
											{#if checked}
												<Check class="size-3" weight="bold" />
											{/if}
										{/snippet}
									</Checkbox.Root>
									<Label.Root
										for="query-closed"
										class="font-mono text-xs text-foreground-alt"
									>
										closed
									</Label.Root>
								</div>
							</div>
						</div>

						<div class="flex justify-end">
							<Button.Root
								type="button"
								onclick={runQueryExplorer}
								class="inline-flex h-8 items-center rounded-button bg-dark px-3 text-xs font-semibold text-background hover:bg-dark/90"
							>
								Query
							</Button.Root>
						</div>
					</div>

					<ScrollArea.Root class="relative min-h-0 flex-1 overflow-hidden">
						<ScrollArea.Viewport class="h-full w-full">
							{#if queryResult}
								{#if queryResult.within}
									<div class="divide-y divide-border font-mono text-xs">
										{#if queryResult.within.note}
											<div class="px-4 py-2 text-foreground-alt">
												{queryResult.within.note}
											</div>
										{/if}
										{#each queryResult.within.items as item (item.value)}
											<div
												class="flex items-baseline justify-between gap-2 px-4 py-2"
											>
												<span class="font-medium text-foreground"
													>{item.label}</span
												>
												<span class="text-foreground-alt">{item.value}</span
												>
											</div>
										{/each}
									</div>
								{:else if (queryResult.components?.length ?? 0) > 0}
									<div class="divide-y divide-border">
										{#each queryResult.components ?? [] as comp (comp.ref)}
											<AgentSnapshotRow item={comp} showPath={true} />
										{/each}
									</div>
								{:else}
									<p class="px-4 py-3 font-mono text-xs text-foreground-alt">
										0 components
									</p>
								{/if}
							{/if}
						</ScrollArea.Viewport>
						<ScrollArea.Scrollbar
							orientation="vertical"
							class="flex w-2.5 touch-none rounded-full border-l border-l-transparent bg-muted p-px transition-all duration-200 select-none hover:w-3 hover:bg-dark-10 data-[state=hidden]:animate-out data-[state=hidden]:fade-out-0 data-[state=visible]:animate-in data-[state=visible]:fade-in-0"
						>
							<ScrollArea.Thumb class="flex-1 rounded-full bg-muted-foreground" />
						</ScrollArea.Scrollbar>
					</ScrollArea.Root>
				</Tabs.Content>

				<Tabs.Content
					value="tools"
					class="min-h-0 flex-1 flex-col overflow-hidden data-[state=active]:flex"
				>
					<div
						class="shrink-0 border-b border-border px-4 py-2.5 font-mono text-xs text-foreground-alt"
					>
						isWebMCPSupported() →
						<strong class="text-foreground">{String(webmcpSupported)}</strong>
					</div>

					<ScrollArea.Root class="relative min-h-0 flex-1 overflow-hidden">
						<ScrollArea.Viewport class="h-full w-full">
							<div class="divide-y divide-border border-b border-border">
								{#each agentTools as tool (tool.name)}
									<div class="space-y-1 px-4 py-3">
										<div
											class="flex items-baseline justify-between gap-2 font-mono text-xs"
										>
											<span class="font-semibold text-foreground"
												>{tool.name}</span
											>
											<span class="text-foreground-alt">
												{[
													tool.annotations.readOnlyHint
														? "readOnly"
														: null,
													tool.annotations.untrustedContentHint
														? "untrustedContent"
														: null,
													tool.annotations.consequentialHint
														? "consequential"
														: null,
												]
													.filter(Boolean)
													.join(" · ")}
											</span>
										</div>
										<p class="text-xs leading-relaxed text-foreground-alt">
											{tool.description}
										</p>
									</div>
								{/each}
							</div>

							<div class="p-4">
								<div
									class="flex items-center justify-between gap-2 rounded-9px border border-border bg-muted/40 py-2 pr-2 pl-3"
								>
									<pre
										class="min-w-0 flex-1 overflow-x-auto font-mono text-xs text-foreground">{devtoolsSnippet}</pre>
									<Button.Root
										type="button"
										onclick={() =>
											copyText(devtoolsSnippet, (v) => (copiedSnippet = v))}
										aria-label="Copy snippet"
										class="inline-flex shrink-0 items-center justify-center rounded-md px-2 py-1.5 text-sm font-medium text-foreground-alt transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden"
									>
										{#if copiedSnippet}
											<Check class="size-4" />
										{:else}
											<CopySimple class="size-4" />
										{/if}
									</Button.Root>
								</div>
							</div>
						</ScrollArea.Viewport>
						<ScrollArea.Scrollbar
							orientation="vertical"
							class="flex w-2.5 touch-none rounded-full border-l border-l-transparent bg-muted p-px transition-all duration-200 select-none hover:w-3 hover:bg-dark-10 data-[state=hidden]:animate-out data-[state=hidden]:fade-out-0 data-[state=visible]:animate-in data-[state=visible]:fade-in-0"
						>
							<ScrollArea.Thumb class="flex-1 rounded-full bg-muted-foreground" />
						</ScrollArea.Scrollbar>
					</ScrollArea.Root>
				</Tabs.Content>
			</Tabs.Root>

			<!-- 4. Unified Docked Timeline -->
			<div class="flex h-[176px] shrink-0 flex-col border-t border-border bg-background">
				<div
					class="flex shrink-0 items-center justify-between border-b border-border px-4 py-1.5"
				>
					<span class="font-mono text-xs text-foreground-alt">timeline</span>
					{#if timeline.length > 0}
						<Button.Root
							type="button"
							onclick={() => (timeline = [])}
							class="font-mono text-xs text-foreground-alt hover:text-foreground"
						>
							Clear
						</Button.Root>
					{/if}
				</div>
				<ScrollArea.Root class="relative min-h-0 flex-1 overflow-hidden">
					<ScrollArea.Viewport class="h-full w-full">
						{#if timeline.length === 0}
							<p class="px-4 py-3 font-mono text-xs text-foreground-alt">
								No events yet.
							</p>
						{:else}
							<div class="divide-y divide-border">
								{#each timeline as entry (entry.id)}
									<div
										class="flex items-baseline justify-between gap-3 px-4 py-1.5 font-mono text-xs"
									>
										<span
											class="truncate {entry.kind === 'error'
												? 'text-destructive'
												: 'text-foreground'}"
										>
											{entry.label}
										</span>
										<span class="shrink-0 text-foreground-alt"
											>{entry.meta}</span
										>
									</div>
								{/each}
							</div>
						{/if}
					</ScrollArea.Viewport>
					<ScrollArea.Scrollbar
						orientation="vertical"
						class="flex w-2.5 touch-none rounded-full border-l border-l-transparent bg-muted p-px transition-all duration-200 select-none hover:w-3 hover:bg-dark-10 data-[state=hidden]:animate-out data-[state=hidden]:fade-out-0 data-[state=visible]:animate-in data-[state=visible]:fade-in-0"
					>
						<ScrollArea.Thumb class="flex-1 rounded-full bg-muted-foreground" />
					</ScrollArea.Scrollbar>
				</ScrollArea.Root>
			</div>

			<!-- 5. Docked Approval Overlay (covers Timeline cleanly with zero layout shift) -->
			{#if pendingConfirm}
				<AgentApproval
					step={pendingConfirm.step}
					onApprove={() => pendingConfirm?.resolve(true)}
					onDeny={() => pendingConfirm?.resolve(false)}
				/>
			{/if}
		</aside>
	</div>
</div>

<!-- Bits UI-themed Agent Control Frame (hidden from agent discovery) -->
<div
	data-agent-hidden
	aria-live="polite"
	class="pointer-events-none fixed inset-0 z-50 transition-opacity duration-200 {controlActive
		? 'opacity-100'
		: 'opacity-0'}"
>
	<div class="bits-agent-viewport-frame absolute inset-0"></div>

	{#if controlActive}
		<div class="fixed bottom-4 left-1/2 -translate-x-1/2">
			<div
				class="pointer-events-auto flex items-center gap-2.5 rounded-full border border-tertiary/45 bg-background/95 py-1.5 pr-1.5 pl-3.5 text-xs shadow-lg backdrop-blur-md"
			>
				<span class="relative flex size-2 shrink-0">
					<span
						class="absolute inline-flex h-full w-full animate-ping rounded-full bg-tertiary opacity-75"
					></span>
					<span class="relative inline-flex size-2 rounded-full bg-tertiary"></span>
				</span>
				<span class="font-medium text-foreground">Agent is controlling this page</span>
				<span class="text-foreground-alt/40">·</span>
				<span class="max-w-[240px] truncate font-mono text-[11px] text-foreground-alt">
					{controlStatus}
				</span>
				<button
					type="button"
					onclick={stopAgentControl}
					class="ml-1 inline-flex h-6 items-center rounded-full bg-tertiary px-2.5 text-[11px] font-medium text-neutral-950 transition-opacity hover:opacity-90"
				>
					Stop
				</button>
			</div>
		</div>
	{/if}
</div>

<style>
	.bits-agent-viewport-frame {
		box-shadow:
			inset 0 0 0 1.5px color-mix(in srgb, var(--tertiary) 85%, transparent),
			inset 0 0 26px 0px color-mix(in srgb, var(--tertiary) 22%, transparent);
		background:
			radial-gradient(
				65% 18% at 50% 0%,
				color-mix(in srgb, var(--tertiary) 12%, transparent),
				transparent
			),
			radial-gradient(
				65% 20% at 50% 100%,
				color-mix(in srgb, var(--tertiary) 16%, transparent),
				transparent
			);
		animation: bits-viewport-breathe 2.4s ease-in-out infinite;
	}

	@keyframes bits-viewport-breathe {
		0%,
		100% {
			box-shadow:
				inset 0 0 0 1.5px color-mix(in srgb, var(--tertiary) 75%, transparent),
				inset 0 0 20px 0px color-mix(in srgb, var(--tertiary) 16%, transparent);
		}
		50% {
			box-shadow:
				inset 0 0 0 1.5px color-mix(in srgb, var(--tertiary) 95%, transparent),
				inset 0 0 32px 2px color-mix(in srgb, var(--tertiary) 28%, transparent);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.bits-agent-viewport-frame {
			animation: none;
		}
	}
</style>
