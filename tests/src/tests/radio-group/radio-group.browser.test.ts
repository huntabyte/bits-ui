import { expect, it, describe, onTestFinished } from "vitest";
import { render } from "vitest-browser-svelte";
import { getTestKbd } from "../utils.js";
import RadioGroupTest from "./radio-group-test.svelte";
import RadioGroupNestedTest from "./radio-group-nested-test.svelte";
import type { Item, RadioGroupTestProps } from "./radio-group-test.svelte";
import RadioGroupPopoverTest from "./radio-group-popover-test.svelte";
import RadioGroupScrollLayoutTest from "./radio-group-scroll-layout-test.svelte";
import RadioGroupFormResetTest from "./radio-group-form-reset-test.svelte";
import { expectExists } from "../browser-utils";
import { page, userEvent } from "vitest/browser";

const kbd = getTestKbd();

const TEST_ITEMS: Item[] = [
	{ value: "a", disabled: false },
	{ value: "b", disabled: false },
	{ value: "c", disabled: false },
	{ value: "d", disabled: false },
];

const ITEM_IDS = TEST_ITEMS.map((item) => `${item.value}-item`);
const LABEL_IDS = TEST_ITEMS.map((item) => `${item.value}-label`);
const INDICATOR_IDS = TEST_ITEMS.map((item) => `${item.value}-indicator`);

async function setup(props: Partial<RadioGroupTestProps> = {}, items: Item[] = TEST_ITEMS) {
	await render(RadioGroupTest, { ...props, items });
	const input = document.querySelector("input") as HTMLInputElement;
	return { input };
}

function withDisabled(...values: string[]): Item[] {
	return TEST_ITEMS.map((item) => ({ ...item, disabled: values.includes(item.value) }));
}

function getTabIndexes() {
	return Array.from(document.querySelectorAll("[data-radio-group-item]"), (el) =>
		el.getAttribute("tabindex")
	);
}

function getRandomItemIndex(length = TEST_ITEMS.length) {
	return Math.floor(Math.random() * length);
}

function nextFrame(): Promise<void> {
	return new Promise((resolve) => {
		window.requestAnimationFrame(() => resolve());
	});
}

describe("Data Attributes", () => {
	it("should have bits data attrs", async () => {
		await render(RadioGroupTest, {
			items: [TEST_ITEMS[0] as Item],
			value: TEST_ITEMS[0]?.value,
		});
		const root = page.getByTestId("root");
		const item = page.getByTestId(`${TEST_ITEMS[0]?.value}-item`);

		await expect.element(root).toHaveAttribute("data-radio-group-root");
		await expect.element(item).toHaveAttribute("data-radio-group-item");
	});
});

describe("Value Changes", () => {
	it("should change the value when an item is clicked", async () => {
		await setup();

		for (const indicator of INDICATOR_IDS) {
			await expect.element(page.getByTestId(indicator)).toMatchTextContent("false");
		}
		const itemIdx = getRandomItemIndex();
		const item = page.getByTestId(ITEM_IDS[itemIdx] as string);
		await item.click();
		await expect
			.element(page.getByTestId(INDICATOR_IDS[itemIdx] as string))
			.toMatchTextContent("true");
	});

	it("should not change the value when a disabled item is clicked", async () => {
		await setup({}, [...TEST_ITEMS, { value: "e", disabled: true }]);

		const item = page.getByTestId("e-item");
		await item.click({ force: true });
		await expect.element(page.getByTestId("e-indicator")).toMatchTextContent("false");
	});

	it("should change the value when a label associated with an item is clicked", async () => {
		await setup();

		for (const indicator of INDICATOR_IDS) {
			await expect.element(page.getByTestId(indicator)).toMatchTextContent("false");
		}
		const itemIdx = getRandomItemIndex();
		const label = page.getByTestId(LABEL_IDS[itemIdx] as string);

		await label.click();
		await expect
			.element(page.getByTestId(INDICATOR_IDS[itemIdx] as string))
			.toMatchTextContent("true");
	});

	it("should not change the value when an unselected item receives focus without keyboard navigation", async () => {
		await setup({ value: "b" });

		const aItem = page.getByTestId("a-item");
		(aItem.element() as HTMLElement).focus();
		await expect.element(aItem).toHaveFocus();

		await expect.element(page.getByTestId("b-indicator")).toMatchTextContent("true");
		await expect.element(page.getByTestId("a-indicator")).toMatchTextContent("false");
	});

	it("should select the newly focused item when navigating with the keyboard and a value is set", async () => {
		await setup({ value: "a" });

		(page.getByTestId("a-item").element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ARROW_DOWN);

		await expect.element(page.getByTestId("b-item")).toHaveFocus();
		await expect.element(page.getByTestId("b-indicator")).toMatchTextContent("true");
		await expect.element(page.getByTestId("a-indicator")).toMatchTextContent("false");
	});

	it("should respect the value prop & binding", async () => {
		await setup({ value: "b" });
		const binding = page.getByTestId("binding");
		expect(binding).toMatchTextContent("b");
		const bindingIndic = page.getByTestId("b-indicator");
		expect(bindingIndic).toMatchTextContent("true");
		await binding.click();
		await expect.element(binding).toMatchTextContent("a");
		await expect.element(page.getByTestId("b-indicator")).toMatchTextContent("false");
		const bindingIndic2 = page.getByTestId("a-indicator");
		expect(bindingIndic2).toMatchTextContent("true");
	});
});

describe("Keyboard Navigation", () => {
	it("should navigate through the items using the keyboard (up and down)", async () => {
		await setup();
		const [item0, item1, item2, item3] = ITEM_IDS.map((id) => page.getByTestId(id as string));

		(item0.element() as HTMLElement).focus();
		await expect.element(item0).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expect.element(item1).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expect.element(item2).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expect.element(item3).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_UP);
		await expect.element(item2).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_UP);
		await expect.element(item1).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_UP);
		await expect.element(item0).toHaveFocus();
	});

	it("should navigate through the items using the keyboard (left and right)", async () => {
		await setup();
		const [item0, item1, item2, item3] = ITEM_IDS.map((id) => page.getByTestId(id as string));

		(item0.element() as HTMLElement).focus();
		await expect.element(item0).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_RIGHT);
		await expect.element(item1).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_RIGHT);
		await expect.element(item2).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_RIGHT);
		await expect.element(item3).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_LEFT);
		await expect.element(item2).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_LEFT);
		await expect.element(item1).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_LEFT);
		await expect.element(item0).toHaveFocus();
	});

	it("should respect the loop prop using arrow up and down keys", async () => {
		await setup({ loop: false });
		const [item0, _, __, item3] = ITEM_IDS.map((id) => page.getByTestId(id as string));

		(item0.element() as HTMLElement).focus();
		await expect.element(item0).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_UP);
		await expect.element(item0).toHaveFocus();

		(item3.element() as HTMLElement).focus();
		await expect.element(item3).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expect.element(item3).toHaveFocus();
	});

	it("should respect the loop prop using arrow left and right keys", async () => {
		await setup({ loop: false });
		const [item0, _, __, item3] = ITEM_IDS.map((id) => page.getByTestId(id as string));

		(item0.element() as HTMLElement).focus();
		await expect.element(item0).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_LEFT);
		await expect.element(item0).toHaveFocus();

		(item3.element() as HTMLElement).focus();
		await expect.element(item3).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_RIGHT);
		await expect.element(item3).toHaveFocus();
	});

	it("should ignore the items of a nested `RadioGroup.Root` when navigating with the keyboard", async () => {
		await render(RadioGroupNestedTest);

		const outerItem1 = page.getByTestId("outer-item-1");
		const outerItem2 = page.getByTestId("outer-item-2");
		const innerItem1 = page.getByTestId("inner-item-1");
		const innerItem2 = page.getByTestId("inner-item-2");

		(outerItem1.element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expect.element(outerItem2).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expect.element(outerItem1).toHaveFocus();

		// the nested RadioGroup.Root keeps navigating among its own items
		(innerItem1.element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expect.element(innerItem2).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expect.element(innerItem1).toHaveFocus();
	});
});

describe("Input Behavior", () => {
	it("should not render an input if the `name` prop isn't passed", async () => {
		const t = await setup();
		await expect.element(t.input).not.toBeInTheDocument();
	});

	it("should render an input if the `name` prop is passed", async () => {
		const t = await setup({ name: "radio-group" });
		await expect.element(t.input).toBeInTheDocument();
	});

	it("should disable browser autocomplete on the input by default", async () => {
		const t = await setup({ name: "radio-group" });
		await expect.element(t.input).toHaveAttribute("autocomplete", "off");
	});

	it("should forward the `autocomplete` prop to the input", async () => {
		const t = await setup({ name: "radio-group", autocomplete: "one-time-code" });
		await expect.element(t.input).toHaveAttribute("autocomplete", "one-time-code");
	});

	it("should sync the input's value with the radio group value", async () => {
		const t = await setup({ name: "radio-group" });

		await page.getByTestId("a-item").click();
		await expect.element(t.input).toHaveValue("a");
		await page.getByTestId("b-item").click();
		await expect.element(t.input).toHaveValue("b");
	});

	it("should make the input required if the radio group is required", async () => {
		const t = await setup({ required: true, name: "radio-group" });
		await expect.element(t.input).toHaveAttribute("required");
	});

	it("should make the input disabled if the radio group is disabled", async () => {
		const t = await setup({ disabled: true, name: "radio-group" });
		await expect.element(t.input).toHaveAttribute("disabled");
	});

	it("should focus the first item when the required input is invalid and the item's id isn't a valid CSS identifier", async () => {
		const t = await setup({ name: "radio-group", required: true }, [
			{ value: "1", disabled: false },
			{ value: "2", disabled: false },
		]);
		t.input.reportValidity();
		await expect.element(page.getByTestId("1-item")).toHaveFocus();
	});

	it("should not automatically select the first item focused when the radio group does not have a value", async () => {
		const t = await setup({ name: "radio-group" });

		const aItem = page.getByTestId("a-item");
		(aItem.element() as HTMLElement).focus();
		await expect.element(t.input).toHaveValue("");
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expect.element(t.input).toHaveValue("");
		const bItem = page.getByTestId("b-item");
		await expect.element(bItem).toHaveFocus();
		await userEvent.keyboard(kbd.SPACE);
		await expect.element(t.input).toHaveValue("b");
		await userEvent.keyboard(kbd.ARROW_UP);
		await expect.element(aItem).toHaveFocus();
		await expect.element(t.input).toHaveValue("a");
	});
});

describe("Readonly Behavior", () => {
	it("should have readonly data attribute when readonly prop is true", async () => {
		await setup({ readonly: true });
		const item = page.getByTestId("a-item");
		await expect.element(item).toHaveAttribute("data-readonly");
	});

	it("should not have readonly data attribute when readonly prop is false", async () => {
		await setup({ readonly: false });
		const item = page.getByTestId("a-item");
		await expect.element(item).not.toHaveAttribute("data-readonly");
	});

	it("should have aria-readonly on root when readonly prop is true", async () => {
		await setup({ readonly: true });
		const root = page.getByTestId("root");
		await expect.element(root).toHaveAttribute("aria-readonly", "true");
	});

	it("should not have aria-readonly on root when readonly prop is false", async () => {
		await setup({ readonly: false });
		const root = page.getByTestId("root");
		await expect.element(root).not.toHaveAttribute("aria-readonly");
	});

	it("should not change value when readonly and item is clicked", async () => {
		await setup({ readonly: true, value: "b" });

		// verify initial state
		await expect.element(page.getByTestId("b-indicator")).toMatchTextContent("true");
		await expect.element(page.getByTestId("a-indicator")).toMatchTextContent("false");

		// click on different item
		await page.getByTestId("a-item").click();

		// value should not change
		await expect.element(page.getByTestId("b-indicator")).toMatchTextContent("true");
		await expect.element(page.getByTestId("a-indicator")).toMatchTextContent("false");
	});

	it("should not change value when readonly and space key is pressed", async () => {
		await setup({ readonly: true, value: "b" });

		// verify initial state
		await expect.element(page.getByTestId("b-indicator")).toMatchTextContent("true");
		await expect.element(page.getByTestId("a-indicator")).toMatchTextContent("false");

		// focus and press space on different item
		const aItem = page.getByTestId("a-item");
		(aItem.element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.SPACE);

		// value should not change
		await expect.element(page.getByTestId("b-indicator")).toMatchTextContent("true");
		await expect.element(page.getByTestId("a-indicator")).toMatchTextContent("false");
	});

	it("should not change value when readonly and focus moves to different item", async () => {
		await setup({ readonly: true, value: "b" });

		// verify initial state
		await expect.element(page.getByTestId("b-indicator")).toMatchTextContent("true");
		await expect.element(page.getByTestId("a-indicator")).toMatchTextContent("false");

		// focus on different item
		const aItem = page.getByTestId("a-item");
		(aItem.element() as HTMLElement).focus();

		// value should not change
		await expect.element(page.getByTestId("b-indicator")).toMatchTextContent("true");
		await expect.element(page.getByTestId("a-indicator")).toMatchTextContent("false");
	});

	it("should allow keyboard navigation when readonly", async () => {
		await setup({ readonly: true, value: "b" });
		const [item0, item1, item2] = ITEM_IDS.map((id) => page.getByTestId(id as string));

		(item0.element() as HTMLElement).focus();
		await expect.element(item0).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expect.element(item1).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expect.element(item2).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_UP);
		await expect.element(item1).toHaveFocus();
	});

	it("should allow focus when readonly", async () => {
		await setup({ readonly: true, value: "b" });

		await userEvent.keyboard(kbd.TAB);
		await expect.element(page.getByTestId("b-item")).toHaveFocus();
	});

	it("should not change value when readonly and label is clicked", async () => {
		await setup({ readonly: true, value: "b" });

		// verify initial state
		await expect.element(page.getByTestId("b-indicator")).toMatchTextContent("true");
		await expect.element(page.getByTestId("a-indicator")).toMatchTextContent("false");

		// click on label of different item
		await page.getByTestId("a-label").click();

		// value should not change
		await expect.element(page.getByTestId("b-indicator")).toMatchTextContent("true");
		await expect.element(page.getByTestId("a-indicator")).toMatchTextContent("false");
	});
});

describe("Focus Management", () => {
	it("should focus the first item when no value is set and focus enters the group", async () => {
		await setup();

		await userEvent.keyboard(kbd.TAB);
		await expect.element(page.getByTestId("a-item")).toHaveFocus();
	});

	it("should focus the selected item when a value is set and focus enters the group", async () => {
		await setup({ value: "b" });

		await userEvent.keyboard(kbd.TAB);
		await expect.element(page.getByTestId("b-item")).toHaveFocus();
	});

	it("should focus the selected item when a value is selected and focus leaves and comes back to the group", async () => {
		await setup();

		await page.getByTestId("b-item").click();
		await userEvent.keyboard(kbd.TAB);
		await expect.element(page.getByTestId("binding")).toHaveFocus();
		await userEvent.keyboard(kbd.SHIFT_TAB);
		await expect.element(page.getByTestId("b-item")).toHaveFocus();
	});

	it("should not change value when a value is set and an onOpenAutoFocus occurs", async () => {
		await render(RadioGroupPopoverTest, {
			value: "b",
			items: TEST_ITEMS,
		});

		await page.getByTestId("trigger").click();
		await expectExists(page.getByTestId("content"));

		await expect.element(page.getByTestId("value")).toMatchTextContent("b");

		const item1 = page.getByTestId(`${TEST_ITEMS[1]?.value}-item`);
		await expect.element(item1).toHaveFocus();
	});

	it("should focus the first enabled item without changing the value when the checked item is disabled", async () => {
		await setup({ value: "b" }, withDisabled("b"));

		await userEvent.keyboard(kbd.TAB);
		await expect.element(page.getByTestId("a-item")).toHaveFocus();
		await expect.element(page.getByTestId("binding")).toMatchTextContent("b");
		expect(getTabIndexes()).toEqual(["0", "-1", "-1", "-1"]);
	});

	it("should move the tab stop when the checked item becomes disabled and return it once enabled", async () => {
		const t = await render(RadioGroupTest, { value: "b", items: TEST_ITEMS });
		await expect.poll(getTabIndexes).toEqual(["-1", "0", "-1", "-1"]);

		await t.rerender({ items: withDisabled("a", "b") });
		await expect.poll(getTabIndexes).toEqual(["-1", "-1", "0", "-1"]);
		await userEvent.keyboard(kbd.TAB);
		await expect.element(page.getByTestId("c-item")).toHaveFocus();
		await expect.element(page.getByTestId("binding")).toMatchTextContent("b");

		await t.rerender({ items: TEST_ITEMS });
		await expect.poll(getTabIndexes).toEqual(["-1", "0", "-1", "-1"]);
	});

	it("should keep a single tab stop when the fallback item is removed", async () => {
		const t = await render(RadioGroupTest, { value: "b", items: withDisabled("b") });
		await expect.poll(getTabIndexes).toEqual(["0", "-1", "-1", "-1"]);

		await t.rerender({ items: withDisabled("b").slice(1) });
		await expect.poll(getTabIndexes).toEqual(["-1", "0", "-1"]);
	});

	it("should focus the first enabled item when the hidden input is focused and the checked item is disabled", async () => {
		const { input } = await setup({ name: "radio-group", value: "b" }, withDisabled("b"));

		input.focus();
		await expect.element(page.getByTestId("a-item")).toHaveFocus();
		expect(input.value).toBe("b");
	});
});

describe("Scroll Behavior", () => {
	it("should not make the page scrollable when rendering a named input in nested overflow containers", async () => {
		const t = await render(RadioGroupScrollLayoutTest, { name: "radio-group" });
		onTestFinished(() => t.unmount());

		window.scrollTo(0, 0);
		for (let i = 0; i < 3; i++) {
			await nextFrame();
		}

		const baselineY = window.scrollY;
		window.scrollTo(0, 99999);

		for (let i = 0; i < 3; i++) {
			await nextFrame();
		}

		expect(window.scrollY).toBe(baselineY);
		expect(document.documentElement.scrollHeight).toBeLessThanOrEqual(window.innerHeight + 1);
	});
});

describe("Form Reset", () => {
	async function setupForm(props: { value?: string } = {}) {
		await render(RadioGroupFormResetTest, props);
		const input = document.querySelector<HTMLInputElement>('input[name="option"]')!;
		return { input };
	}

	it("should keep the hidden input in sync with the value after a form reset", async () => {
		const { input } = await setupForm();
		await page.getByTestId("a-item").click();
		expect(input.value).toBe("a");

		await page.getByTestId("reset").click();
		await nextFrame();

		await expect.element(page.getByTestId("a-item")).toHaveAttribute("data-state", "checked");
		expect(input.value).toBe("a");
	});

	it("should sync the hidden input when the value is set right after a form reset (#1942)", async () => {
		const { input } = await setupForm();
		await page.getByTestId("a-item").click();

		await page.getByTestId("reset-and-set").click();
		await nextFrame();

		await expect.element(page.getByTestId("value")).toMatchTextContent("b");
		await expect.element(page.getByTestId("b-item")).toHaveAttribute("data-state", "checked");
		expect(input.value).toBe("b");
		expect(new FormData(input.form!).get("option")).toBe("b");
	});
});
