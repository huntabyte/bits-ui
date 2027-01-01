import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { page, userEvent } from "vitest/browser";
import type { Input } from "bits-ui";
import { createAgent } from "bits-ui/experimental/agent";
import InputTest from "./input-test.svelte";

async function setup(
	props: Input.RootProps & {
		useChild?: boolean;
		onInputEvent?: (val: string) => void;
		onChangeEvent?: (val: string) => void;
	} = {}
) {
	const t = await render(InputTest, props);
	const input = page.getByTestId("input");
	const valueEl = page.getByTestId("value");
	return { input, valueEl, ...t };
}

describe("Input", () => {
	it("renders bits data attributes and tracks filled state", async () => {
		const t = await setup({ placeholder: "Enter name" });
		await expect.element(t.input).toHaveAttribute("data-input-root");
		await expect.element(t.input).not.toHaveAttribute("data-filled");
		await expect.element(t.input).toHaveAttribute("placeholder", "Enter name");

		await userEvent.fill(t.input, "Ada");
		await expect.element(t.input).toHaveValue("Ada");
		await expect.element(t.input).toHaveAttribute("data-filled");
		await expect.element(t.valueEl).toHaveTextContent("Ada");
	});

	it("fires onValueChange and stays synced with bind:value", async () => {
		const calls: string[] = [];
		const t = await setup({
			onValueChange: (v) => calls.push(v),
		});

		await userEvent.fill(t.input, "Grace");
		expect(calls.at(-1)).toBe("Grace");
		await expect.element(t.valueEl).toHaveTextContent("Grace");

		await page.getByTestId("set-binding").click();
		await expect.element(t.input).toHaveValue("from-binding");
		await expect.element(t.valueEl).toHaveTextContent("from-binding");
	});

	it("reflects disabled, readonly, and required attributes", async () => {
		const t = await setup({ disabled: true, readonly: true, required: true, value: "Locked" });
		await expect.element(t.input).toBeDisabled();
		await expect.element(t.input).toHaveAttribute("data-disabled");
		await expect.element(t.input).toHaveAttribute("readonly");
		await expect.element(t.input).toHaveAttribute("data-readonly");
		await expect.element(t.input).toHaveAttribute("required");
		await expect.element(t.input).toHaveAttribute("data-required");
		await expect.element(t.input).toHaveAttribute("data-filled");
	});

	it("supports custom child snippet rendering", async () => {
		const t = await setup({ useChild: true });
		await expect.element(t.input).toHaveAttribute("data-input-root");
		await expect.element(t.input).toHaveAttribute("data-custom-child");
		await userEvent.fill(t.input, "Custom");
		await expect.element(t.valueEl).toHaveTextContent("Custom");
	});

	it("integrates with bits-ui/experimental/agent: setValue/clear dispatch native events and password auto-redacts", async () => {
		const inputEvents: string[] = [];
		const changeEvents: string[] = [];
		const valueChanges: string[] = [];

		const t = await setup({
			onInputEvent: (v) => inputEvents.push(v),
			onChangeEvent: (v) => changeEvents.push(v),
			onValueChange: (v) => valueChanges.push(v),
		});

		const agent = createAgent();
		const res = await agent.act({
			steps: [{ ref: "Username", action: "setValue", args: ["hunter"] }],
		});
		expect(res.ok).toBe(true);
		await expect.element(t.input).toHaveValue("hunter");
		await expect.element(t.valueEl).toHaveTextContent("hunter");
		expect(inputEvents).toEqual(["hunter"]);
		expect(changeEvents).toEqual(["hunter"]);
		expect(valueChanges).toEqual(["hunter"]);

		const cleared = await agent.act({
			steps: [{ ref: "Username", action: "clear" }],
		});
		expect(cleared.ok).toBe(true);
		await expect.element(t.input).toHaveValue("");
		expect(inputEvents).toEqual(["hunter", ""]);
		expect(changeEvents).toEqual(["hunter", ""]);
	});

	it("automatically marks password inputs as secret in agent snapshots", async () => {
		await setup({ type: "password", value: "s3cr3t!" });
		const agent = createAgent();
		const snap = agent.snapshot();
		const entry = snap.find((c) => c.label === "Username");
		expect(entry?.component).toBe("input");
		expect(entry?.secret).toBe(true);
		expect(entry?.value).toBe("[redacted]");
	});
});
