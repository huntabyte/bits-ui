import { page } from "vitest/browser";
import { afterEach, describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import {
	createAgent,
	registerTools,
	type AgentActResult,
	type WebMCPModelContext,
	type WebMCPToolRegistration,
} from "bits-ui/experimental/agent";
import AgentTest from "./agent-test.svelte";
import AgentRegressionsTest from "./agent-regressions-test.svelte";

describe("bits-ui/experimental/agent browser integration", () => {
	let unregister: (() => void) | undefined;

	afterEach(() => {
		unregister?.();
		unregister = undefined;
		delete (document as Document & { modelContext?: WebMCPModelContext }).modelContext;
	});

	it("snapshots and drives Bits UI primitives + native inputs in one act() batch", async () => {
		await render(AgentTest);

		const agent = createAgent();
		const snap = agent.snapshot();

		expect(snap.some((c) => c.component === "input" && c.label === "Project name")).toBe(true);
		expect(snap.some((c) => c.component === "textarea" && c.label === "Release notes")).toBe(
			true
		);
		expect(snap.some((c) => c.component === "input" && c.label === "Webhook URL")).toBe(true);
		expect(snap.some((c) => c.component === "select" && c.label === "Deployment region")).toBe(
			true
		);

		const result = await agent.act({
			steps: [
				{ ref: "Project name", action: "setValue", args: ["Atlas"] },
				{ ref: "Release notes", action: "setValue", args: ["Shipped v2"] },
				{ ref: "Webhook URL", action: "setValue", args: ["https://atlas.dev/hook"] },
				{ ref: "Deployment region", action: "setValue", args: ["EU Central"] },
				{ ref: "Environment tier", action: "setValue", args: ["Enterprise"] },
				{ ref: "Auto deploy", action: "setChecked", args: [true] },
				{ ref: "Enable analytics", action: "setChecked", args: [true] },
				{ ref: "Concurrency limit", action: "setValue", args: [12] },
				{ ref: "Save changes", action: "press" },
			],
		});

		expect(result.ok).toBe(true);
		await expect.element(page.getByTestId("state-project")).toHaveTextContent("Atlas");
		await expect.element(page.getByTestId("state-notes")).toHaveTextContent("Shipped v2");
		await expect
			.element(page.getByTestId("state-native"))
			.toHaveTextContent("https://atlas.dev/hook");
		await expect.element(page.getByTestId("state-region")).toHaveTextContent("eu-central");
		await expect.element(page.getByTestId("state-tier")).toHaveTextContent("enterprise");
		await expect.element(page.getByTestId("state-autodeploy")).toHaveTextContent("true");
		await expect.element(page.getByTestId("state-analytics")).toHaveTextContent("true");
		await expect.element(page.getByTestId("state-concurrency")).toHaveTextContent("12");
		await expect.element(page.getByTestId("state-saved")).toHaveTextContent("1");
	});

	it("reveals targets behind closed tabs, collapsibles, and accordions", async () => {
		await render(AgentTest);
		const agent = createAgent();

		// Target lives in closed Billing tab + nested closed Collapsible
		const billingRes = await agent.act({
			steps: [
				{ ref: "Billing > Auto renew", action: "setChecked", args: [false] },
				{ ref: "Tax details", action: "open" },
				{ ref: "Tax ID", action: "setValue", args: ["EU-123"] },
			],
		});

		expect(billingRes.ok).toBe(true);
		await expect.element(page.getByTestId("state-autorenew")).toHaveTextContent("false");
		await expect.element(page.getByTestId("state-taxid")).toHaveTextContent("EU-123");

		// Secret Tax ID value must be redacted in snapshot and step result
		const snap = agent.snapshot();
		const taxComp = snap.find((c) => c.label === "Tax ID");
		expect(taxComp?.value).toBe("[redacted]");
		expect(taxComp?.secret).toBe(true);

		// Switch to Security tab and verify PinInput auto-redaction, hidden subtree, and Accordion reveal
		const secRes = await agent.act({
			steps: [
				{ ref: "Security > Verification PIN", action: "setValue", args: ["9876"] },
				{ ref: "Enforce SSO", action: "setChecked", args: [true] },
			],
		});
		expect(secRes.ok).toBe(true);
		await expect.element(page.getByTestId("state-pin")).toHaveTextContent("9876");
		await expect.element(page.getByTestId("state-sso")).toHaveTextContent("true");

		const secSnap = agent.snapshot();
		expect(secSnap.find((c) => c.label === "Verification PIN")?.value).toBe("[redacted]");
		expect(secSnap.find((c) => c.label === "Recovery codes")).toBeUndefined();
	});

	it("handles row context dropdown menus, dialog workflows, and WebMCP confirm gates", async () => {
		await render(AgentTest);

		// Install mock WebMCP modelContext
		const tools = new Map<string, WebMCPToolRegistration>();
		(document as Document & { modelContext?: WebMCPModelContext }).modelContext = {
			registerTool(tool, opts) {
				tools.set(tool.name, tool);
				opts?.signal?.addEventListener("abort", () => tools.delete(tool.name));
				return Promise.resolve();
			},
		};

		let allowConfirm = false;
		const agent = createAgent();
		unregister = registerTools(agent, {
			allow: (step) => (step.confirm ? allowConfirm : true),
		});

		// Row context dropdown menu + dialog flow executed via WebMCP tool
		const actTool = tools.get("act")!;
		const res = (await actTool.execute({
			steps: [
				{ ref: "Jane Doe", action: "press", args: ["Promote to Admin"] },
				{ ref: "Invite member", action: "open" },
				{ ref: "Member email", action: "setValue", args: ["ada@apollo.dev"] },
				{ ref: "dialog", action: "press", args: ["Send invite"] },
			],
		})) as AgentActResult;

		expect(res.ok).toBe(true);
		await expect.element(page.getByTestId("state-jane-role")).toHaveTextContent("Admin");
		await expect.element(page.getByTestId("state-invited")).toHaveTextContent("ada@apollo.dev");

		// Confirm-gated button across tabs: denied first, then approved
		const denied = (await actTool.execute({
			steps: [{ ref: "Buy credits", action: "press" }],
		})) as AgentActResult;
		expect(denied.ok).toBe(false);
		expect(denied.error).toContain("Charges $20 for credits");
		await expect.element(page.getByTestId("state-credits")).toHaveTextContent("0");

		allowConfirm = true;
		const approved = (await actTool.execute({
			steps: [{ ref: "Buy credits", action: "press" }],
		})) as AgentActResult;
		expect(approved.ok).toBe(true);
		await expect.element(page.getByTestId("state-credits")).toHaveTextContent("1000");
	});

	it("enforces data-agent-confirm inside closed DropdownMenu and closed AlertDialog", async () => {
		await render(AgentTest);

		const tools = new Map<string, WebMCPToolRegistration>();
		(document as Document & { modelContext?: WebMCPModelContext }).modelContext = {
			registerTool(tool, opts) {
				tools.set(tool.name, tool);
				opts?.signal?.addEventListener("abort", () => tools.delete(tool.name));
				return Promise.resolve();
			},
		};

		const seenConfirms: string[] = [];
		let allowConfirm = false;
		// Wrap agent in a Proxy to match Svelte 5 `$state` proxy semantics
		const agent = new Proxy(createAgent(), {});
		unregister = registerTools(agent, {
			allow: (step) => {
				if (step.confirm) {
					seenConfirms.push(step.confirm);
					return allowConfirm;
				}
				return true;
			},
		});

		const actTool = tools.get("act")!;

		// 1. Closed DropdownMenu item with data-agent-confirm must be gated and closed on refusal
		const deniedMenu = (await actTool.execute({
			steps: [{ ref: "Jane Doe", action: "press", args: ["Remove Member"] }],
		})) as AgentActResult;
		expect(deniedMenu.ok).toBe(false);
		expect(seenConfirms).toContain("Remove Jane Doe from workspace");
		await expect.element(page.getByTestId("state-jane-removed")).toHaveTextContent("false");

		// 2. Closed AlertDialog action with data-agent-confirm must be gated and closed on refusal
		const deniedAlert = (await actTool.execute({
			steps: [{ ref: "Delete project", action: "press", args: ["Confirm delete"] }],
		})) as AgentActResult;
		expect(deniedAlert.ok).toBe(false);
		expect(seenConfirms).toContain("Permanently delete project Apollo");
		await expect.element(page.getByTestId("state-deleted")).toHaveTextContent("false");

		// 3. Approving allows both closed overlay actions to execute
		allowConfirm = true;
		const approvedBoth = (await actTool.execute({
			steps: [
				{ ref: "Jane Doe", action: "press", args: ["Remove Member"] },
				{ ref: "Delete project", action: "press", args: ["Confirm delete"] },
			],
		})) as AgentActResult;
		expect(approvedBoth.ok).toBe(true);
		await expect.element(page.getByTestId("state-jane-removed")).toHaveTextContent("true");
		await expect.element(page.getByTestId("state-deleted")).toHaveTextContent("true");
	});

	it("supports multi-level nested reveals in act() and query({ closed: true }) and disables background behind open modal", async () => {
		await render(AgentTest);
		const agent = createAgent();

		// 1. query({ closed: true }) discovers 2-level nested Tax ID & Enforce SSO and restores tab
		const q = await agent.query({ closed: true });
		expect(q.components?.some((c) => c.label === "Tax ID")).toBe(true);
		expect(q.components?.some((c) => c.label === "Enforce SSO")).toBe(true);
		expect(agent.snapshot().find((c) => c.component === "tabs")?.value).toBe("general");

		// 2. act() directly targets 2-level nested "Billing > Tax details > Tax ID" from General tab
		const nested = await agent.act({
			steps: [
				{ ref: "Billing > Tax details > Tax ID", action: "setValue", args: ["DE-777"] },
			],
		});
		expect(nested.ok).toBe(true);
		await expect.element(page.getByTestId("state-taxid")).toHaveTextContent("DE-777");

		// 3. Open modal Dialog -> background controls become disabled while modal controls stay enabled
		await agent.act({
			steps: [
				{ ref: "Settings tabs", action: "setValue", args: ["General"] },
				{ ref: "Invite member", action: "open" },
			],
		});
		const modalSnap = agent.snapshot();
		const bgProject = modalSnap.find((c) => c.label === "Project name");
		const modalEmail = modalSnap.find((c) => c.label === "Member email");
		expect(bgProject?.disabled).toBe(true);
		expect(bgProject?.actions).toEqual([]);
		expect(modalEmail?.disabled).toBeUndefined();
		expect(modalEmail?.actions).toContain("setValue");

		// Attempting to mutate background control while modal is open must fail
		const blockedBg = await agent.act({
			steps: [{ ref: "Project name", action: "setValue", args: ["Should Fail"] }],
		});
		expect(blockedBg.ok).toBe(false);
		await expect.element(page.getByTestId("state-project")).toHaveTextContent("Apollo");
	});

	it("enforces per-option data-agent-confirm on Select, RadioGroup, and Tabs", async () => {
		await render(AgentRegressionsTest);
		const seenConfirms: string[] = [];
		let allowConfirm = false;
		const agent = createAgent({
			allow: (step) => {
				if (step.confirm) {
					seenConfirms.push(step.confirm);
					return allowConfirm;
				}
				return true;
			},
		});

		// 1. items-prop Select item confirm
		const deniedPlan = await agent.act({
			steps: [{ ref: "Billing plan", action: "setValue", args: ["Enterprise"] }],
		});
		expect(deniedPlan.ok).toBe(false);
		expect(seenConfirms).toContain("Upgrades plan to $500/mo");
		await expect.element(page.getByTestId("state-plan")).toHaveTextContent("starter");

		// 2. DOM-only Select item confirm
		const deniedCountry = await agent.act({
			steps: [{ ref: "Country", action: "setValue", args: ["Japan"] }],
		});
		expect(deniedCountry.ok).toBe(false);
		expect(seenConfirms).toContain("Requires AP-East legal addendum");
		await expect.element(page.getByTestId("state-country")).toHaveTextContent("");

		// 3. RadioGroup item confirm (also verifies special-char id + data-agent-hidden label)
		const deniedRadio = await agent.act({
			steps: [{ ref: "Support level", action: "setValue", args: ["Dedicated"] }],
		});
		expect(deniedRadio.ok).toBe(false);
		expect(seenConfirms).toContain("Adds dedicated SLA fee");
		await expect.element(page.getByTestId("state-radio")).toHaveTextContent("tier-free");

		// Verify data-agent-hidden badge was stripped from radio item labels
		const radioQuery = await agent.query({ within: "Support level" });
		expect(radioQuery.within?.items.map((i) => i.label)).toEqual(["Community", "Dedicated"]);

		// 4. Tabs trigger confirm
		const deniedTab = await agent.act({
			steps: [{ ref: "Workspace sections", action: "setValue", args: ["Danger Zone"] }],
		});
		expect(deniedTab.ok).toBe(false);
		expect(seenConfirms).toContain("Opens danger zone");
		await expect.element(page.getByTestId("state-tab")).toHaveTextContent("overview");

		// Approving lets all four succeed
		allowConfirm = true;
		const approved = await agent.act({
			steps: [
				{ ref: "Billing plan", action: "setValue", args: ["Enterprise"] },
				{ ref: "Country", action: "setValue", args: ["Japan"] },
				{ ref: "Support level", action: "setValue", args: ["Dedicated"] },
				{ ref: "Workspace sections", action: "setValue", args: ["Danger Zone"] },
			],
		});
		expect(approved.ok).toBe(true);
		await expect.element(page.getByTestId("state-plan")).toHaveTextContent("enterprise");
		await expect.element(page.getByTestId("state-country")).toHaveTextContent("jp");
		await expect.element(page.getByTestId("state-radio")).toHaveTextContent("tier-dedicated");
		await expect.element(page.getByTestId("state-tab")).toHaveTextContent("danger");
	});

	it("resolves Combobox labels, syncs Combobox/Command inputs, and preserves DOM-only Select labels", async () => {
		await render(AgentRegressionsTest);
		const agent = createAgent({ allow: () => true });

		// DOM-only Select reports helpful note when queried while closed
		const closedQuery = await agent.query({ within: "Country" });
		expect(closedQuery.within?.items).toEqual([]);
		expect(closedQuery.within?.note).toContain("open");

		// DOM-only Select preserves <Select.Value> display label after setValue closes it
		const selectRes = await agent.act({
			steps: [{ ref: "Country", action: "setValue", args: ["Canada"] }],
		});
		expect(selectRes.ok).toBe(true);
		await expect.element(page.getByTestId("state-country")).toHaveTextContent("ca");
		await expect.element(page.getByTestId("country-value")).toHaveTextContent("Canada");

		// Combobox label -> value + DOM input & oninput handler sync
		const comboRes = await agent.act({
			steps: [{ ref: "Primary region", action: "setValue", args: ["EU Central"] }],
		});
		expect(comboRes.ok).toBe(true);
		await expect.element(page.getByTestId("state-combo-val")).toHaveTextContent("eu-central");
		await expect.element(page.getByTestId("combo-input")).toHaveValue("EU Central");
		await expect.element(page.getByTestId("state-combo-input")).toHaveTextContent("EU Central");

		// Combobox setQuery syncs DOM input & oninput handler
		const queryRes = await agent.act({
			steps: [{ ref: "Primary region", action: "setQuery", args: ["Asia"] }],
		});
		expect(queryRes.ok).toBe(true);
		await expect.element(page.getByTestId("combo-input")).toHaveValue("Asia");
		await expect.element(page.getByTestId("state-combo-input")).toHaveTextContent("Asia");

		// Command setSearch and clear sync bind:value on Command.Input
		const cmdRes = await agent.act({
			steps: [{ ref: "Quick actions", action: "setSearch", args: ["deploy"] }],
		});
		expect(cmdRes.ok).toBe(true);
		await expect.element(page.getByTestId("state-cmd-search")).toHaveTextContent("deploy");
		await expect.element(page.getByTestId("cmd-input")).toHaveValue("deploy");

		const cmdClear = await agent.act({
			steps: [{ ref: "Quick actions", action: "clear" }],
		});
		expect(cmdClear.ok).toBe(true);
		await expect.element(page.getByTestId("state-cmd-search")).toHaveTextContent("");
		await expect.element(page.getByTestId("cmd-input")).toHaveValue("");
	});

	it("validates multi-thumb Slider length and snaps RatingGroup values", async () => {
		await render(AgentRegressionsTest);
		const agent = createAgent();

		// Wrong array length fails and leaves state untouched
		const badRange = await agent.act({
			steps: [{ ref: "Price range", action: "setValue", args: [[10]] }],
		});
		expect(badRange.ok).toBe(false);
		expect(badRange.error).toContain("Expected 2 values");
		await expect.element(page.getByTestId("state-range")).toHaveTextContent("20,80");

		// Valid length updates both thumbs
		const okRange = await agent.act({
			steps: [{ ref: "Price range", action: "setValue", args: [[15, 75]] }],
		});
		expect(okRange.ok).toBe(true);
		await expect.element(page.getByTestId("state-range")).toHaveTextContent("15,75");

		// RatingGroup snaps to whole integers when allowHalf={false}, and 0.5 when allowHalf={true}
		const rateRes = await agent.act({
			steps: [
				{ ref: "Whole rating", action: "setValue", args: [3.7] },
				{ ref: "Half rating", action: "setValue", args: [3.7] },
			],
		});
		expect(rateRes.ok).toBe(true);
		await expect.element(page.getByTestId("state-rating-whole")).toHaveTextContent("4");
		await expect.element(page.getByTestId("state-rating-half")).toHaveTextContent("3.5");
	});

	it("discovers portaled Dialog content inside scoped root and closes Dialog by trigger label", async () => {
		await render(AgentRegressionsTest);
		const scopedRoot = page.getByTestId("scoped-root").element() as HTMLElement;
		const agent = createAgent({ root: scopedRoot });

		// Outside field is excluded from scoped agent
		expect(agent.snapshot().some((c) => c.label === "Outside field")).toBe(false);

		// Open portaled Dialog, drive its portaled Input, and close using the original trigger label
		const res = await agent.act({
			steps: [
				{ ref: "Open modal", action: "open" },
				{ ref: "Contact email", action: "setValue", args: ["scoped@bits.dev"] },
				{ ref: "Open modal", action: "close" },
			],
		});
		expect(res.ok).toBe(true);
		await expect
			.element(page.getByTestId("state-scoped-email"))
			.toHaveTextContent("scoped@bits.dev");
		await expect.element(page.getByTestId("state-scoped-open")).toHaveTextContent("false");
	});
});
