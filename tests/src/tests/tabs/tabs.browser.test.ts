import { expect, it, describe } from "vitest";
import { render } from "vitest-browser-svelte";
import { getTestKbd } from "../utils.js";
import TabsTest from "./tabs-test.svelte";
import TabsNestedTest from "./tabs-nested-test.svelte";
import type { Item, TabsTestProps } from "./tabs-test.svelte";
import { page, userEvent } from "vitest/browser";

const kbd = getTestKbd();

const items: Item[] = [
	{
		value: "1",
		disabled: false,
	},
	{
		value: "2",
		disabled: false,
	},
	{
		value: "3",
		disabled: false,
	},
];

async function setup(props: Partial<TabsTestProps> = {}) {
	const withDefaults = { ...{ items }, ...props };
	await render(TabsTest, withDefaults);
}

describe("Tabs", () => {
	it.each(["text", "text-button"] as const)(
		"should tab to the panel when its first content is not focusable (%s)",
		async (contentLayout) => {
			await setup({ contentLayout });
			await page.getByTestId("trigger-1").click();
			await userEvent.tab();
			await expect.element(page.getByTestId("content-1")).toHaveFocus();
		}
	);

	it("should allow skipping the panel when its first content is focusable", async () => {
		await setup({ contentLayout: "button", contentTabindex: -1 });
		await page.getByTestId("trigger-1").click();
		await expect.element(page.getByTestId("content-1")).toHaveAttribute("tabindex", "-1");
		await userEvent.tab();
		await expect.element(page.getByTestId("content-button-1")).toHaveFocus();
		await userEvent.tab({ shift: true });
		await expect.element(page.getByTestId("trigger-1")).toHaveFocus();
	});

	it("should have bits data attrs", async () => {
		await render(TabsTest, {
			items: [items[0] as Item],
		});

		const root = page.getByTestId("root");
		const list = page.getByTestId("list");
		const trigger = page.getByTestId("trigger-1");
		const content = page.getByTestId("content-1");

		await expect.element(root).toHaveAttribute("data-tabs-root");
		await expect.element(list).toHaveAttribute("data-tabs-list");
		await expect.element(trigger).toHaveAttribute("data-tabs-trigger");
		await expect.element(content).toHaveAttribute("data-tabs-content");
	});

	it("should switch tabs on click", async () => {
		await setup();

		const trigger1 = page.getByTestId("trigger-1");
		const trigger2 = page.getByTestId("trigger-2");
		const trigger3 = page.getByTestId("trigger-3");

		const content1 = page.getByTestId("content-1");
		const content2 = page.getByTestId("content-2");
		const content3 = page.getByTestId("content-3");

		await expect.element(content1).toBeVisible();
		await expect.element(content2).not.toBeVisible();
		await expect.element(content3).not.toBeVisible();

		await trigger2.click();
		await expect.element(content1).not.toBeVisible();
		await expect.element(content2).toBeVisible();
		await expect.element(content3).not.toBeVisible();

		await trigger3.click();
		await expect.element(content1).not.toBeVisible();
		await expect.element(content2).not.toBeVisible();
		await expect.element(content3).toBeVisible();

		await trigger1.click();
		await expect.element(content1).toBeVisible();
		await expect.element(content2).not.toBeVisible();
		await expect.element(content3).not.toBeVisible();
	});

	it("should navigate the tabs with the keyboard", async () => {
		await setup();

		const trigger1 = page.getByTestId("trigger-1");
		const trigger2 = page.getByTestId("trigger-2");
		const trigger3 = page.getByTestId("trigger-3");
		const content1 = page.getByTestId("content-1");
		const content2 = page.getByTestId("content-2");
		const content3 = page.getByTestId("content-3");

		(trigger1.element() as HTMLElement).focus();
		await expect.element(content1).toBeVisible();
		await userEvent.keyboard(kbd.ARROW_RIGHT);
		await expect.element(trigger2).toHaveFocus();
		await expect.element(content1).not.toBeVisible();
		await expect.element(content2).toBeVisible();
		await userEvent.keyboard(kbd.ARROW_RIGHT);
		await expect.element(trigger3).toHaveFocus();
		await expect.element(content2).not.toBeVisible();
		await expect.element(content3).toBeVisible();
		await userEvent.keyboard(kbd.ARROW_RIGHT);
		await expect.element(trigger1).toHaveFocus();
		await expect.element(content3).not.toBeVisible();
		await expect.element(content1).toBeVisible();
		await userEvent.keyboard(kbd.ARROW_LEFT);
		await expect.element(trigger3).toHaveFocus();
		await expect.element(content1).not.toBeVisible();
		await expect.element(content3).toBeVisible();
		await userEvent.keyboard(kbd.ARROW_LEFT);
		await expect.element(trigger2).toHaveFocus();
		await expect.element(content3).not.toBeVisible();
		expect(content2).toBeVisible();
		await userEvent.keyboard(kbd.ARROW_LEFT);
		await expect.element(trigger1).toHaveFocus();
		await expect.element(content2).not.toBeVisible();
		await expect.element(content1).toBeVisible();
		await userEvent.keyboard(kbd.ARROW_LEFT);
		await expect.element(trigger3).toHaveFocus();
		await expect.element(content1).not.toBeVisible();
		await expect.element(content3).toBeVisible();
	});

	it("should respect the loop prop", async () => {
		await setup({ loop: false });

		const trigger1 = page.getByTestId("trigger-1");
		const trigger3 = page.getByTestId("trigger-3");

		(trigger1.element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ARROW_LEFT);
		await expect.element(trigger3).not.toHaveFocus();
		await expect.element(trigger1).toHaveFocus();

		(trigger3.element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ARROW_RIGHT);
		await expect.element(trigger1).not.toHaveFocus();
		await expect.element(trigger3).toHaveFocus();
	});

	it("should respect the `activationMode: 'manual'` prop", async () => {
		await setup({
			activationMode: "manual",
		});

		const trigger1 = page.getByTestId("trigger-1");
		const trigger2 = page.getByTestId("trigger-2");
		const trigger3 = page.getByTestId("trigger-3");
		const content1 = page.getByTestId("content-1");
		const content2 = page.getByTestId("content-2");
		const content3 = page.getByTestId("content-3");

		(trigger1.element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ENTER);
		await expect.element(content1).toBeVisible();
		await userEvent.keyboard(kbd.ARROW_RIGHT);
		await expect.element(trigger2).toHaveFocus();
		await expect.element(content2).not.toBeVisible();
		await expect.element(content1).toBeVisible();
		await userEvent.keyboard(kbd.ARROW_RIGHT);
		await expect.element(trigger3).toHaveFocus();
		await expect.element(content3).not.toBeVisible();
		await expect.element(content1).toBeVisible();
	});

	it("should navigate using up & down when orientation is vertical", async () => {
		await setup({
			orientation: "vertical",
		});

		const trigger1 = page.getByTestId("trigger-1");
		const trigger2 = page.getByTestId("trigger-2");
		const trigger3 = page.getByTestId("trigger-3");
		const content1 = page.getByTestId("content-1");
		const content2 = page.getByTestId("content-2");
		const content3 = page.getByTestId("content-3");

		(trigger1.element() as HTMLElement).focus();
		await expect.element(content1).toBeVisible();
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expect.element(trigger2).toHaveFocus();
		await expect.element(content1).not.toBeVisible();
		await expect.element(content2).toBeVisible();
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expect.element(trigger3).toHaveFocus();
		await expect.element(content2).not.toBeVisible();
		await expect.element(content3).toBeVisible();
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expect.element(trigger1).toHaveFocus();
		await expect.element(content3).not.toBeVisible();
		await expect.element(content1).toBeVisible();
		await userEvent.keyboard(kbd.ARROW_UP);
		await expect.element(trigger3).toHaveFocus();
		await expect.element(content1).not.toBeVisible();
		await expect.element(content3).toBeVisible();
		await userEvent.keyboard(kbd.ARROW_UP);
		await expect.element(trigger2).toHaveFocus();
		await expect.element(content3).not.toBeVisible();
		await expect.element(content2).toBeVisible();
		await userEvent.keyboard(kbd.ARROW_UP);
		await expect.element(trigger1).toHaveFocus();
		await expect.element(content2).not.toBeVisible();
		await expect.element(content1).toBeVisible();
		await userEvent.keyboard(kbd.ARROW_UP);
		await expect.element(trigger3).toHaveFocus();
		await expect.element(content1).not.toBeVisible();
		await expect.element(content3).toBeVisible();
	});

	it("should apply appropriate `aria-controls` and `aria-labelledby` attributes to the `Tabs.Trigger` and `Tabs.Content` components", async () => {
		await setup();
		const triggers = [
			page.getByTestId("trigger-1"),
			page.getByTestId("trigger-2"),
			page.getByTestId("trigger-3"),
		];

		const contents = [
			page.getByTestId("content-1"),
			page.getByTestId("content-2"),
			page.getByTestId("content-3"),
		];

		for (let i = 0; i < triggers.length; i++) {
			const trigger = triggers[i];
			const content = contents[i];

			await expect.element(content).toHaveAttribute("role", "tabpanel");
			await expect.element(trigger).toHaveAttribute("role", "tab");
			await expect.element(trigger).toHaveAttribute("aria-controls", content.element().id);
			await expect.element(content).toHaveAttribute("aria-labelledby", trigger.element().id);
		}
	});

	it("should apply tabindex 0 to the active tab trigger on mount", async () => {
		await setup({
			value: "2",
		});
		const [trigger1, trigger2, trigger3] = [
			page.getByTestId("trigger-1"),
			page.getByTestId("trigger-2"),
			page.getByTestId("trigger-3"),
		];

		await expect.element(trigger1).toHaveAttribute("tabindex", "-1");
		await expect.element(trigger2).toHaveAttribute("tabindex", "0");
		await expect.element(trigger3).toHaveAttribute("tabindex", "-1");
	});

	it("should keep the tab list reachable when the selected trigger is disabled", async () => {
		const enabled = items as [Item, Item, Item];
		const { rerender } = await render(TabsTest, { value: "2", items: enabled });
		const [trigger1, trigger2, trigger3] = [
			page.getByTestId("trigger-1"),
			page.getByTestId("trigger-2"),
			page.getByTestId("trigger-3"),
		];
		const disable = (...values: string[]) =>
			rerender({
				items: enabled.map((item) => ({ ...item, disabled: values.includes(item.value) })),
			});

		await disable("2");
		await expect.element(trigger1).toHaveAttribute("tabindex", "0");
		await expect.element(trigger2).toHaveAttribute("tabindex", "-1");
		await expect.element(trigger3).toHaveAttribute("tabindex", "-1");

		await disable("1", "2");
		await expect.element(trigger1).toHaveAttribute("tabindex", "-1");
		await expect.element(trigger3).toHaveAttribute("tabindex", "0");

		await disable();
		await expect.element(trigger2).toHaveAttribute("tabindex", "0");
		await expect.element(trigger3).toHaveAttribute("tabindex", "-1");

		await disable("2");
		await userEvent.tab();
		await expect.element(trigger1).toHaveFocus();
		await expect.element(trigger1).toHaveAttribute("aria-selected", "true");
	});

	it("should ignore the triggers of a nested `Tabs.Root` when navigating with the keyboard", async () => {
		await render(TabsNestedTest);

		const outerTrigger1 = page.getByTestId("outer-trigger-1");
		const outerTrigger2 = page.getByTestId("outer-trigger-2");
		const innerTrigger1 = page.getByTestId("inner-trigger-1");
		const innerTrigger2 = page.getByTestId("inner-trigger-2");

		(outerTrigger1.element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.END);
		await expect.element(outerTrigger2).toHaveFocus();

		(outerTrigger1.element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ARROW_LEFT);
		await expect.element(outerTrigger2).toHaveFocus();

		// the nested tabs are now in a hidden panel
		await userEvent.keyboard(kbd.ARROW_RIGHT);
		await expect.element(outerTrigger1).toHaveFocus();

		// the nested tabs keep navigating among their own triggers
		(innerTrigger1.element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ARROW_RIGHT);
		await expect.element(innerTrigger2).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_RIGHT);
		await expect.element(innerTrigger1).toHaveFocus();
	});
});
