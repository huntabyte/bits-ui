import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { page, userEvent } from "vitest/browser";
import type { Textarea } from "bits-ui";
import { createAgent } from "bits-ui/experimental/agent";
import TextareaTest from "./textarea-test.svelte";

async function setup(
	props: Textarea.RootProps & {
		useChild?: boolean;
		onInputEvent?: (val: string) => void;
		onChangeEvent?: (val: string) => void;
	} = {}
) {
	const t = await render(TextareaTest, props);
	const textarea = page.getByTestId("textarea");
	const valueEl = page.getByTestId("value");
	return { textarea, valueEl, ...t };
}

describe("Textarea", () => {
	it("renders bits data attributes and tracks filled state", async () => {
		const t = await setup({ placeholder: "Write notes..." });
		await expect.element(t.textarea).toHaveAttribute("data-textarea-root");
		await expect.element(t.textarea).not.toHaveAttribute("data-filled");
		await expect.element(t.textarea).toHaveAttribute("placeholder", "Write notes...");

		await userEvent.fill(t.textarea, "Line one\nLine two");
		await expect.element(t.textarea).toHaveValue("Line one\nLine two");
		await expect.element(t.textarea).toHaveAttribute("data-filled");
		await expect.element(t.valueEl).toHaveTextContent("Line one Line two");
	});

	it("fires onValueChange and stays synced with bind:value", async () => {
		const calls: string[] = [];
		const t = await setup({
			onValueChange: (v) => calls.push(v),
		});

		await userEvent.fill(t.textarea, "Shipped");
		expect(calls.at(-1)).toBe("Shipped");

		await page.getByTestId("set-binding").click();
		await expect.element(t.textarea).toHaveValue("updated-binding");
		await expect.element(t.valueEl).toHaveTextContent("updated-binding");
	});

	it("reflects disabled, readonly, and required attributes", async () => {
		const t = await setup({ disabled: true, readonly: true, required: true, value: "Fixed" });
		await expect.element(t.textarea).toBeDisabled();
		await expect.element(t.textarea).toHaveAttribute("data-disabled");
		await expect.element(t.textarea).toHaveAttribute("readonly");
		await expect.element(t.textarea).toHaveAttribute("data-readonly");
		await expect.element(t.textarea).toHaveAttribute("required");
		await expect.element(t.textarea).toHaveAttribute("data-required");
		await expect.element(t.textarea).toHaveAttribute("data-filled");
	});

	it("supports custom child snippet rendering", async () => {
		const t = await setup({ useChild: true });
		await expect.element(t.textarea).toHaveAttribute("data-textarea-root");
		await expect.element(t.textarea).toHaveAttribute("data-custom-child");
		await userEvent.fill(t.textarea, "Custom notes");
		await expect.element(t.valueEl).toHaveTextContent("Custom notes");
	});

	it("integrates with bits-ui/experimental/agent and dispatches native input and change events", async () => {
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
			steps: [{ ref: "Release summary", action: "setValue", args: ["Added WebMCP"] }],
		});
		expect(res.ok).toBe(true);
		await expect.element(t.textarea).toHaveValue("Added WebMCP");
		await expect.element(t.valueEl).toHaveTextContent("Added WebMCP");
		expect(inputEvents).toEqual(["Added WebMCP"]);
		expect(changeEvents).toEqual(["Added WebMCP"]);
		expect(valueChanges).toEqual(["Added WebMCP"]);

		const cleared = await agent.act({
			steps: [{ ref: "Release summary", action: "clear" }],
		});
		expect(cleared.ok).toBe(true);
		await expect.element(t.textarea).toHaveValue("");
		expect(inputEvents).toEqual(["Added WebMCP", ""]);
		expect(changeEvents).toEqual(["Added WebMCP", ""]);
	});
});
