import { afterEach, describe, expect, it, vi } from "vitest";
import {
	agentTools,
	composeAgents,
	createAgent,
	isWebMCPSupported,
	registerAgentControl,
	registerTools,
	type ComposableAgent,
	type WebMCPModelContext,
	type WebMCPToolRegistration,
} from "./index.js";
import { clickChildByLabel } from "./dom.js";

describe("bits-ui/experimental/agent", () => {
	const cleanups: (() => void)[] = [];

	afterEach(() => {
		while (cleanups.length > 0) {
			cleanups.pop()?.();
		}
		document.body.innerHTML = "";
		delete (document as Document & { modelContext?: WebMCPModelContext }).modelContext;
	});

	it("discovers registered controls and native inputs in document order", async () => {
		const container = document.createElement("div");
		container.innerHTML = `
			<label for="name-input">Project name</label>
			<input id="name-input" type="text" value="Apollo" />
			<label for="secret-input">API key</label>
			<input id="secret-input" type="password" value="sk_live_123" />
			<div data-agent-hidden>
				<label for="hidden-input">Recovery code</label>
				<input id="hidden-input" type="text" value="TOP-SECRET" />
			</div>
			<button type="button" data-agent-confirm="Charges $20">Buy credits</button>
		`;
		document.body.appendChild(container);

		let customChecked = false;
		const toggleEl = document.createElement("button");
		toggleEl.setAttribute("role", "switch");
		toggleEl.setAttribute("aria-label", "Auto deploy");
		container.appendChild(toggleEl);

		cleanups.push(
			registerAgentControl(
				{},
				{
					component: "switch",
					getElements: () => [toggleEl],
					getState: () => ({ checked: customChecked }),
					actions: {
						setChecked: (v) => {
							customChecked = Boolean(v);
						},
					},
				}
			)
		);

		const agent = createAgent();
		const snap = agent.snapshot();

		expect(snap.map((c) => c.label)).toEqual([
			"Project name",
			"API key",
			"Buy credits",
			"Auto deploy",
		]);

		// Secret value is redacted
		const apiKey = snap.find((c) => c.label === "API key");
		expect(apiKey?.value).toBe("[redacted]");
		expect(apiKey?.secret).toBe(true);

		// Hidden subtree is completely absent
		expect(snap.find((c) => c.label === "Recovery code")).toBeUndefined();

		// Confirm message is exposed
		const buyBtn = snap.find((c) => c.label === "Buy credits");
		expect(buyBtn?.confirm).toBe("Charges $20");
	});

	it("executes multi-step act(), supports expect(), and refuses secret probing", async () => {
		let clicks = 0;
		const container = document.createElement("div");
		container.innerHTML = `
			<label for="title">Title</label>
			<input id="title" value="Draft" />
			<label for="pwd">Secret</label>
			<input id="pwd" type="password" value="hunter2" />
			<button id="save" type="button">Save</button>
		`;
		document.body.appendChild(container);
		const saveBtn = container.querySelector<HTMLButtonElement>("#save")!;
		saveBtn.addEventListener("click", () => {
			clicks++;
		});

		const agent = createAgent();
		const res = await agent.act({
			steps: [
				{ ref: "Title", action: "setValue", args: ["Published"] },
				{ ref: "Title", action: "expect", args: ["Published"] },
				{ ref: "Save", action: "press" },
			],
		});

		expect(res.ok).toBe(true);
		expect(clicks).toBe(1);
		expect((container.querySelector("#title") as HTMLInputElement).value).toBe("Published");

		// Probing a secret field with expect() must fail
		const probe = await agent.act({
			steps: [{ ref: "Secret", action: "expect", args: ["hunter2"] }],
		});
		expect(probe.ok).toBe(false);
		expect(probe.error).toContain("secret");
	});

	it("enforces data-agent-confirm and allow() gates", async () => {
		let pressed = false;
		const btn = document.createElement("button");
		btn.textContent = "Delete all";
		btn.setAttribute("data-agent-confirm", "Deletes everything");
		btn.addEventListener("click", () => {
			pressed = true;
		});
		document.body.appendChild(btn);

		// Without allow, confirmed action fails with "Needs a person"
		const unguarded = createAgent();
		const blocked = await unguarded.act({
			steps: [{ ref: "Delete all", action: "press" }],
		});
		expect(blocked.ok).toBe(false);
		expect(blocked.error).toContain("Needs a person");
		expect(pressed).toBe(false);

		// With allow returning false -> declined
		const denied = createAgent({
			allow: (step) => !step.confirm,
		});
		const deniedRes = await denied.act({
			steps: [{ ref: "Delete all", action: "press" }],
		});
		expect(deniedRes.ok).toBe(false);
		expect(deniedRes.error).toContain("declined");
		expect(pressed).toBe(false);

		// With allow returning true -> executes
		const approved = createAgent({
			allow: () => true,
		});
		const okRes = await approved.act({
			steps: [{ ref: "Delete all", action: "press" }],
		});
		expect(okRes.ok).toBe(true);
		expect(pressed).toBe(true);
	});

	it("registers 3 tools with WebMCP document.modelContext and cleans up on unregister", async () => {
		expect(isWebMCPSupported()).toBe(false);

		const agent = createAgent();
		// No-ops gracefully when document.modelContext is absent
		const noopUnregister = registerTools(agent, { allow: () => true });
		expect(() => noopUnregister()).not.toThrow();

		// Throws if allow is missing
		expect(() =>
			registerTools(agent, {} as unknown as Parameters<typeof registerTools>[1])
		).toThrow();

		// Install mock WebMCP document.modelContext
		const registered = new Map<string, WebMCPToolRegistration>();
		const mockModelContext: WebMCPModelContext = {
			registerTool: vi.fn((tool, opts) => {
				registered.set(tool.name, tool);
				opts?.signal?.addEventListener("abort", () => {
					registered.delete(tool.name);
				});
				return Promise.resolve();
			}),
		};
		(document as Document & { modelContext?: WebMCPModelContext }).modelContext =
			mockModelContext;

		expect(isWebMCPSupported()).toBe(true);

		const unregister = registerTools(agent, {
			allow: (step) => step.action !== "press",
		});

		expect([...registered.keys()].sort()).toEqual(["act", "query", "snapshot"]);
		expect(registered.get("snapshot")?.annotations?.readOnlyHint).toBe(true);
		expect(registered.get("snapshot")?.annotations?.untrustedContentHint).toBe(true);
		expect(registered.get("act")?.annotations?.consequentialHint).toBe(true);
		expect(registered.get("query")?.annotations?.readOnlyHint).toBe(false);
		expect(agentTools.length).toBe(3);

		// Test executing through the registered WebMCP tool with its own allow gate
		const btn = document.createElement("button");
		btn.textContent = "Launch";
		document.body.appendChild(btn);

		const snapOut = (await registered.get("snapshot")!.execute({})) as { label?: string }[];
		expect(snapOut.some((c) => c.label === "Launch")).toBe(true);

		const actOut = (await registered.get("act")!.execute({
			steps: [{ ref: "Launch", action: "press" }],
		})) as { ok: boolean; error?: string };
		expect(actOut.ok).toBe(false);
		expect(actOut.error).toContain("refused");

		// Unregister removes all tools via AbortController
		unregister();
		expect(registered.size).toBe(0);
	});

	it("preserves registerTools allow gate when agent is wrapped in a Proxy (e.g. Svelte 5 $state)", async () => {
		let clicked = false;
		const btn = document.createElement("button");
		btn.textContent = "Charge card";
		btn.setAttribute("data-agent-confirm", "Charges $20");
		btn.addEventListener("click", () => {
			clicked = true;
		});
		document.body.appendChild(btn);

		const registered = new Map<string, WebMCPToolRegistration>();
		(document as Document & { modelContext?: WebMCPModelContext }).modelContext = {
			registerTool: (tool, opts) => {
				registered.set(tool.name, tool);
				opts?.signal?.addEventListener("abort", () => registered.delete(tool.name));
				return Promise.resolve();
			},
		};

		const rawAgent = createAgent();
		const proxiedAgent = new Proxy(rawAgent, {});

		let seenConfirm: string | undefined;
		let approve = false;
		const unregister = registerTools(proxiedAgent, {
			allow: (step) => {
				seenConfirm = step.confirm;
				return approve;
			},
		});
		cleanups.push(unregister);

		const denied = (await registered.get("act")!.execute({
			steps: [{ ref: "Charge card", action: "press" }],
		})) as { ok: boolean; error?: string };

		expect(denied.ok).toBe(false);
		expect(seenConfirm).toBe("Charges $20");
		expect(denied.error).toContain("declined");
		expect(clicked).toBe(false);

		approve = true;
		const approved = (await registered.get("act")!.execute({
			steps: [{ ref: "Charge card", action: "press" }],
		})) as { ok: boolean };
		expect(approved.ok).toBe(true);
		expect(clicked).toBe(true);
	});

	it("validates all act() steps upfront before executing step 1", async () => {
		let clicks = 0;
		const btn = document.createElement("button");
		btn.textContent = "Run side effect";
		btn.addEventListener("click", () => {
			clicks++;
		});
		document.body.appendChild(btn);

		const agent = createAgent();
		const res = await agent.act({
			steps: [
				{ ref: "Run side effect", action: "press" },
				{ ref: "", action: "press" },
			],
		});

		expect(res.ok).toBe(false);
		expect(res.error).toContain("index 1");
		expect(clicks).toBe(0);

		const badArgs = await agent.act({
			steps: [
				{ ref: "Run side effect", action: "press" },
				{
					ref: "Run side effect",
					action: "press",
					args: "not-an-array" as unknown as unknown[],
				},
			],
		});
		expect(badArgs.ok).toBe(false);
		expect(badArgs.error).toContain("args");
		expect(clicks).toBe(0);
	});

	it("uses whole-word matching and rejects ambiguous labels in clickChildByLabel", () => {
		const menu = document.createElement("div");
		let clicked = "";
		menu.innerHTML = `
			<button data-item>Editor</button>
			<button data-item>Edit <span data-agent-hidden>shortcut</span></button>
			<button data-item>Delete draft</button>
			<button data-item>Delete project</button>
		`;
		for (const el of menu.querySelectorAll("button")) {
			el.addEventListener("click", () => {
				clicked = el.textContent?.trim() ?? "";
			});
		}
		document.body.appendChild(menu);

		// Whole-word "Edit" must match "Edit" (ignoring data-agent-hidden), not "Editor"
		clickChildByLabel(menu, "Edit", "[data-item]");
		expect(clicked).toContain("Edit");
		expect(clicked).not.toBe("Editor");

		// Partial word "Edit" should never match "Editor" when only "Editor" exists
		const editorOnly = document.createElement("div");
		editorOnly.innerHTML = `<button data-item>Editor</button>`;
		expect(() => clickChildByLabel(editorOnly, "Edit", "[data-item]")).toThrow(
			/No clickable item/
		);

		// Ambiguous whole-word match must throw rather than clicking the first match
		expect(() => clickChildByLabel(menu, "Delete", "[data-item]")).toThrow(/Ambiguous/);
	});

	it("omits unlabeled standalone buttons from snapshot()", () => {
		const container = document.createElement("div");
		container.innerHTML = `
			<button type="button"><svg aria-hidden="true"></svg></button>
			<button type="button">Labeled button</button>
		`;
		document.body.appendChild(container);

		const agent = createAgent();
		const snap = agent.snapshot();
		expect(snap.map((c) => c.label)).toEqual(["Labeled button"]);
	});

	it("composes a bits-ui agent with an external UI SDK-shaped agent behind one WebMCP surface", async () => {
		const container = document.createElement("div");
		container.innerHTML = `
			<label for="bits-title">Project name</label>
			<input id="bits-title" value="Apollo" />
			<button type="button" data-agent-confirm="Charges $20">Buy credits</button>
			<button type="button">Save</button>
		`;
		document.body.appendChild(container);
		let creditsClicked = false;
		container.querySelectorAll("button")[0]!.addEventListener("click", () => {
			creditsClicked = true;
		});

		const bitsAgent = createAgent({ root: container });

		// Simulate an external @ui-sdk/svelte agent bridge
		let uiRegion = "us-east";
		let uiDangerPressed = false;
		const uiSdkAgent: ComposableAgent = {
			snapshot: () => [
				{
					ref: "c1",
					component: "select",
					label: "Region",
					value: uiRegion,
					actions: ["setValue"],
				},
				{
					ref: "c2",
					component: "button",
					label: "Purge cache",
					confirm: "Clears edge cache",
					actions: ["press"],
				},
				{
					ref: "c3",
					component: "button",
					label: "Save",
					actions: ["press"],
				},
			],
			query: async (input) => {
				if (input?.within === "c1" || input?.within === "Region") {
					return {
						within: {
							ref: "c1",
							component: "select",
							label: "Region",
							items: [
								{ value: "us-east", label: "US East" },
								{ value: "eu-central", label: "EU Central" },
							],
							total: 2,
							from: 0,
							more: 0,
						},
					};
				}
				return { components: uiSdkAgent.snapshot() };
			},
			act: async ({ steps }) => {
				const results = [];
				for (const s of steps) {
					if (s.ref === "c1" || s.ref === "Region") {
						uiRegion = String(s.args?.[0] ?? "");
						results.push({
							ref: "c1",
							component: "select",
							label: "Region",
							action: s.action,
							ok: true,
							value: uiRegion,
						});
					} else if (s.ref === "c2" || s.ref === "Purge cache") {
						uiDangerPressed = true;
						results.push({
							ref: "c2",
							component: "button",
							label: "Purge cache",
							action: s.action,
							ok: true,
						});
					}
				}
				return { ok: true, results, state: { "Region (c1)": uiRegion } };
			},
		};

		const composed = composeAgents({ bits: bitsAgent, ui: uiSdkAgent });

		// 1. Merged snapshot namespaces refs cleanly
		const snap = composed.snapshot();
		expect(snap.some((c) => c.ref.startsWith("bits:") && c.label === "Project name")).toBe(
			true
		);
		expect(snap.some((c) => c.ref === "ui:c1" && c.label === "Region")).toBe(true);

		// 2. Ambiguous unprefixed label across bridges fails with prefixed ref suggestions
		const ambiguous = await composed.act({
			steps: [{ ref: "Save", action: "press" }],
		});
		expect(ambiguous.ok).toBe(false);
		expect(ambiguous.error).toContain("Ambiguous");
		expect(ambiguous.error).toContain("ui:c3");

		// 3. Cross-bridge act() routes by unprefixed label and prefixed ref in one batch
		const crossRes = await composed.act({
			steps: [
				{ ref: "Project name", action: "setValue", args: ["Atlas"] },
				{ ref: "ui:c1", action: "setValue", args: ["eu-central"] },
			],
		});
		expect(crossRes.ok).toBe(true);
		expect((container.querySelector("#bits-title") as HTMLInputElement).value).toBe("Atlas");
		expect(uiRegion).toBe("eu-central");
		expect(crossRes.results.map((r) => r.ref)).toEqual([
			expect.stringMatching(/^bits:/),
			"ui:c1",
		]);

		// 4. query({ within }) routes to the owning bridge and namespaces the returned ref
		const withinRes = await composed.query({ within: "Region" });
		expect(withinRes.within?.ref).toBe("ui:c1");
		expect(withinRes.within?.items.length).toBe(2);

		// 5. registerTools(composed, { allow }) gates BOTH bits-ui and external bridge confirms
		const tools = new Map<string, WebMCPToolRegistration>();
		(document as Document & { modelContext?: WebMCPModelContext }).modelContext = {
			registerTool: (tool, opts) => {
				tools.set(tool.name, tool);
				opts?.signal?.addEventListener("abort", () => tools.delete(tool.name));
				return Promise.resolve();
			},
		};

		const seenConfirms: string[] = [];
		let approve = false;
		const unregister = registerTools(composed, {
			allow: (step) => {
				if (step.confirm) {
					seenConfirms.push(step.confirm);
					return approve;
				}
				return true;
			},
		});
		cleanups.push(unregister);

		const actTool = tools.get("act")!;
		const deniedBits = (await actTool.execute({
			steps: [{ ref: "Buy credits", action: "press" }],
		})) as { ok: boolean; error?: string };
		expect(deniedBits.ok).toBe(false);
		expect(seenConfirms).toContain("Charges $20");
		expect(creditsClicked).toBe(false);

		const deniedUi = (await actTool.execute({
			steps: [{ ref: "Purge cache", action: "press" }],
		})) as { ok: boolean; error?: string };
		expect(deniedUi.ok).toBe(false);
		expect(seenConfirms).toContain("Clears edge cache");
		expect(uiDangerPressed).toBe(false);

		approve = true;
		const approvedBoth = (await actTool.execute({
			steps: [
				{ ref: "Buy credits", action: "press" },
				{ ref: "Purge cache", action: "press" },
			],
		})) as { ok: boolean };
		expect(approvedBoth.ok).toBe(true);
		expect(creditsClicked).toBe(true);
		expect(uiDangerPressed).toBe(true);
	});

	it("enforces data-agent-confirm on exact-match press even when an earlier whole-word label matches", async () => {
		const menu = document.createElement("div");
		menu.setAttribute("aria-label", "Row menu");
		const draftBtn = document.createElement("button");
		draftBtn.textContent = "Delete draft";
		const deleteBtn = document.createElement("button");
		deleteBtn.textContent = "Delete";
		deleteBtn.setAttribute("data-agent-confirm", "Permanently deletes record");
		let deleted = false;
		deleteBtn.addEventListener("click", () => {
			deleted = true;
		});
		menu.append(draftBtn, deleteBtn);
		document.body.appendChild(menu);

		const owner = {};
		cleanups.push(
			registerAgentControl(owner, {
				component: "dropdown-menu",
				getElements: () => [menu],
				getState: () => ({ open: true }),
				actions: {
					press: (label: unknown) => clickChildByLabel(menu, label),
				},
			})
		);

		let seenConfirm: string | undefined;
		const agent = createAgent({
			root: menu,
			includeNative: false,
			allow: (step) => {
				seenConfirm = step.confirm;
				return false;
			},
		});

		const res = await agent.act({
			steps: [{ ref: "Row menu", action: "press", args: ["Delete"] }],
		});
		expect(res.ok).toBe(false);
		expect(seenConfirm).toBe("Permanently deletes record");
		expect(deleted).toBe(false);
	});

	it("inspects data-agent-confirm on Command role=option items during press", async () => {
		const cmd = document.createElement("div");
		cmd.setAttribute("aria-label", "Command palette");
		const item = document.createElement("div");
		item.setAttribute("role", "option");
		item.setAttribute("data-command-item", "");
		item.setAttribute("data-agent-confirm", "Drops staging database");
		item.textContent = "Reset staging";
		let clicked = false;
		item.addEventListener("click", () => {
			clicked = true;
		});
		cmd.appendChild(item);
		document.body.appendChild(cmd);

		const owner = {};
		cleanups.push(
			registerAgentControl(owner, {
				component: "command",
				getElements: () => [cmd],
				getState: () => ({ search: "", value: "" }),
				actions: {
					press: (label: unknown) =>
						clickChildByLabel(cmd, label, "[data-command-item], [role='option']"),
				},
			})
		);

		let seenConfirm: string | undefined;
		const agent = createAgent({
			root: cmd,
			includeNative: false,
			allow: (step) => {
				seenConfirm = step.confirm;
				return false;
			},
		});

		const res = await agent.act({
			steps: [{ ref: "Command palette", action: "press", args: ["Reset staging"] }],
		});
		expect(res.ok).toBe(false);
		expect(seenConfirm).toBe("Drops staging database");
		expect(clicked).toBe(false);
	});

	it("refuses empty closed-list options and empty setValue on closed lists", async () => {
		const el = document.createElement("div");
		el.setAttribute("aria-label", "Plan selector");
		document.body.appendChild(el);

		let value = "pro";
		let items: { value: string; label: string }[] = [];
		const owner = {};
		cleanups.push(
			registerAgentControl(owner, {
				component: "select",
				closed: true,
				getElements: () => [el],
				getState: () => ({ value, open: true }),
				getItems: () => items,
				actions: {
					setValue: (v: unknown) => {
						value = String(v);
					},
				},
			})
		);

		const agent = createAgent({ root: el, includeNative: false });

		const emptyListRes = await agent.act({
			steps: [{ ref: "Plan selector", action: "setValue", args: ["enterprise"] }],
		});
		expect(emptyListRes.ok).toBe(false);
		expect(value).toBe("pro");

		items = [{ value: "pro", label: "Pro" }];
		const emptyArgRes = await agent.act({
			steps: [{ ref: "Plan selector", action: "setValue", args: [""] }],
		});
		expect(emptyArgRes.ok).toBe(false);
		expect(value).toBe("pro");
	});

	it("aborts a hung allow() callback on timeout without wedging the turn queue and rejects truthy non-booleans", async () => {
		const container = document.createElement("div");
		container.innerHTML = `<button type="button">Ping</button>`;
		document.body.appendChild(container);
		let clicks = 0;
		container.querySelector("button")!.addEventListener("click", () => {
			clicks++;
		});

		let mode: "hang" | "truthy" | "allow" = "hang";
		const agent = createAgent({
			root: container,
			timeout: 40,
			allow: () => {
				if (mode === "hang") {
					// Deliberately ignores AbortSignal
					return new Promise<boolean>(() => {});
				}
				if (mode === "truthy") {
					return "no" as unknown as boolean;
				}
				return true;
			},
		});

		const timedOut = await agent.act({ steps: [{ ref: "Ping", action: "press" }] });
		expect(timedOut.ok).toBe(false);
		expect(timedOut.error).toMatch(/timed out/i);
		expect(clicks).toBe(0);

		mode = "truthy";
		const refusedTruthy = await agent.act({ steps: [{ ref: "Ping", action: "press" }] });
		expect(refusedTruthy.ok).toBe(false);
		expect(clicks).toBe(0);

		mode = "allow";
		const recovered = await agent.act({ steps: [{ ref: "Ping", action: "press" }] });
		expect(recovered.ok).toBe(true);
		expect(clicks).toBe(1);
	});

	it("supports data-agent-section, explicit data-agent-row values, and latches secret state across type toggles", async () => {
		const container = document.createElement("div");
		container.innerHTML = `
			<div data-agent-section="Billing">
				<div data-agent-row="Jane Doe">
					<span>Jane</span>
					<button type="button" aria-label="Member actions">...</button>
				</div>
				<label for="tok">API token</label>
				<input id="tok" type="password" value="secret-123" />
			</div>
		`;
		document.body.appendChild(container);

		const agent = createAgent({ root: container });
		const snap1 = agent.snapshot();
		const btn = snap1.find((c) => c.label === "Member actions");
		expect(btn?.section).toBe("Billing");
		expect(btn?.row).toBe("Jane Doe");

		const tokInput = container.querySelector<HTMLInputElement>("#tok")!;
		expect(snap1.find((c) => c.label === "API token")?.value).toBe("[redacted]");

		// Simulate a "show password" toggle flipping type="password" -> type="text"
		tokInput.type = "text";
		const snap2 = agent.snapshot();
		const tokAfter = snap2.find((c) => c.label === "API token");
		expect(tokAfter?.secret).toBe(true);
		expect(tokAfter?.value).toBe("[redacted]");
	});

	it("normalizes real UI SDK act() and query() result shapes in composeAgents()", async () => {
		const uiSdkBridge: ComposableAgent = {
			snapshot: () => [
				{
					ref: "u1",
					component: "input",
					label: "Workspace slug",
					value: "acme",
					actions: ["setValue"],
				},
			],
			// UI SDK query() returns an array directly
			query: async () => [
				{
					ref: "u1",
					component: "input",
					label: "Workspace slug",
					value: "acme",
					actions: ["setValue"],
				},
			],
			// UI SDK act() returns { ok, steps, error: { step, message } }
			act: async ({ steps }) => {
				const step = steps[0]!;
				if (step.args?.[0] === "bad") {
					return {
						ok: false,
						steps: [
							{ ref: "u1", action: step.action, ok: false, error: "Invalid slug" },
						],
						error: { step: 0, message: "Invalid slug" },
					};
				}
				return {
					ok: true,
					steps: [{ ref: "u1", action: step.action, ok: true, value: step.args?.[0] }],
				};
			},
		};

		const composed = composeAgents({ ui: uiSdkBridge });

		const q = await composed.query({ text: "slug" });
		expect(q.components).toHaveLength(1);
		expect(q.components?.[0]?.ref).toBe("ui:u1");

		const okRes = await composed.act({
			steps: [{ ref: "Workspace slug", action: "setValue", args: ["apollo"] }],
		});
		expect(okRes.ok).toBe(true);
		expect(okRes.results[0]?.ref).toBe("ui:u1");

		const errRes = await composed.act({
			steps: [{ ref: "Workspace slug", action: "setValue", args: ["bad"] }],
		});
		expect(errRes.ok).toBe(false);
		expect(errRes.error).toBe("Invalid slug");
	});

	it("deduplicates Bits UI registrations sharing the same primary DOM element", () => {
		const trigger = document.createElement("button");
		trigger.textContent = "Invite member";
		document.body.appendChild(trigger);

		const btnOwner = {};
		const dialogOwner = {};
		cleanups.push(
			registerAgentControl(btnOwner, {
				component: "button",
				getElements: () => [trigger],
				getState: () => ({}),
				actions: { press: () => trigger.click() },
			}),
			registerAgentControl(dialogOwner, {
				component: "dialog",
				getElements: () => [trigger],
				getState: () => ({ open: false }),
				actions: { open: () => {}, close: () => {} },
			})
		);

		const agent = createAgent({ root: trigger.parentElement!, includeNative: false });
		const snap = agent.snapshot();
		expect(snap).toHaveLength(1);
		expect(snap[0]?.component).toBe("dialog");
	});

	it("supports custom attributes, reveal: false, transformSnapshot, onAction, and flexible registerTools options", async () => {
		const container = document.createElement("div");
		container.innerHTML = `
			<div data-ui-section="Account">
				<div data-ui-row="Ada Lovelace">
					<button type="button" data-ui-confirm="Deletes account">Delete account</button>
				</div>
				<div data-ui-hidden>
					<button type="button">Internal debug</button>
				</div>
				<label for="custom-sec">API secret</label>
				<input id="custom-sec" data-ui-secret value="top-secret" />
				<button type="button">Save profile</button>
			</div>
		`;
		document.body.appendChild(container);

		const events: string[] = [];
		const agent = createAgent({
			root: container,
			reveal: false,
			attributes: {
				confirm: "data-ui-confirm",
				hidden: "data-ui-hidden",
				secret: "data-ui-secret",
				row: "data-ui-row",
				section: "data-ui-section",
			},
			transformSnapshot: (components) =>
				components.map((c) => ({ ...c, label: c.label ? c.label.trim() : c.label })),
			onAction: (ev) => {
				events.push(`${ev.phase}:${ev.action.action}:${ev.element?.tagName ?? "none"}`);
			},
			allow: (step) => !step.confirm,
		});

		const snap = agent.snapshot();
		expect(snap.some((c) => c.label === "Internal debug")).toBe(false);
		const del = snap.find((c) => c.label === "Delete account");
		expect(del?.section).toBe("Account");
		expect(del?.row).toBe("Ada Lovelace");
		expect(del?.confirm).toBe("Deletes account");
		expect(snap.find((c) => c.label === "API secret")?.value).toBe("[redacted]");

		const actRes = await agent.act({
			steps: [{ ref: "Save profile", action: "press" }],
		});
		expect(actRes.ok).toBe(true);
		expect(events).toEqual(["before:press:BUTTON", "after:press:BUTTON"]);

		// Custom modelContext + read-only tool subset without allow + custom tool name/description
		const registered: { name: string; description: string }[] = [];
		const unregister = registerTools(agent, {
			tools: ["snapshot"],
			names: { snapshot: "inspect_ui" },
			descriptions: { snapshot: "Custom snapshot description" },
			modelContext: {
				registerTool(tool) {
					registered.push({ name: tool.name, description: tool.description });
				},
			},
		});
		expect(registered).toEqual([
			{ name: "inspect_ui", description: "Custom snapshot description" },
		]);
		unregister();
	});

	it("blocks non-string press args, selector mismatch bypasses, TOCTOU child confirms, and single-choice array args", async () => {
		const container = document.createElement("div");
		container.innerHTML = `
			<div id="dlg">
				<div role="option">Delete</div>
				<button id="del-btn" type="button" data-agent-confirm="Deletes project">Delete project</button>
			</div>
			<select aria-label="Plan">
				<option value="free">Free</option>
				<option value="pro" data-agent-confirm="Charges card">Pro</option>
				<optgroup label="Legacy" disabled>
					<option value="legacy">Legacy</option>
				</optgroup>
			</select>
		`;
		document.body.appendChild(container);
		const dlg = container.querySelector<HTMLElement>("#dlg")!;
		const delBtn = container.querySelector<HTMLButtonElement>("#del-btn")!;
		let clicked = 0;
		delBtn.addEventListener("click", () => {
			clicked++;
		});

		const cleanup = registerAgentControl(
			{ id: "dlg-test" },
			{
				component: "dialog",
				getElements: () => [dlg],
				getState: () => ({ open: true }),
				pressTarget: {
					getContainer: () => dlg,
					exposeButtons: true,
				},
				actions: {
					close: () => {},
				},
			}
		);

		try {
			const agent = createAgent({
				root: container,
				allow: (step) => !step.confirm,
			});

			// 1. Non-string press arg is rejected up front
			const nonString = await agent.act({
				steps: [{ ref: "dialog", action: "press", args: [["Delete project"]] }],
			});
			expect(nonString.ok).toBe(false);
			expect(clicked).toBe(0);

			// 2. Selector parity: option "Delete" does not shadow confirmed button "Delete project"
			const selectorRes = await agent.act({
				steps: [{ ref: "dialog", action: "press", args: ["Delete"] }],
			});
			expect(selectorRes.ok).toBe(false);
			expect(clicked).toBe(0);

			// 3. TOCTOU: button gains data-agent-confirm during approval
			delBtn.removeAttribute("data-agent-confirm");
			const toctouAgent = createAgent({
				root: container,
				allow: async () => {
					delBtn.setAttribute("data-agent-confirm", "Now dangerous");
					return true;
				},
			});
			const toctouRes = await toctouAgent.act({
				steps: [{ ref: "dialog", action: "press", args: ["Delete project"] }],
			});
			expect(toctouRes.ok).toBe(false);
			expect(toctouRes.error).toMatch(/Confirmation requirements changed/i);
			expect(clicked).toBe(0);

			// 4. Native <select>: <option data-agent-confirm> is enforced & disabled <optgroup> rejected
			const optConfirmRes = await agent.act({
				steps: [{ ref: "Plan", action: "setValue", args: ["pro"] }],
			});
			expect(optConfirmRes.ok).toBe(false);

			const optGroupRes = await agent.act({
				steps: [{ ref: "Plan", action: "setValue", args: ["legacy"] }],
			});
			expect(optGroupRes.ok).toBe(false);

			// 5. Single-choice closed list rejects array arguments
			const arrayArgRes = await agent.act({
				steps: [{ ref: "Plan", action: "setValue", args: [["free"]] }],
			});
			expect(arrayArgRes.ok).toBe(false);
			expect(arrayArgRes.error).toMatch(/single option/i);

			// 6. Explicit root getter returning null does not fall back to document
			const nullRootAgent = createAgent({ root: () => null });
			expect(nullRootAgent.snapshot()).toEqual([]);

			// 7. Secret closed-list errors are redacted so disabled/available options don't leak
			const secretSelect = document.createElement("select");
			secretSelect.setAttribute("aria-label", "Secret role");
			secretSelect.setAttribute("data-agent-secret", "");
			secretSelect.innerHTML = `
				<option value="user">User</option>
				<option value="superadmin" disabled>Super Admin</option>
			`;
			container.appendChild(secretSelect);
			const secretErr = await agent.act({
				steps: [{ ref: "Secret role", action: "setValue", args: ["superadmin"] }],
			});
			expect(secretErr.ok).toBe(false);
			expect(secretErr.error).toContain("[redacted]");
			expect(secretErr.error).not.toContain("Super Admin");
		} finally {
			cleanup();
		}
	});

	it("reports already-set values with a note and fails no-op mutations", async () => {
		const container = document.createElement("div");
		container.innerHTML = `<div id="ctrl" role="group" aria-label="Volume"></div>`;
		document.body.appendChild(container);
		const el = container.querySelector<HTMLElement>("#ctrl")!;

		let val = 50;
		const cleanup = registerAgentControl(
			{ id: "vol-test" },
			{
				component: "slider",
				getElements: () => [el],
				getState: () => ({ value: val }),
				actions: {
					setValue: (next: unknown) => {
						const n = Number(next);
						// Simulate controlled callback rejecting values > 100
						if (n <= 100) val = n;
					},
					increment: () => {
						if (val < 100) val += 10;
					},
					bump: (by: unknown) => {
						if (by === 1) {
							val += 1;
							return true;
						}
						return false;
					},
				},
			}
		);

		try {
			const agent = createAgent({ root: container });

			// 1. Setting to the value already held succeeds and attaches a note
			const alreadyRes = await agent.act({
				steps: [{ ref: "Volume", action: "setValue", args: [50] }],
			});
			expect(alreadyRes.ok).toBe(true);
			expect(alreadyRes.results[0]?.note).toMatch(/already 50, so nothing changed/);

			// 2. Setting to a value rejected by controlled state fails with "didn't take"
			const rejectedRes = await agent.act({
				steps: [{ ref: "Volume", action: "setValue", args: [200] }],
			});
			expect(rejectedRes.ok).toBe(false);
			expect(rejectedRes.error).toMatch(/didn't take: it is still 50/);

			// 3. Movement action with nowhere to go fails with "changed nothing"
			val = 100;
			const stuckInc = await agent.act({
				steps: [{ ref: "Volume", action: "increment" }],
			});
			expect(stuckInc.ok).toBe(false);
			expect(stuckInc.error).toMatch(/changed nothing: it is still 100/);

			// 4. Custom action returning false with no state change fails
			const stuckCustom = await agent.act({
				steps: [{ ref: "Volume", action: "bump", args: [99] }],
			});
			expect(stuckCustom.ok).toBe(false);
			expect(stuckCustom.error).toMatch(/bump on Volume .* changed nothing/);
		} finally {
			cleanup();
		}
	});

	it("emits onToolCall lifecycle events for direct calls, WebMCP registerTools, composeAgents, and supports abort()", async () => {
		const container = document.createElement("div");
		container.innerHTML = `
			<label for="otc-name">Workspace</label>
			<input id="otc-name" value="Apollo" />
			<button type="button" data-agent-confirm="Confirm deploy">Deploy</button>
		`;
		document.body.appendChild(container);

		const agentLog: string[] = [];
		const webmcpLog: string[] = [];
		let pendingAbort: (() => void) | null = null;

		const agent = createAgent({
			root: container,
			onToolCall(ev) {
				agentLog.push(`${ev.source}:${ev.tool}:${ev.phase}`);
				if (ev.phase === "start" && ev.tool === "act") {
					pendingAbort = ev.abort;
				}
			},
		});

		// 1. Direct calls emit source: "agent"
		agent.snapshot();
		await agent.query({ text: "Workspace" });
		await agent.act({
			steps: [{ ref: "Workspace", action: "setValue", args: ["Atlas"] }],
		});
		expect(agentLog).toEqual([
			"agent:snapshot:start",
			"agent:snapshot:end",
			"agent:query:start",
			"agent:query:end",
			"agent:act:start",
			"agent:act:end",
		]);

		// 2. WebMCP registerTools emits source: "webmcp" on both listeners without double-firing "agent"
		agentLog.length = 0;
		const registered = new Map<
			string,
			(input: unknown, ctx?: { signal?: AbortSignal }) => unknown
		>();
		const unregister = registerTools(agent, {
			allow: (step, { signal }) => {
				if (!step.confirm) return true;
				return new Promise<boolean>((resolve) => {
					signal.addEventListener("abort", () => resolve(false), { once: true });
				});
			},
			onToolCall(ev) {
				webmcpLog.push(`${ev.source}:${ev.tool}:${ev.phase}`);
				if (ev.phase === "start" && ev.tool === "act") {
					pendingAbort = ev.abort;
				}
			},
			modelContext: {
				registerTool(tool) {
					registered.set(tool.name, tool.execute);
				},
			},
		});

		try {
			registered.get("snapshot")!({});
			await registered.get("query")!({ text: "Deploy" });
			expect(agentLog).toEqual([
				"webmcp:snapshot:start",
				"webmcp:snapshot:end",
				"webmcp:query:start",
				"webmcp:query:end",
			]);
			expect(webmcpLog).toEqual([
				"webmcp:snapshot:start",
				"webmcp:snapshot:end",
				"webmcp:query:start",
				"webmcp:query:end",
			]);

			// 3. Calling abort() from onToolCall cancels an in-flight WebMCP act() awaiting allow()
			agentLog.length = 0;
			webmcpLog.length = 0;
			pendingAbort = null;
			const actPromise = registered.get("act")!({
				steps: [{ ref: "Deploy", action: "press" }],
			}) as Promise<{ ok: boolean; error?: string }>;

			expect(pendingAbort).toBeTypeOf("function");
			pendingAbort!();
			const abortedRes = await actPromise;
			expect(abortedRes.ok).toBe(false);
			expect(agentLog).toEqual(["webmcp:act:start", "webmcp:act:end"]);
			expect(webmcpLog).toEqual(["webmcp:act:start", "webmcp:act:end"]);
		} finally {
			unregister();
		}

		// 4. composeAgents emits onToolCall and isolates throwing listeners
		const composedLog: string[] = [];
		const composed = composeAgents(
			{
				bits: createAgent({ root: container }),
			},
			{
				onToolCall(ev) {
					composedLog.push(`${ev.source}:${ev.tool}:${ev.phase}`);
					throw new Error("UI listener bug");
				},
			}
		);
		const snap = composed.snapshot();
		expect(snap.length).toBeGreaterThan(0);
		await composed.query({ text: "Workspace" });
		expect(composedLog).toEqual([
			"agent:snapshot:start",
			"agent:snapshot:end",
			"agent:query:start",
			"agent:query:end",
		]);
	});
});
