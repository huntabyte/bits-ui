import { expect, it, vi, describe, beforeEach } from "vitest";
import { render } from "vitest-browser-svelte";
import type { Component } from "svelte";
import { getTestId } from "../helpers/select.js";
import { getTestKbd } from "../utils.js";
import type { SelectForceMountTestProps } from "./select-force-mount-test.svelte";
import SelectForceMountTest from "./select-force-mount-test.svelte";
import SelectStaticForceMountTest from "./select-static-force-mount-test.svelte";
import type { SelectMultipleTestProps } from "./select-multi-test.svelte";
import SelectMultiTest from "./select-multi-test.svelte";
import type { Item, SelectSingleTestProps } from "./select-test.svelte";
import SelectTest from "./select-test.svelte";
import type { SelectValueChildTestProps } from "./select-value-child-test.svelte";
import SelectValueChildTest from "./select-value-child-test.svelte";
import type { SelectValueChildrenMultiTestProps } from "./select-value-children-multi-test.svelte";
import SelectValueChildrenMultiTest from "./select-value-children-multi-test.svelte";
import SelectValueLabelPersistTest from "./select-value-label-persist-test.svelte";
import SelectValueLabelPersistSingleTest from "./select-value-label-persist-single-test.svelte";
import SelectViewportTest from "./select-viewport-test.svelte";
import {
	expectExists,
	expectNotExists,
	observeTransitionAttrs,
	waitForDismissibleLayer,
} from "../browser-utils";
import SelectScrollJumpTest from "./select-scroll-jump-test.svelte";
import SelectItemAlignedTest from "./select-item-aligned-test.svelte";
import type { SelectItemAlignedTestProps } from "./select-item-aligned-test.svelte";
import SelectScrollButtonsTest from "./select-scroll-buttons-test.svelte";
import SelectFieldsetDisabledTest from "./select-fieldset-disabled-test.svelte";
import SelectSettlingContentTest from "./select-settling-content-test.svelte";
import SelectChildTriggerTest from "./select-child-trigger-test.svelte";
import SelectDataTypeaheadTest from "./select-data-typeahead-test.svelte";
import DisabledOptionTest from "./disabled-option-test.svelte";
import { page, userEvent } from "vitest/browser";

const kbd = getTestKbd();

const testItems: Item[] = [
	{
		value: "",
		label: "None",
	},
	{
		value: "1",
		label: "A",
	},
	{
		value: "2",
		label: "B",
	},
	{
		value: "3",
		label: "C",
	},
	{
		value: "4",
		label: "D",
	},
];

async function setupSingle(
	props: Partial<SelectSingleTestProps | SelectForceMountTestProps> = {},
	items: Item[] = testItems,
	// oxlint-disable-next-line no-explicit-any
	component: Component<any, any, any> = SelectTest
) {
	const returned = await render(component, { name: "test", ...props, items });
	const trigger = page.getByTestId("trigger");
	const openBinding = page.getByTestId("open-binding");
	const valueBinding = page.getByTestId("value-binding");
	const outside = page.getByTestId("outside");

	function getContent() {
		return page.getByTestId("content");
	}

	function getHiddenInput(name = "test") {
		return returned.container.querySelector<HTMLInputElement>(`input[name="${name}"]`);
	}

	return {
		trigger,
		valueBinding,
		openBinding,
		outside,
		getHiddenInput,
		getContent,
		rerender: returned.rerender,
	};
}

async function setupMultiple(
	props: Partial<SelectMultipleTestProps> = {},
	items: Item[] = testItems
) {
	// @ts-expect-error - this is fine
	const returned = await render(SelectMultiTest, { name: "test", ...props, items });
	const trigger = page.getByTestId("trigger");
	const openBinding = page.getByTestId("open-binding");
	const valueBinding = page.getByTestId("value-binding");
	const outside = page.getByTestId("outside");
	const submit = page.getByTestId("submit");

	function getHiddenInputs(name = "test") {
		return Array.from(
			returned.container.querySelectorAll<HTMLElement>(`input[name="${name}"]`)
		);
	}

	function getContent() {
		return page.getByTestId("content");
	}

	return {
		trigger,
		openBinding,
		valueBinding,
		outside,
		submit,
		getHiddenInputs,
		getContent,
	};
}

async function setupValueChildSingle(
	props: Partial<SelectValueChildTestProps> = {},
	items: Item[] = testItems
) {
	const returned = await render(SelectValueChildTest, { ...props, items });
	const trigger = page.getByTestId("trigger");
	const valueNode = page.getByTestId("value-node");
	const selectionType = page.getByTestId("selection-type");
	const selectionValue = page.getByTestId("selection-value");
	const selectionLabel = page.getByTestId("selection-label");
	const selectionDisabled = page.getByTestId("selection-disabled");
	const setValueButton = page.getByTestId("set-value-2");

	function getContent() {
		return page.getByTestId("content");
	}

	function getHiddenInput(name = "theme") {
		return returned.container.querySelector<HTMLInputElement>(`input[name="${name}"]`);
	}

	return {
		trigger,
		valueNode,
		selectionType,
		selectionValue,
		selectionLabel,
		selectionDisabled,
		setValueButton,
		getContent,
		getHiddenInput,
	};
}

async function setupValueChildrenMultiple(
	props: Partial<SelectValueChildrenMultiTestProps> = {},
	items: Item[] = testItems
) {
	const returned = await render(SelectValueChildrenMultiTest, { ...props, items });
	const trigger = page.getByTestId("trigger");
	const selectionType = page.getByTestId("selection-type");
	const selectionValues = page.getByTestId("selection-values");
	const selectionLabel = page.getByTestId("selection-label");
	const selectionDisabled = page.getByTestId("selection-disabled");
	const setValuesButton = page.getByTestId("set-values-1-3");

	function getContent() {
		return page.getByTestId("content");
	}

	function getHiddenInputs(name = "themes") {
		return Array.from(
			returned.container.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)
		);
	}

	return {
		trigger,
		selectionType,
		selectionValues,
		selectionLabel,
		selectionDisabled,
		setValuesButton,
		getContent,
		getHiddenInputs,
	};
}

async function openSingle(
	props: Partial<SelectSingleTestProps> = {},
	openWith: "click" | "type" | (string & {}) = "click",
	_searchValue?: string
) {
	const t = await setupSingle(props);

	await expectNotExists(t.getContent());

	if (openWith === "click") {
		await t.trigger.click();
	} else {
		(t.trigger.element() as HTMLElement).focus();
		await userEvent.keyboard(openWith);
	}
	await expectExists(t.getContent());
	await waitForDismissibleLayer(t.getContent());
	const content = t.getContent();
	const group = page.getByTestId("group");
	const groupHeading = page.getByTestId("group-label");

	return {
		...t,
		group,
		groupHeading,
		content,
	};
}

async function openMultiple(
	props: Partial<SelectMultipleTestProps> = {},
	openWith: "click" | "type" | (string & {}) = "click",
	_searchValue?: string
) {
	const t = await setupMultiple(props);
	await expectNotExists(t.getContent());
	if (openWith === "click") {
		await t.trigger.click();
	} else {
		(t.trigger.element() as HTMLElement).focus();
		await userEvent.keyboard(openWith);
	}
	await expectExists(t.getContent());
	await waitForDismissibleLayer(t.getContent());
	const content = t.getContent();
	return {
		...t,
		content,
	};
}

function nextFrame() {
	return new Promise<void>((resolve) => {
		window.requestAnimationFrame(() => resolve());
	});
}

function sleep(ms: number) {
	return new Promise<void>((resolve) => {
		window.setTimeout(() => resolve(), ms);
	});
}

const OPEN_KEYS = [kbd.ARROW_DOWN, kbd.ARROW_UP];

describe("select - single", () => {
	it("should open on click", async () => {
		await openSingle();
	});

	it.each(OPEN_KEYS)("should open on %s keydown", async (key) => {
		await openSingle({}, key);
	});

	it("should apply custom style prop to content", async () => {
		const t = await openSingle({
			contentProps: {
				style: { backgroundColor: "rgb(255, 0, 0)" },
			},
		});
		const contentEl = t.getContent().element() as HTMLElement;
		expect(contentEl.style.backgroundColor).toBe("rgb(255, 0, 0)");
	});

	it("should apply transition attrs to content during open and close", async () => {
		const t = await setupSingle({}, testItems, SelectForceMountTest);
		const observer = observeTransitionAttrs(t.getContent().element());

		await t.trigger.click();
		await vi.waitFor(() => expect(observer.history.some((entry) => entry.starting)).toBe(true));
		await waitForDismissibleLayer(t.getContent());

		await t.outside.click({ force: true });
		await vi.waitFor(() => expect(observer.history.some((entry) => entry.ending)).toBe(true));

		observer.disconnect();
	});

	it("should apply the appropriate `aria-labelledby` attribute to the group", async () => {
		const t = await openSingle();

		await expect
			.element(t.group)
			.toHaveAttribute("aria-labelledby", t.groupHeading.element().id);
	});

	it("should expose the trigger as a combobox controlling the mounted listbox", async () => {
		const t = await setupSingle({ contentProps: { id: "select-listbox" } });
		await expectTriggerControlsListbox(t.trigger, "select-listbox");
	});

	it("should select item with the enter key", async () => {
		const t = await openSingle();
		(t.trigger.element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await userEvent.keyboard(kbd.ENTER);
		await expect.element(t.trigger).toMatchTextContent("A");
	});

	it("should have the placeholder attribute when empty and not when not empty", async () => {
		const t = await openSingle();
		(t.trigger.element() as HTMLElement).focus();
		await expect.element(t.trigger).toHaveAttribute("data-placeholder");
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await userEvent.keyboard(kbd.ENTER);
		await expect.element(t.trigger).toMatchTextContent("A");
		await expect.element(t.trigger).not.toHaveAttribute("data-placeholder");
	});

	it("should render an input if the `name` prop is passed", async () => {
		const t = await setupSingle();
		await expect.element(t.getHiddenInput()).toBeInTheDocument();
	});

	it("should not render an input if the `name` prop isn't passed or is an empty string/undefined", async () => {
		const t = await setupSingle({ name: "" });
		await expect.element(t.getHiddenInput()).not.toBeInTheDocument();
	});

	it("should sync the value prop to the hidden input", async () => {
		const t = await setupSingle({ value: "test" });
		await expect.element(t.getHiddenInput()).toHaveValue("test");
	});

	it("should sync the required prop to the hidden input", async () => {
		const t = await setupSingle({ required: true });
		await expect.element(t.getHiddenInput()).toHaveAttribute("required");
	});

	it("should sync the disabled prop to the hidden input", async () => {
		const t = await setupSingle({ disabled: true });
		await expect.element(t.getHiddenInput()).toHaveAttribute("disabled");
	});

	it("should close on escape keydown", async () => {
		const t = await openSingle();
		await userEvent.keyboard(kbd.ESCAPE);
		await expectNotExists(t.getContent());
	});

	it("should close on outside click", async () => {
		const t = await openSingle();

		await t.outside.click({ force: true });
		await expectNotExists(t.getContent());
	});

	it("should portal to the body by default", async () => {
		const t = await openSingle();
		expect(t.content.element().parentElement?.parentElement).toBe(document.body);
	});

	it("should portal to a custom element if specified", async () => {
		const t = await openSingle({
			portalProps: { to: "#portal-target" },
		});
		const portalTarget = page.getByTestId("portal-target").element() as HTMLElement;
		expect(t.content.element().parentElement?.parentElement).toBe(portalTarget);
	});

	it("should not portal if `disabled` is passed as portal prop", async () => {
		const t = await openSingle({ portalProps: { disabled: true } });
		const main = page.getByTestId("main").element() as HTMLElement;
		expect(t.content.element().parentElement?.parentElement).toBe(main);
	});

	it("should respect binding the `open` prop", async () => {
		const t = await openSingle();
		await expect.element(t.openBinding).toMatchTextContent("true");
		await userEvent.keyboard(kbd.ESCAPE);
		await expect.element(t.openBinding).toMatchTextContent("false");
		await expectNotExists(t.getContent());
		await t.openBinding.click();
		await expect.element(t.openBinding).toMatchTextContent("true");
		await expectExists(t.getContent());
	});

	it("should respect binding the `value` prop", async () => {
		const t = await openSingle({ value: "1" });
		await expect.element(t.valueBinding).toMatchTextContent("1");
		await userEvent.keyboard(kbd.ESCAPE);
		await t.valueBinding.click();
		await expect.element(t.valueBinding).toMatchTextContent("empty");
	});

	it("should select items when clicked", async () => {
		const t = await openSingle();
		const [_, item1] = getItems(page.getByTestId);
		await expectNotExists(page.getByTestId("1-indicator"));
		await item1.click();
		await expect.element(t.trigger).toMatchTextContent("A");
		await expect.element(t.getHiddenInput()).toHaveValue("1");
		await t.trigger.click();
		await expectSelected(item1);
		await expectExists(page.getByTestId("1-indicator"));
	});

	it("should expose `aria-selected` on all items", async () => {
		const t = await openSingle();
		const items = getItems(page.getByTestId);
		// the select's value defaults to "", so the empty-value item is selected
		await expectSelected(items[0]);
		await expectNotSelected(items.slice(1));
		await items[1].click();
		await t.trigger.click();
		await expectNotSelected([items[0], ...items.slice(2)]);
		await expectSelected(items[1]);
	});

	it("should navigate through the items using the keyboard (loop = false)", async () => {
		await openSingle({}, kbd.ARROW_DOWN);

		const [item0, item1, item2, item3, item4] = getItems(page.getByTestId);

		await expectHighlighted(item0);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item2);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item3);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item4);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item3);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item2);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item0);
	});
	it("should navigate through the items using the keyboard (loop = true)", async () => {
		await openSingle({
			loop: true,
		});

		const [item0, item1, item2, item3, item4] = getItems(page.getByTestId);

		await expectHighlighted(item0);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item2);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item3);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item4);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectNotHighlighted(item4);
		await expectHighlighted(item0);

		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item4);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item3);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item2);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item0);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item4);
	});

	it("should allow items to be selected using the keyboard", async () => {
		const t = await openSingle({}, kbd.ARROW_DOWN);

		const [item0, item1, item2, item3, item4] = getItems(page.getByTestId);

		await expectHighlighted(item0);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item2);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item3);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item4);
		await userEvent.keyboard(kbd.ENTER);
		await expect.element(t.trigger).toMatchTextContent("D");
		await expect.element(t.getHiddenInput()).toHaveValue("4");
		await t.trigger.click();
		await expectSelected(item4);
		await expectNotSelected([item0, item1, item2, item3]);
	});

	it("should select first item with empty string value when pressing Enter", async () => {
		const t = await openSingle();
		(t.trigger.element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ENTER); // first item ("")
		await expect.element(t.valueBinding).toMatchTextContent("empty");
		await expect.element(t.trigger).toMatchTextContent("Open Listbox");
	});

	it("should select empty string value after navigating through items", async () => {
		const t = await openSingle();
		(t.trigger.element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ARROW_DOWN); // to "1"
		await userEvent.keyboard(kbd.ARROW_UP); // back to ""
		await userEvent.keyboard(kbd.ENTER);
		await expect.element(t.valueBinding).toMatchTextContent("empty");
		await expect.element(t.trigger).toMatchTextContent("Open Listbox");
	});

	it("should select empty string value in loop navigation", async () => {
		const t = await openSingle({ loop: true });
		(t.trigger.element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ARROW_DOWN); // to "1"
		await userEvent.keyboard(kbd.ARROW_DOWN); // to "2"
		await userEvent.keyboard(kbd.ARROW_DOWN); // to "3"
		await userEvent.keyboard(kbd.ARROW_DOWN); // to "4"
		await userEvent.keyboard(kbd.ARROW_DOWN); // back to ""
		await userEvent.keyboard(kbd.ENTER);
		await expect.element(t.valueBinding).toMatchTextContent("empty");
		await expect.element(t.trigger).toMatchTextContent("Open Listbox");
	});

	it("should revert to empty state when deselecting a value", async () => {
		const t = await openSingle();
		(t.trigger.element() as HTMLElement).focus();
		// First select a non-empty value
		await userEvent.keyboard(kbd.ARROW_DOWN); // to "1"
		await userEvent.keyboard(kbd.ENTER);
		await expect.element(t.valueBinding).not.toMatchTextContent("empty");

		// Then deselect by selecting empty value
		await t.trigger.click();
		await userEvent.keyboard(kbd.ARROW_UP); // back to ""
		await userEvent.keyboard(kbd.ENTER);
		await expect.element(t.valueBinding).toMatchTextContent("empty");
		await expect.element(t.trigger).toMatchTextContent("Open Listbox");
	});

	it("should maintain empty value after reopening", async () => {
		const t = await openSingle();
		// Select empty value
		await userEvent.keyboard(kbd.ENTER);
		await expect.element(t.valueBinding).toMatchTextContent("empty");

		// Close and reopen
		await userEvent.keyboard(kbd.ESCAPE);
		await t.trigger.click();
		await expect.element(t.valueBinding).toMatchTextContent("empty");
		await expect.element(t.trigger).toMatchTextContent("Open Listbox");
	});

	it("should apply the `data-highlighted` attribute on mouseover", async () => {
		await openSingle({});
		const [item1, item2] = getItems(page.getByTestId);
		await item1.hover();
		await expectHighlighted(item1);
		await item2.hover();
		await expectHighlighted(item2);
		await expectNotHighlighted(item1);
	});

	it("should start keyboard navigation at the highlighted item even if hovered with mouse", async () => {
		await openSingle({}, kbd.ARROW_DOWN);
		const [item1, item2, item3] = getItems(page.getByTestId);
		await item1.hover();
		await expectHighlighted(item1);
		await item2.hover();
		await expectHighlighted(item2);
		await expectNotHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item3);
		await expectNotHighlighted(item2);
	});

	it("should select a default item when provided", async () => {
		const t = await openSingle({
			value: "2",
		});
		await expect.element(page.getByTestId("2-indicator")).toBeInTheDocument();
		await expect.element(t.trigger).toMatchTextContent("B");
		await expect.element(t.getHiddenInput()).toHaveValue("2");
		const [_, __, item2] = getItems(page.getByTestId);
		await expectSelected(item2);
	});

	it("should allow navigating after navigating to the bottom, closing, and reopening the menu", async () => {
		const t = await openSingle();
		(t.trigger.element() as HTMLElement).focus();

		const [item0, item1, item2, item3, item4] = getItems(page.getByTestId);
		await expectHighlighted(item0);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item2);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item3);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item4);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item4);
		await userEvent.keyboard(kbd.ESCAPE);
		await expectNotExists(t.getContent());
		await expect.element(t.trigger).toHaveFocus();

		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectExists(t.getContent());
		const [i0, i1] = getItems(page.getByTestId);
		await expectHighlighted(i0);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(i1);
	});

	it("should forceMount the content when `forceMount` is true", async () => {
		await setupSingle({}, [], SelectForceMountTest);

		const content = page.getByTestId("content");
		await expect.element(content).toBeVisible();
	});

	it("should forceMount the content when `forceMount` is true and the `open` snippet prop is used to conditionally render the content", async () => {
		const t = await setupSingle({ withOpenCheck: true }, [], SelectForceMountTest);

		await expectNotExists(page.getByTestId("content"));

		await t.trigger.click();

		await expectExists(page.getByTestId("content"));
	});

	it("should not deselect the selected item when the user clicks on the selected item", async () => {
		const t = await openSingle();

		const [item0] = getItems(page.getByTestId);
		await item0.click();
		await t.trigger.click();
		await expectSelected(item0);

		const [item0v2] = getItems(page.getByTestId);
		await item0v2.click();
		await t.trigger.click();
		await expectSelected(item0v2);

		const [item0v3] = getItems(page.getByTestId);
		await expectSelected(item0v3);
	});

	it("should allow deselecting an item when `allowDeselect` is true", async () => {
		const t = await openSingle({
			allowDeselect: true,
		});
		const [_, item1] = getItems(page.getByTestId);
		await item1.click({ force: true });
		await expectNotExists(t.getContent());
		await t.trigger.click();
		await expectSelected(item1);

		await item1.click();
		await expectExists(t.getContent());
		await expectNotSelected(item1);
	});

	it("should forward the `autocomplete` prop to the hidden input", async () => {
		const t = await openSingle({
			autocomplete: "one-time-code",
		});
		await expect.element(t.getHiddenInput()).toHaveAttribute("autocomplete", "one-time-code");
	});

	it("should update the value when the hidden input is autofilled", async () => {
		const t = await setupSingle();
		const input = t.getHiddenInput() as HTMLInputElement;
		input.value = "2";
		input.dispatchEvent(new Event("input", { bubbles: true }));
		await expect.element(t.valueBinding).toMatchTextContent("2");
	});

	it("does not select an option when disabled while open", async () => {
		const onValueChange = vi.fn();
		const t = await setupSingle({ value: "1", onValueChange });
		await t.trigger.click();
		await expectExists(t.getContent());
		await t.rerender({ disabled: true });
		await expect.element(page.getByTestId("2")).toHaveAttribute("data-disabled");
		await page.getByTestId("2").click({ force: true });
		await expect.element(t.valueBinding).toHaveTextContent("1");
		expect(onValueChange).not.toHaveBeenCalled();
		await t.rerender({ disabled: false });
		await page.getByTestId("2").click();
		await expect.element(t.valueBinding).toMatchTextContent("2");
		expect(onValueChange).toHaveBeenCalledWith("2");
	});

	it("does not select the highlighted option with the keyboard when disabled while open", async () => {
		const onValueChange = vi.fn();
		const t = await setupSingle({ value: "1", onValueChange });
		(t.trigger.element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ENTER);
		await expectExists(t.getContent());
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expect.element(page.getByTestId("2")).toHaveAttribute("data-highlighted");
		await t.rerender({ disabled: true });
		await expect.element(page.getByTestId("2")).toHaveAttribute("data-disabled");
		// the disabled trigger loses focus, so a real Enter can't reach it
		t.trigger
			.element()
			.dispatchEvent(
				new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })
			);
		await expect.element(t.valueBinding).toMatchTextContent("1");
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it.each([
		{ multiple: false, key: kbd.ENTER },
		{ multiple: true, key: kbd.ENTER },
		{ multiple: false, key: kbd.SPACE },
		{ multiple: true, key: kbd.SPACE },
	])(
		"ignores $key on a highlighted option that becomes disabled (multiple: $multiple)",
		async ({ multiple, key }) => {
			const onValueChange = vi.fn();
			await render(DisabledOptionTest, {
				combobox: false,
				multiple,
				onValueChange,
			});
			const control = page.getByTestId("control").element() as HTMLElement;
			control.focus();
			await userEvent.keyboard(kbd.ARROW_DOWN);
			await expect
				.element(page.getByRole("option", { name: "Morning" }))
				.toHaveAttribute("data-highlighted");
			await userEvent.keyboard(kbd.ARROW_DOWN);
			const option = page.getByTestId("afternoon");
			await expect.element(option).toHaveAttribute("data-highlighted");
			const node = option.element();
			(page.getByTestId("disable-option").element() as HTMLButtonElement).click();
			await expect.element(option).toHaveAttribute("data-disabled");
			expect(option.element()).toBe(node);
			expect(document.activeElement).toBe(control);
			await userEvent.keyboard(key);
			expect(onValueChange).not.toHaveBeenCalled();
		}
	);

	it("sets aria-disabled on disabled options", async () => {
		const t = await setupSingle(
			{},
			testItems.map((item) => ({ ...item, disabled: item.value === "2" }))
		);
		await t.trigger.click();
		await expectExists(t.getContent());
		await expect.element(page.getByTestId("2")).toHaveAttribute("aria-disabled", "true");
		await expect.element(page.getByTestId("1")).not.toHaveAttribute("aria-disabled", "true");
	});

	it.each([kbd.ENTER, kbd.SPACE])(
		"ignores %s after hovering an already-disabled option",
		async (key) => {
			const onValueChange = vi.fn();
			const t = await setupSingle(
				{ value: "1", onValueChange },
				testItems.map((item) => ({ ...item, disabled: item.value === "2" }))
			);
			const trigger = t.trigger.element() as HTMLElement;
			trigger.focus();
			await userEvent.keyboard(kbd.ENTER);
			await expect.element(page.getByTestId("1")).toHaveAttribute("data-highlighted");
			const option = page.getByTestId("2");
			await expect.element(option).toHaveAttribute("data-disabled");
			await userEvent.hover(option);
			await expect
				.element(t.trigger)
				.toHaveAttribute("aria-activedescendant", option.element().id);
			expect(document.activeElement).toBe(trigger);
			await userEvent.keyboard(key);
			expect(onValueChange).not.toHaveBeenCalled();
		}
	);

	it("should not open when disabled on touch devices", async () => {
		const t = await setupSingle({ disabled: true });

		// simulate touch pointerup event (which is what touch devices use)
		const touchEvent = new PointerEvent("pointerup", {
			pointerType: "touch",
		});
		t.trigger.element().dispatchEvent(touchEvent);

		await expectNotExists(page.getByTestId("content"));
	});

	it("should not open when disabled on mouse/pointer devices", async () => {
		const t = await setupSingle({ disabled: true });

		// simulate mouse pointerdown event
		const mouseEvent = new PointerEvent("pointerdown", {
			pointerType: "mouse",
		});
		t.trigger.element().dispatchEvent(mouseEvent);

		await expectNotExists(page.getByTestId("content"));
	});

	it("should highlight the first item when Select.Viewport has no padding", async () => {
		const t = await setupSingle({}, testItems, SelectViewportTest);

		await expectNotExists(t.getContent());
		await t.trigger.click();
		await expectExists(t.getContent());

		await expectHighlighted(page.getByTestId("empty"));
		await expectNotHighlighted(page.getByTestId("1"));
	});

	it("should not scroll the page when opening on trigger click", async () => {
		await render(SelectScrollJumpTest);

		window.scrollTo(0, 640);
		for (let i = 0; i < 3; i++) {
			await nextFrame();
		}

		const baselineY = window.scrollY;
		let maxDrift = 0;
		const handleScroll = () => {
			maxDrift = Math.max(maxDrift, Math.abs(window.scrollY - baselineY));
		};

		window.addEventListener("scroll", handleScroll, { passive: true });

		await page.getByTestId("trigger").click();
		await expectExists(page.getByTestId("content"));

		for (let i = 0; i < 30; i++) {
			await nextFrame();
			handleScroll();
		}

		window.removeEventListener("scroll", handleScroll);

		expect(maxDrift).toBeLessThanOrEqual(1);
		expect(Math.abs(window.scrollY - baselineY)).toBeLessThanOrEqual(1);
	});

	it("should scroll only the viewport, not the page, when highlighting an item that overflows the window", async () => {
		await render(SelectScrollJumpTest, { avoidCollisions: false });

		// the trigger sits in the last ~100px of the window, so the content opens below the fold
		const trigger = page.getByTestId("trigger").element() as HTMLElement;
		window.scrollTo(
			0,
			trigger.getBoundingClientRect().top + window.scrollY - window.innerHeight + 100
		);
		for (let i = 0; i < 3; i++) await nextFrame();
		const baselineY = window.scrollY;
		expect(baselineY).toBeGreaterThan(0);

		// open from the keyboard: a pointer click lets the driver scroll the page itself
		trigger.focus({ preventScroll: true });
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectExists(page.getByTestId("content"));
		await expectHighlighted(page.getByTestId("item-90"));
		await sleep(100);

		expect(window.scrollY).toBe(baselineY);
		const viewportRect = (
			page.getByTestId("viewport").element() as HTMLElement
		).getBoundingClientRect();
		const itemRect = (
			page.getByTestId("item-90").element() as HTMLElement
		).getBoundingClientRect();
		expect(itemRect.top).toBeGreaterThanOrEqual(viewportRect.top);
		expect(itemRect.bottom).toBeLessThanOrEqual(viewportRect.bottom);

		// keyboard highlight goes through the same scroll
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(page.getByTestId("item-91"));
		await sleep(50);
		expect(window.scrollY).toBe(baselineY);
	});

	it("should center the highlighted item in the viewport when scrollAlignment is center", async () => {
		await render(SelectScrollJumpTest, { scrollAlignment: "center" });
		window.scrollTo(0, 640);
		const trigger = page.getByTestId("trigger").element() as HTMLElement;
		trigger.focus({ preventScroll: true });
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(page.getByTestId("item-90"));
		await sleep(100);

		const viewportRect = (
			page.getByTestId("viewport").element() as HTMLElement
		).getBoundingClientRect();
		const itemRect = (
			page.getByTestId("item-90").element() as HTMLElement
		).getBoundingClientRect();
		const viewportCenter = viewportRect.top + viewportRect.height / 2;
		const itemCenter = itemRect.top + itemRect.height / 2;
		expect(Math.abs(itemCenter - viewportCenter)).toBeLessThanOrEqual(1);
	});

	it("should update the scroll down button when the viewport resizes without scrolling", async () => {
		await render(SelectScrollButtonsTest, { height: "auto" });
		await page.getByTestId("trigger").click();
		const button = page.getByTestId("scroll-down-button");
		await expectExists(page.getByTestId("content"));
		const content = page.getByTestId("content").element() as HTMLElement;
		const viewport = page.getByTestId("viewport").element() as HTMLElement;
		await nextFrame();
		await nextFrame();
		expect(viewport.clientHeight).toBe(viewport.scrollHeight);
		await expectNotExists(button);

		content.style.maxHeight = "200px";
		await expectExists(button);
		expect(viewport.scrollTop).toBe(0);

		content.style.maxHeight = "";
		await expectNotExists(button);
	});

	it("should keep the user's scroll position when the scroll down button remounts", async () => {
		await render(SelectScrollButtonsTest, { overlayScrollButtons: true });

		await page.getByTestId("trigger").click();
		await expectExists(page.getByTestId("content"));

		const viewport = page.getByTestId("viewport").element() as HTMLElement;

		// let the content finish positioning and settle onto the highlighted item
		await sleep(100);

		// at the bottom of the list the scroll down button unmounts
		viewport.scrollTop = viewport.scrollHeight;
		await expectNotExists(page.getByTestId("scroll-down-button"));

		const bottom = viewport.scrollTop;
		expect(bottom).toBeGreaterThan(0);

		// scrolling back up by a few pixels remounts the button, whose mount effect
		// used to realign the viewport onto the highlighted item, which here is the
		// first item at the very top of the list
		viewport.dispatchEvent(new WheelEvent("wheel", { deltaY: -5, bubbles: true }));
		viewport.scrollTop = bottom - 5;
		await expectExists(page.getByTestId("scroll-down-button"));

		await sleep(100);

		expect(viewport.scrollTop).toBeGreaterThanOrEqual(bottom - 20);
	});

	it("should scroll to the selection each time force-mounted static content opens", async () => {
		await render(SelectStaticForceMountTest);

		for (let i = 0; i < 2; i++) {
			await page.getByTestId("trigger").click();
			await expectExists(page.getByTestId("viewport"));
			await vi.waitFor(() => {
				const viewport = page.getByTestId("viewport").element().getBoundingClientRect();
				const selected = page.getByTestId("item-40").element().getBoundingClientRect();
				expect(selected.top).toBeGreaterThanOrEqual(viewport.top);
				expect(selected.bottom).toBeLessThanOrEqual(viewport.bottom);
			});
			await expectExists(page.getByTestId("scroll-up-button"));
			await expectExists(page.getByTestId("scroll-down-button"));
			await userEvent.keyboard(kbd.ESCAPE);
			await expectNotExists(page.getByTestId("viewport"));
		}
	});

	it("should still scroll the selected item into view when opening", async () => {
		await render(SelectScrollButtonsTest, { value: "55" });

		await page.getByTestId("trigger").click();
		await expectExists(page.getByTestId("content"));

		const viewport = page.getByTestId("viewport").element() as HTMLElement;
		const selected = page.getByTestId("item-55").element() as HTMLElement;

		await sleep(100);

		const viewportRect = viewport.getBoundingClientRect();
		const selectedRect = selected.getBoundingClientRect();

		expect(selectedRect.top).toBeGreaterThanOrEqual(viewportRect.top);
		expect(selectedRect.bottom).toBeLessThanOrEqual(viewportRect.bottom);
	});

	it.each([
		{ button: "scroll-down-button", value: "", forceMount: false },
		{ button: "scroll-up-button", value: "50", forceMount: false },
		{ button: "scroll-down-button", value: "", forceMount: true },
		{ button: "scroll-up-button", value: "50", forceMount: true },
	])(
		"should stop auto scrolling when closed while hovering the $button (forceMount: $forceMount)",
		async ({ button, value, forceMount }) => {
			await render(SelectScrollButtonsTest, { value, forceMount });

			await page.getByTestId("trigger").click();
			await expectExists(page.getByTestId("content"));
			await sleep(100);

			// hover the button until the list starts auto scrolling, then close without
			// the pointer ever leaving it
			page.getByTestId(button)
				.element()
				.dispatchEvent(new PointerEvent("pointermove", { bubbles: true }));
			await sleep(120);
			await userEvent.keyboard(kbd.ESCAPE);
			// force mounted content stays in the DOM, so its buttons are never destroyed
			await expect
				.element(page.getByTestId("trigger"))
				.toHaveAttribute("data-state", "closed");

			await page.getByTestId("trigger").click();
			await expectExists(page.getByTestId("content"));
			await sleep(100);

			const viewport = page.getByTestId("viewport").element() as HTMLElement;
			const scrollTop = viewport.scrollTop;
			await sleep(300);
			expect(viewport.scrollTop).toBe(scrollTop);
		}
	);

	it("should keep a typeahead-highlighted item clear of the scroll down button after the user has scrolled", async () => {
		await render(SelectScrollButtonsTest);

		await page.getByTestId("trigger").click();
		await expectExists(page.getByTestId("content"));

		const viewport = page.getByTestId("viewport").element() as HTMLElement;
		await sleep(100);

		// wheel down and back up, leaving the scroll up button unmounted
		viewport.dispatchEvent(new WheelEvent("wheel", { deltaY: 40, bubbles: true }));
		viewport.scrollTop = 40;
		await expectExists(page.getByTestId("scroll-up-button"));
		viewport.dispatchEvent(new WheelEvent("wheel", { deltaY: -40, bubbles: true }));
		viewport.scrollTop = 0;
		await expectNotExists(page.getByTestId("scroll-up-button"));

		// highlighting far down mounts the scroll up button, which shrinks the viewport
		// under the item that was just scrolled into view
		await userEvent.keyboard("Item 30");
		await expectHighlighted(page.getByTestId("item-30"));
		await expectExists(page.getByTestId("scroll-up-button"));
		await sleep(100);

		const item = page.getByTestId("item-30").element() as HTMLElement;
		const downButton = page.getByTestId("scroll-down-button").element() as HTMLElement;
		const viewportRect = viewport.getBoundingClientRect();
		const itemRect = item.getBoundingClientRect();

		expect(itemRect.top).toBeGreaterThanOrEqual(viewportRect.top - 1);
		expect(itemRect.bottom).toBeLessThanOrEqual(viewportRect.bottom + 1);
		expect(itemRect.bottom).toBeLessThanOrEqual(downButton.getBoundingClientRect().top + 1);
	});

	describe("mouse press on an item", () => {
		async function pressItem(testId: string) {
			await render(SelectScrollButtonsTest);
			await page.getByTestId("trigger").click();
			await expectExists(page.getByTestId("content"));
			await sleep(100);
			const rect = page.getByTestId(testId).element().getBoundingClientRect();
			const point = {
				clientX: rect.left + rect.width / 2,
				clientY: rect.top + rect.height / 2,
			};
			page.getByTestId(testId).element().dispatchEvent(mousePointer("pointerdown", point));
			return point;
		}

		function mousePointer(type: string, point: { clientX: number; clientY: number }) {
			return new PointerEvent(type, {
				...point,
				bubbles: true,
				cancelable: true,
				pointerType: "mouse",
				isPrimary: true,
				button: 0,
			});
		}

		function itemAt({ clientX, clientY }: { clientX: number; clientY: number }) {
			return document
				.elementFromPoint(clientX, clientY)!
				.closest<HTMLElement>("[role=option]")!;
		}

		it("should not select an item when a press on the scroll down button ends on it after the button unmounts", async () => {
			await render(SelectScrollButtonsTest);
			await page.getByTestId("trigger").click();
			await expectExists(page.getByTestId("content"));
			await sleep(100);
			const downButton = page.getByTestId("scroll-down-button").element();
			const rect = downButton.getBoundingClientRect();
			const point = {
				clientX: rect.left + rect.width / 2,
				clientY: rect.top + rect.height / 2,
			};
			downButton.dispatchEvent(mousePointer("pointerdown", point));

			// the list reaches its end and the button unmounts under the pointer
			const viewport = page.getByTestId("viewport").element() as HTMLElement;
			viewport.scrollTop = viewport.scrollHeight;
			await expectNotExists(page.getByTestId("scroll-down-button"));
			await sleep(100);

			itemAt(point).dispatchEvent(mousePointer("pointerup", point));
			await expectExists(page.getByTestId("content"));
			await expect.element(page.getByTestId("trigger")).toMatchTextContent(/^Open Listbox$/);
		});

		it("should select the pressed item when the list scrolls under a still pointer", async () => {
			const point = await pressItem("item-3");
			const viewport = page.getByTestId("viewport").element() as HTMLElement;
			viewport.dispatchEvent(new WheelEvent("wheel", { deltaY: 60, bubbles: true }));
			viewport.scrollTop = 60;
			await expectExists(page.getByTestId("scroll-up-button"));
			await sleep(100);

			const released = itemAt(point);
			expect(released.dataset.testid).not.toBe("item-3");
			released.dispatchEvent(mousePointer("pointerup", point));
			await expect.element(page.getByTestId("trigger")).toMatchTextContent(/^3$/);
		});

		it("should select the item the pointer was moved to before release", async () => {
			const from = await pressItem("item-1");
			const rect = page.getByTestId("item-2").element().getBoundingClientRect();
			const to = { clientX: from.clientX, clientY: rect.top + rect.height / 2 };
			itemAt(to).dispatchEvent(mousePointer("pointerup", to));
			await expect.element(page.getByTestId("trigger")).toMatchTextContent(/^2$/);
		});

		it("should not reuse a press that was released off an item", async () => {
			// press item-3, release off any item: that press is over
			const point = await pressItem("item-3");
			const content = page.getByTestId("content").element() as HTMLElement;
			content.dispatchEvent(mousePointer("pointerup", point));
			const viewport = page.getByTestId("viewport").element() as HTMLElement;
			viewport.dispatchEvent(new WheelEvent("wheel", { deltaY: 60, bubbles: true }));
			viewport.scrollTop = 60;
			await expectExists(page.getByTestId("scroll-up-button"));
			await sleep(100);
			// a new press that starts off any item and is released on one at the same point
			content.dispatchEvent(mousePointer("pointerdown", point));
			const released = itemAt(point);
			expect(released.dataset.testid).not.toBe("item-3");
			released.dispatchEvent(mousePointer("pointerup", point));
			await expect
				.element(page.getByTestId("trigger"))
				.toMatchTextContent(released.dataset.testid!.replace("item-", ""));
		});
	});

	it("should highlight the selected item on reopen when its value is an empty string", async () => {
		const items: Item[] = [
			{ value: "1", label: "A" },
			{ value: "2", label: "B" },
			{ value: "", label: "All" },
		];
		const t = await setupSingle({ value: "1" }, items);
		(t.trigger.element() as HTMLElement).focus();

		await userEvent.keyboard(kbd.ENTER);
		await expectHighlighted(page.getByTestId("1"));
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(page.getByTestId("empty"));
		await userEvent.keyboard(kbd.ENTER);
		await expectNotExists(t.getContent());

		await userEvent.keyboard(kbd.ENTER);
		await expectExists(t.getContent());
		await expectSelected(page.getByTestId("empty"));
		await expectHighlighted(page.getByTestId("empty"));
		await expectNotHighlighted(page.getByTestId("1"));
	});

	it.each(["right", "middle"] as const)(
		"should not select an item on a %s click",
		async (button) => {
			const onValueChange = vi.fn();
			const t = await openSingle({ onValueChange });
			await page.getByTestId("1").click({ button });
			expect(onValueChange).not.toHaveBeenCalled();
			await expectExists(t.getContent());
		}
	);
});

////////////////////////////////////
// MULTIPLE
////////////////////////////////////
describe("select - multiple", () => {
	beforeEach(() => {
		vi.resetAllMocks();
	});

	it("should open on click", async () => {
		await openMultiple();
	});

	it.each(OPEN_KEYS)("should open on %s keydown", async (key) => {
		await openMultiple({}, key);
	});

	it("should expose the trigger as a combobox controlling the mounted listbox", async () => {
		const t = await setupMultiple({ contentProps: { id: "select-listbox" } });
		await expectTriggerControlsListbox(t.trigger, "select-listbox");
	});

	it("should select item with the enter key", async () => {
		const mockFn = vi.fn();
		const t = await openMultiple({
			onSelectedLabelChange: mockFn,
		});
		(t.trigger.element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ARROW_DOWN);
		mockFn.mockClear();
		await userEvent.keyboard(kbd.ENTER);
		expect(mockFn).toHaveBeenCalledWith("A");
	});

	it("should have the placeholder attribute when empty and not when not empty", async () => {
		const mockFn = vi.fn();
		const t = await openMultiple({
			onSelectedLabelChange: mockFn,
		});
		(t.trigger.element() as HTMLElement).focus();
		await expect.element(t.trigger).toHaveAttribute("data-placeholder");
		await userEvent.keyboard(kbd.ARROW_DOWN);
		mockFn.mockClear();
		await userEvent.keyboard(kbd.ENTER);
		expect(mockFn).toHaveBeenCalledWith("A");
		await expect.element(t.trigger).not.toHaveAttribute("data-placeholder");
	});

	it("should render a hidden input for each value in the `value` array, each with the same `name` prop", async () => {
		const t = await setupMultiple({ value: ["a", "b"] });
		const hiddenInputs = t.getHiddenInputs();
		expect(hiddenInputs).toHaveLength(2);
		await expect.element(hiddenInputs[0]).toHaveAttribute("name", "test");
		await expect.element(hiddenInputs[1]).toHaveAttribute("name", "test");
	});

	it("should sync the value prop to the hidden inputs", async () => {
		const t = await setupMultiple({ value: ["a", "b"] });
		const hiddenInputs = t.getHiddenInputs();
		expect(hiddenInputs).toHaveLength(2);
		await expect.element(hiddenInputs[0]).toHaveValue("a");
		await expect.element(hiddenInputs[1]).toHaveValue("b");
	});

	it("should keep the hidden inputs in sync with the value after a form reset", async () => {
		const t = await setupMultiple({ value: ["a", "b"] });
		const form = page.getByTestId("form").element() as HTMLFormElement;
		form.reset();
		await new Promise((r) => requestAnimationFrame(r));

		expect(new FormData(form).getAll("test")).toEqual(["a", "b"]);
		const hiddenInputs = t.getHiddenInputs();
		await expect.element(hiddenInputs[0]).toHaveValue("a");
		await expect.element(hiddenInputs[1]).toHaveValue("b");
	});

	it("should sync the required prop to the hidden inputs", async () => {
		const t = await setupMultiple({ required: true, value: ["a", "b"] });
		const hiddenInputs = t.getHiddenInputs();
		expect(hiddenInputs).toHaveLength(2);

		for (const hiddenInput of hiddenInputs) {
			await expect.element(hiddenInput).toHaveAttribute("required");
		}
	});

	it("should sync the disabled prop to the hidden inputs", async () => {
		const t = await setupMultiple({ disabled: true, value: ["a", "b"] });
		const hiddenInputs = t.getHiddenInputs();
		expect(hiddenInputs).toHaveLength(2);

		for (const hiddenInput of hiddenInputs) {
			await expect.element(hiddenInput).toHaveAttribute("disabled");
		}
	});

	it("should close on escape keydown", async () => {
		const t = await openMultiple();
		await userEvent.keyboard(kbd.ESCAPE);
		await expectNotExists(t.getContent());
	});

	it("should close on outside click", async () => {
		const t = await openMultiple();
		await t.outside.click({ force: true });
		await expectNotExists(t.getContent());
	});

	it("should portal to the body by default", async () => {
		const t = await openMultiple();
		expect(t.content.element().parentElement?.parentElement).toBe(document.body);
	});

	it("should portal to a custom element if specified", async () => {
		const t = await openMultiple({
			portalProps: { to: "#portal-target" },
		});
		const portalTarget = page.getByTestId("portal-target").element();
		expect(t.content.element().parentElement?.parentElement).toBe(portalTarget);
	});

	it("should not portal if `disabled` is passed as portal prop", async () => {
		const t = await openMultiple({ portalProps: { disabled: true } });
		const form = page.getByTestId("form").element();
		expect(t.content.element().parentElement?.parentElement).toBe(form);
	});

	it("should respect binding the `open` prop", async () => {
		const t = await openMultiple();
		await expect.element(t.openBinding).toMatchTextContent("true");
		await userEvent.keyboard(kbd.ESCAPE);
		await expectNotExists(t.getContent());
		await expect.element(t.openBinding).toMatchTextContent("false");
		await t.openBinding.click();
		await expect.element(t.openBinding).toMatchTextContent("true");
		await expectExists(t.getContent());
	});

	it("should respect binding the `value` prop", async () => {
		const t = await openMultiple({ value: ["1", "2"] });
		await expect.element(t.valueBinding).toMatchTextContent("1,2");
		await t.valueBinding.click();
		await expect.element(t.valueBinding).toMatchTextContent("empty");
	});

	it("should select items when clicked", async () => {
		const t = await openMultiple();
		const [_, item] = getItems(page.getByTestId);
		await expectNotExists(page.getByTestId("1-indicator"));
		await item.click();
		await expect.element(t.trigger).toMatchTextContent("A");
		expect(t.getHiddenInputs()).toHaveLength(1);
		await expect.element(t.getHiddenInputs()[0]).toHaveValue("1");

		await expectSelected(item);
		await expectExists(page.getByTestId("1-indicator"));
	});

	it("should navigate through the items using the keyboard (loop = false)", async () => {
		await openMultiple({});

		const [item0, item1, item2, item3, item4] = getItems(page.getByTestId);

		await expectHighlighted(item0);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item2);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item3);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item4);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item4);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item3);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item2);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item0);
	});
	it("should navigate through the items using the keyboard (loop = true)", async () => {
		await openSingle({
			loop: true,
		});

		const [item0, item1, item2, item3, item4] = getItems(page.getByTestId);

		await expectHighlighted(item0);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item2);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item3);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item4);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		expectNotHighlighted(item4);
		await expectHighlighted(item0);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item4);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item3);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item2);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item0);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item4);
	});

	it("should allow items to be selected using the keyboard", async () => {
		const t = await openMultiple({});

		const [item0, item1, item2, item3, item4] = getItems(page.getByTestId);

		await expectHighlighted(item0);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item2);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item3);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item4);
		await userEvent.keyboard(kbd.ENTER);
		await expect.element(t.trigger).toMatchTextContent("D");
		const hiddenInputs = t.getHiddenInputs();
		expect(hiddenInputs).toHaveLength(1);
		await expectSelected(item4);
		await expectNotSelected([item0, item1, item2, item3]);
	});

	it("should allow multiple items to be selected using the keyboard", async () => {
		const t = await openMultiple({});

		const [item0, item1, item2, item3, item4] = getItems(page.getByTestId);

		await userEvent.keyboard(kbd.ARROW_DOWN);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await userEvent.keyboard(kbd.ENTER);
		await expect.element(t.trigger).toMatchTextContent("D");
		const hiddenInputs = t.getHiddenInputs();
		expect(hiddenInputs).toHaveLength(1);
		await expect.element(hiddenInputs[0]).toHaveValue("4");
		await expectSelected(item4);
		await expectNotSelected([item0, item1, item2, item3]);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item3);
		await userEvent.keyboard(kbd.ENTER);
		await expectSelected([item4, item3]);
		await expectNotSelected([item0, item1, item2]);
	});

	it("should toggle a highlighted item with a single space keypress", async () => {
		const t = await openMultiple({}, kbd.SPACE);
		const [item0, item1] = getItems(page.getByTestId);

		await expectHighlighted(item0);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item1);

		await userEvent.keyboard(kbd.SPACE);
		await expect.element(t.trigger).toMatchTextContent("A");
		await expectSelected(item1);

		await userEvent.keyboard(kbd.SPACE);
		await expect.element(t.trigger).toMatchTextContent("Open combobox");
		await expectNotSelected(item1);
	});

	it("should apply the `data-highlighted` attribute on mouseover", async () => {
		await openMultiple({});
		const [item1, item2] = getItems(page.getByTestId);
		await item1.hover();
		await expectHighlighted(item1);
		await item2.hover();
		await expectHighlighted(item2);
		await expectNotHighlighted(item1);
	});

	it("should select a default item when provided", async () => {
		const t = await openMultiple({
			value: ["2"],
		});
		await expect.element(page.getByTestId("2-indicator")).not.toBeNull();
		await expect.element(t.trigger).toMatchTextContent("B");

		await expect.element(t.getHiddenInputs()[0]).toHaveValue("2");
		const [_, __, item2] = getItems(page.getByTestId);
		await expectSelected(item2);
	});

	it("should submit an array with a single empty string when the user submits the form without selecting any items", async () => {
		let submittedValues: string[] | undefined;
		const t = await setupMultiple({
			onFormSubmit: (fd: FormData) => {
				submittedValues = fd.getAll("themes") as string[];
			},
			name: "themes",
		});

		await t.submit.click();
		expect(submittedValues).toHaveLength(1);
		expect(submittedValues![0]).toBe("");
	});

	it("should not open when disabled on touch devices", async () => {
		const t = await setupMultiple({ disabled: true });

		// simulate touch pointerup event (which is what touch devices use)
		const touchEvent = new PointerEvent("pointerup", {
			pointerType: "touch",
		});
		t.trigger.element().dispatchEvent(touchEvent);

		await expectNotExists(t.getContent());
	});

	it("should not open when disabled on mouse/pointer devices", async () => {
		const t = await setupMultiple({ disabled: true });

		await t.trigger.click({ force: true });

		await expectNotExists(t.getContent());
	});

	it("should not submit an array with a single empty string when the `name` prop is passed but no items are selected", async () => {
		let submittedValues: string[] | undefined;
		const t = await setupMultiple({
			onFormSubmit: (fd: FormData) => {
				submittedValues = fd.getAll("themes") as string[];
			},
		});
		await t.submit.click();
		expect(submittedValues).toHaveLength(0);
	});

	it("should highlight the selected item on open when its value is an empty string", async () => {
		const t = await setupMultiple({ value: [""] }, [
			{ value: "1", label: "A" },
			{ value: "", label: "All" },
		]);
		(t.trigger.element() as HTMLElement).focus();

		await userEvent.keyboard(kbd.ENTER);
		await expectExists(t.getContent());
		await expectHighlighted(page.getByTestId("empty"));
		await expectNotHighlighted(page.getByTestId("1"));
	});
});

describe("select - value", () => {
	it("should expose child snippet props in single mode and update when setValue is called", async () => {
		const t = await setupValueChildSingle({ name: "theme", placeholder: "Pick a theme" });

		await expect.element(t.selectionType).toMatchTextContent("single");
		await expect.element(t.selectionValue).toMatchTextContent("none");
		await expect.element(t.selectionLabel).toMatchTextContent("Pick a theme");
		await expect.element(t.selectionDisabled).toMatchTextContent("false");
		await expect.element(t.valueNode).toHaveAttribute("data-select-value");
		await expect.element(t.valueNode).toHaveAttribute("data-placeholder");

		await t.setValueButton.click();

		await expect.element(t.selectionValue).toMatchTextContent("2");
		await expect.element(t.selectionLabel).toMatchTextContent("B");
		await expect.element(t.valueNode).not.toHaveAttribute("data-placeholder");

		const hiddenInput = t.getHiddenInput();
		expect(hiddenInput).not.toBeNull();
		await expect.element(hiddenInput!).toHaveValue("2");

		await t.trigger.click();
		await expectExists(t.getContent());
		await expectSelected(page.getByTestId("2"));
	});

	it("should expose children snippet props in multiple mode and update when setValue is called", async () => {
		const t = await setupValueChildrenMultiple({ name: "themes", placeholder: "Pick themes" });

		await expect.element(t.selectionType).toMatchTextContent("multiple");
		await expect.element(t.selectionValues).toMatchTextContent("none");
		await expect.element(t.selectionLabel).toMatchTextContent("Pick themes");
		await expect.element(t.selectionDisabled).toMatchTextContent("false");

		await t.setValuesButton.click();

		await expect.element(t.selectionValues).toMatchTextContent("1,3");
		await expect.element(t.selectionLabel).toMatchTextContent("A, C");
		const hiddenInputs = t.getHiddenInputs();
		expect(hiddenInputs).toHaveLength(2);
		await expect.element(hiddenInputs[0]).toHaveValue("1");
		await expect.element(hiddenInputs[1]).toHaveValue("3");

		await t.trigger.click();
		await expectExists(t.getContent());
		await expectSelected([page.getByTestId("1"), page.getByTestId("3")]);
	});

	it("should keep selection labels after the menu closes in multiple mode", async () => {
		await render(SelectValueLabelPersistTest);
		const trigger = page.getByTestId("trigger");
		const selectionLabel = page.getByTestId("selection-label");
		const selectionValues = page.getByTestId("selection-values");
		const item1 = page.getByTestId("1");
		const item2 = page.getByTestId("2");

		await trigger.click();
		await expectExists(page.getByTestId("content"));
		await item1.click();
		await expect.element(selectionValues).toMatchTextContent("1");
		await expect.element(selectionLabel).toMatchTextContent("A");
		await item2.click();
		await expect.element(selectionValues).toMatchTextContent("1,2");
		await expect.element(selectionLabel).toMatchTextContent("A, B");

		await userEvent.keyboard(kbd.ESCAPE);
		await expectNotExists(page.getByTestId("content"));
		await expect.element(selectionLabel).toMatchTextContent("A, B");
	});

	it("should resolve labels for values set programmatically while open in multiple mode", async () => {
		await render(SelectValueLabelPersistTest);
		const trigger = page.getByTestId("trigger");
		const selectionLabel = page.getByTestId("selection-label");
		const selectionValues = page.getByTestId("selection-values");
		const setValues2 = page.getByTestId("set-values-2");

		await trigger.click();
		await expectExists(page.getByTestId("content"));
		await setValues2.click();

		await expect.element(selectionValues).toMatchTextContent("2");
		await expect.element(selectionLabel).toMatchTextContent("B");
		await expectExists(page.getByTestId("content"));
	});

	it("should update cached labels while a selected item label changes", async () => {
		await render(SelectValueLabelPersistTest);
		const trigger = page.getByTestId("trigger");
		const selectionLabel = page.getByTestId("selection-label");
		const item1 = page.getByTestId("1");
		const updateLabel = page.getByTestId("update-label-1");

		await trigger.click();
		await item1.click();
		await expect.element(selectionLabel).toMatchTextContent("A");

		await updateLabel.click();
		await expect.element(item1).toMatchTextContent("A updated");
		await expect.element(selectionLabel).toMatchTextContent("A updated");
	});

	it("should fall back to item text when selected item label is empty", async () => {
		await render(SelectValueLabelPersistTest);
		const trigger = page.getByTestId("trigger");
		const selectionLabel = page.getByTestId("selection-label");
		const selectionValues = page.getByTestId("selection-values");
		const emptyLabelItem = page.getByTestId("empty-label");

		await trigger.click();
		await emptyLabelItem.click();

		await expect.element(selectionValues).toMatchTextContent("empty-label");
		await expect.element(selectionLabel).toMatchTextContent("Visible fallback");

		await userEvent.keyboard(kbd.ESCAPE);
		await expectNotExists(page.getByTestId("content"));
		await expect.element(selectionLabel).toMatchTextContent("Visible fallback");
	});

	it("should prune cached labels when multiple values are replaced", async () => {
		await render(SelectValueLabelPersistTest);
		const trigger = page.getByTestId("trigger");
		const selectionLabel = page.getByTestId("selection-label");
		const selectionValues = page.getByTestId("selection-values");
		const item1 = page.getByTestId("1");
		const item2 = page.getByTestId("2");
		const setValues1 = page.getByTestId("set-values-1");
		const setValues2 = page.getByTestId("set-values-2");
		const updateLabel = page.getByTestId("update-label-1");

		await trigger.click();
		await item1.click();
		await item2.click();
		await expect.element(selectionValues).toMatchTextContent("1,2");
		await expect.element(selectionLabel).toMatchTextContent("A, B");

		await setValues2.click();
		await expect.element(selectionValues).toMatchTextContent("2");
		await expect.element(selectionLabel).toMatchTextContent("B");

		await updateLabel.click();
		await setValues1.click();
		await expect.element(selectionValues).toMatchTextContent("1");
		await expect.element(selectionLabel).toMatchTextContent("A updated");
	});

	it("should keep selection labels after the menu closes in single mode", async () => {
		await render(SelectValueLabelPersistSingleTest);
		const trigger = page.getByTestId("trigger");
		const selectionLabel = page.getByTestId("selection-label");
		const selectionValue = page.getByTestId("selection-value");
		const item1 = page.getByTestId("1");

		await trigger.click();
		await expectExists(page.getByTestId("content"));
		await item1.click();

		await expectNotExists(page.getByTestId("content"));
		await expect.element(selectionValue).toMatchTextContent("1");
		await expect.element(selectionLabel).toMatchTextContent("A");
	});

	it("should resolve labels for values set programmatically while open in single mode", async () => {
		await render(SelectValueLabelPersistSingleTest);
		const trigger = page.getByTestId("trigger");
		const selectionLabel = page.getByTestId("selection-label");
		const selectionValue = page.getByTestId("selection-value");
		const setValue2 = page.getByTestId("set-value-2");

		await trigger.click();
		await expectExists(page.getByTestId("content"));
		await setValue2.click();

		await expect.element(selectionValue).toMatchTextContent("2");
		await expect.element(selectionLabel).toMatchTextContent("B");
		await expectExists(page.getByTestId("content"));
	});

	it("should resolve labels from force-mounted items without opening", async () => {
		await render(SelectValueLabelPersistSingleTest, { value: "2", forceMount: true });
		await expect.element(page.getByTestId("selection-label")).toMatchTextContent("B");
	});

	it("should pass disabled state to value snippets so consumers can block setValue", async () => {
		const t = await setupValueChildSingle({
			name: "theme",
			placeholder: "Pick a theme",
			disabled: true,
		});

		await expect.element(t.selectionDisabled).toMatchTextContent("true");
		await t.setValueButton.click();
		await expect.element(t.selectionValue).toMatchTextContent("none");
		await expect.element(t.selectionLabel).toMatchTextContent("Pick a theme");

		const hiddenInput = t.getHiddenInput();
		expect(hiddenInput).not.toBeNull();
		await expect.element(hiddenInput!).toHaveValue("");
	});
});

////////////////////////////////////
// ITEM-ALIGNED
////////////////////////////////////
describe("select - item-aligned", () => {
	const alignedItems: Item[] = [
		{ value: "1", label: "Apple" },
		{ value: "2", label: "Banana" },
		{ value: "3", label: "Cherry" },
		{ value: "4", label: "Date" },
		{ value: "5", label: "Elderberry" },
	];

	async function setupAligned(
		props: Partial<SelectItemAlignedTestProps> = {},
		items: Item[] = alignedItems
	) {
		await render(SelectItemAlignedTest, { items, ...props } as SelectItemAlignedTestProps);
		return {
			trigger: page.getByTestId("trigger"),
			outside: page.getByTestId("outside"),
			openBinding: page.getByTestId("open-binding"),
			valueBinding: page.getByTestId("value-binding"),
			getContent: () => page.getByTestId("content"),
			viewport: page.getByTestId("viewport"),
			// generateTestId(value) returns the value itself (no prefix)
			getItem: (value: string) => page.getByTestId(value),
		};
	}

	async function openAligned(
		props: Partial<SelectItemAlignedTestProps> = {},
		items: Item[] = alignedItems
	) {
		const t = await setupAligned(props, items);
		await expectNotExists(t.getContent());
		await t.trigger.click();
		await expectExists(t.getContent());
		await waitForDismissibleLayer(t.getContent());
		return t;
	}

	async function waitForPositionedWrapper() {
		return await vi.waitFor(() => {
			const el = document.querySelector<HTMLElement>("[data-select-content-wrapper]");
			if (!el?.style.height || !el.style.top) throw new Error("wrapper not positioned yet");
			return el;
		});
	}

	it.each(["touch", "pen"])(
		"should open and select on completed %s clicks",
		async (pointerType) => {
			const onValueChange = vi.fn();
			const t = await setupAligned({ value: "2", onValueChange });
			const trigger = t.trigger.element();
			const pointer = (type: string) =>
				new PointerEvent(type, { pointerType, bubbles: true, cancelable: true });
			expect(trigger.dispatchEvent(pointer("pointerdown"))).toBe(true);
			await expectNotExists(t.getContent());
			trigger.dispatchEvent(pointer("pointerup"));
			await expectNotExists(t.getContent());
			trigger.dispatchEvent(new MouseEvent("click", { bubbles: true }));
			await expectExists(t.getContent());
			await waitForDismissibleLayer(t.getContent());
			expect(onValueChange).not.toHaveBeenCalled();

			const item = t.getItem("3").element();
			expect(item.dispatchEvent(pointer("pointerdown"))).toBe(true);
			item.dispatchEvent(pointer("pointerup"));
			expect(onValueChange).not.toHaveBeenCalled();
			await expect.element(t.openBinding).toMatchTextContent("true");
			item.dispatchEvent(new MouseEvent("click", { bubbles: true }));
			await expect.element(t.valueBinding).toMatchTextContent("3");
			await expectNotExists(t.getContent());
			expect(onValueChange).toHaveBeenCalledExactlyOnceWith("3");
		}
	);

	it("should not open from a cancelled touch gesture on the trigger", async () => {
		const t = await setupAligned();
		const trigger = t.trigger.element();
		for (const type of ["pointerdown", "pointermove", "pointercancel", "pointerup"]) {
			trigger.dispatchEvent(new PointerEvent(type, { pointerType: "touch", bubbles: true }));
		}
		await expectNotExists(t.getContent());
	});

	it("should not select or dismiss when a touch scroll ends outside the content", async () => {
		const t = await setupAligned({ value: "2" });
		const trigger = t.trigger.element();
		for (const type of ["pointerdown", "pointerup"]) {
			trigger.dispatchEvent(new PointerEvent(type, { pointerType: "touch", bubbles: true }));
		}
		trigger.dispatchEvent(new MouseEvent("click", { bubbles: true }));
		await expectExists(t.getContent());
		await waitForDismissibleLayer(t.getContent());
		const item = t.getItem("3").element();
		item.dispatchEvent(
			new PointerEvent("pointerdown", { pointerType: "touch", bubbles: true })
		);
		document.dispatchEvent(
			new PointerEvent("pointermove", { pointerType: "touch", clientY: 200, bubbles: true })
		);
		item.dispatchEvent(
			new PointerEvent("pointercancel", { pointerType: "touch", bubbles: true })
		);
		t.outside
			.element()
			.dispatchEvent(
				new PointerEvent("pointerup", { pointerType: "touch", clientY: 200, bubbles: true })
			);
		await expect.element(t.openBinding).toMatchTextContent("true");
		await expect.element(t.valueBinding).toMatchTextContent("2");
	});

	it("should remain open on mobile toolbar resize but close on orientation change", async () => {
		const matchMedia = window.matchMedia.bind(window);
		const mediaSpy = vi
			.spyOn(window, "matchMedia")
			.mockImplementation((query) =>
				query === "(pointer: coarse)"
					? { ...matchMedia(query), matches: true }
					: matchMedia(query)
			);
		const originalWidth = window.innerWidth;
		try {
			const t = await openAligned();
			window.dispatchEvent(new Event("resize"));
			await expect.element(t.openBinding).toMatchTextContent("true");
			vi.stubGlobal("innerWidth", originalWidth + 100);
			window.dispatchEvent(new Event("resize"));
			await expectNotExists(t.getContent());
		} finally {
			vi.unstubAllGlobals();
			mediaSpy.mockRestore();
		}
	});

	it("should open on click", async () => {
		await openAligned();
	});

	it.each([kbd.ARROW_DOWN, kbd.ARROW_UP])("should open on %s keydown", async (key) => {
		const t = await setupAligned();
		await expectNotExists(t.getContent());
		(t.trigger.element() as HTMLElement).focus();
		await userEvent.keyboard(key);
		await expectExists(t.getContent());
	});

	it("should close on escape keydown", async () => {
		const t = await openAligned();
		await userEvent.keyboard(kbd.ESCAPE);
		await expectNotExists(t.getContent());
	});

	it("should close on outside click", async () => {
		const t = await openAligned();
		await t.outside.click();
		await expectNotExists(t.getContent());
	});

	it("should respect escapeKeydownBehavior in item-aligned mode", async () => {
		const t = await openAligned({ contentProps: { escapeKeydownBehavior: "ignore" } });
		await userEvent.keyboard(kbd.ESCAPE);
		await expectExists(t.getContent());
		await expect.element(t.openBinding).toMatchTextContent("true");
	});

	it("should respect interactOutsideBehavior in item-aligned mode", async () => {
		const t = await openAligned({ contentProps: { interactOutsideBehavior: "ignore" } });
		await t.outside.click();
		await expectExists(t.getContent());
		await expect.element(t.openBinding).toMatchTextContent("true");
	});

	it("should forceMount item-aligned content and only lock scrolling while open", async () => {
		const t = await setupAligned({ contentProps: { forceMount: true, preventScroll: true } });
		await expectExists(t.getContent());
		await expect.element(t.getContent()).toHaveAttribute("data-state", "closed");
		expect(document.body.style.overflow).not.toBe("hidden");
		(t.trigger.element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expect.element(t.getContent()).toHaveAttribute("data-state", "open");
		await waitForDismissibleLayer(t.getContent());
		await vi.waitFor(() => expect(document.body.style.overflow).toBe("hidden"));
		await userEvent.keyboard(kbd.ESCAPE);
		await expect.element(t.getContent()).toHaveAttribute("data-state", "closed");
		await vi.waitFor(() => expect(document.body.style.overflow).not.toBe("hidden"));
	});

	it("should select an item on click", async () => {
		const t = await openAligned();
		await t.getItem("2").click();
		await expectNotExists(t.getContent());
		await expect.element(t.valueBinding).toMatchTextContent("2");
	});

	it("should support keyboard navigation and selection", async () => {
		const t = await openAligned();
		(t.trigger.element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await userEvent.keyboard(kbd.ENTER);
		await expectNotExists(t.getContent());
		// some item was selected
		await expect.element(t.valueBinding).not.toMatchTextContent("empty");
	});

	it("should highlight the pre-selected item on open", async () => {
		const t = await openAligned({ value: "2" });
		await expectHighlighted(t.getItem("2"));
	});

	it("should position against the first item when no value is selected", async () => {
		const t = await openAligned();
		await waitForPositionedWrapper();

		const triggerRect = (t.trigger.element() as HTMLElement).getBoundingClientRect();
		const itemRect = (t.getItem("1").element() as HTMLElement).getBoundingClientRect();
		const triggerMiddle = triggerRect.top + triggerRect.height / 2;
		const itemMiddle = itemRect.top + itemRect.height / 2;

		expect(Math.abs(itemMiddle - triggerMiddle)).toBeLessThanOrEqual(1);
		await expectHighlighted(t.getItem("1"));
	});

	it("should align the selected item middle to the trigger middle", async () => {
		const t = await openAligned({ value: "3" });
		await waitForPositionedWrapper();

		const triggerRect = (t.trigger.element() as HTMLElement).getBoundingClientRect();
		const itemRect = (t.getItem("3").element() as HTMLElement).getBoundingClientRect();
		const triggerMiddle = triggerRect.top + triggerRect.height / 2;
		const itemMiddle = itemRect.top + itemRect.height / 2;

		expect(Math.abs(itemMiddle - triggerMiddle)).toBeLessThanOrEqual(1);
	});

	it.each(["1", "40", "80"])(
		"should keep selected item %s under the trigger when scroll buttons mount",
		async (value) => {
			const items = Array.from({ length: 80 }, (_, index) => ({
				value: String(index + 1),
				label: `Item ${index + 1}`,
			}));
			const t = await setupAligned({ value, scrollButtons: true }, items);
			(t.trigger.element() as HTMLElement).style.marginTop = "250px";
			await t.trigger.click();
			await waitForDismissibleLayer(t.getContent());
			await waitForPositionedWrapper();
			await vi.waitFor(() => {
				const triggerRect = t.trigger.element().getBoundingClientRect();
				const itemRect = t.getItem(value).element().getBoundingClientRect();
				const x = triggerRect.left + triggerRect.width / 2;
				const y = triggerRect.top + triggerRect.height / 2;
				expect(Math.abs(itemRect.top + itemRect.height / 2 - y)).toBeLessThanOrEqual(1);
				expect(t.getItem(value).element().contains(document.elementFromPoint(x, y))).toBe(
					true
				);
			});
		}
	);

	it("should scroll a long item-aligned viewport to the selected item", async () => {
		const manyItems = Array.from({ length: 80 }, (_, index) => ({
			value: String(index + 1),
			label: `Item ${index + 1}`,
		}));
		const t = await openAligned({ value: "75" }, manyItems);
		await waitForPositionedWrapper();

		const viewportEl = t.viewport.element() as HTMLElement;
		const itemRect = (t.getItem("75").element() as HTMLElement).getBoundingClientRect();
		const viewportRect = viewportEl.getBoundingClientRect();

		expect(viewportEl.scrollTop).toBeGreaterThan(0);
		expect(itemRect.top).toBeGreaterThanOrEqual(viewportRect.top - 1);
		expect(itemRect.bottom).toBeLessThanOrEqual(viewportRect.bottom + 1);
		await expectHighlighted(t.getItem("75"));
	});

	it("should keep item-aligned portal size stable while scrolling the viewport", async () => {
		const manyItems = Array.from({ length: 80 }, (_, index) => ({
			value: String(index + 1),
			label: `Item ${index + 1}`,
		}));
		const t = await openAligned({ value: "20" }, manyItems);
		const wrapper = await waitForPositionedWrapper();
		const viewportEl = t.viewport.element() as HTMLElement;
		const initialWrapperHeight = wrapper.getBoundingClientRect().height;
		const initialViewportHeight = viewportEl.getBoundingClientRect().height;

		for (const scrollTop of [80, 220, 420]) {
			viewportEl.scrollTop = scrollTop;
			viewportEl.dispatchEvent(new Event("scroll", { bubbles: true }));
			await nextFrame();
		}

		expect(
			Math.abs(wrapper.getBoundingClientRect().height - initialWrapperHeight)
		).toBeLessThanOrEqual(1);
		expect(
			Math.abs(viewportEl.getBoundingClientRect().height - initialViewportHeight)
		).toBeLessThanOrEqual(1);
	});

	it("should match portal width to the trigger width", async () => {
		// Need a pre-selected value so #position() has a selectedItemNode to align against.
		const t = await openAligned({ value: "2" });
		const triggerEl = t.trigger.element() as HTMLElement;
		const triggerWidth = triggerEl.getBoundingClientRect().width;
		const wrapper = await waitForPositionedWrapper();
		const wrapperWidth = parseFloat(wrapper.style.width);
		expect(Math.abs(wrapperWidth - triggerWidth)).toBeLessThanOrEqual(1);
	});

	it("should prevent immediate re-selection when pointer barely moves after trigger click", async () => {
		const t = await openAligned({ value: "1" });
		// Menu is open with item-1 pre-selected. The content is positioned so the
		// selected item overlaps the trigger. Simulate a quick pointerup at the same
		// location (≤10px delta) — the 10px threshold guard should preventDefault,
		// blocking item selection and keeping the menu open.
		const triggerEl = t.trigger.element() as HTMLElement;
		const rect = triggerEl.getBoundingClientRect();
		const cx = Math.round(rect.left + rect.width / 2);
		const cy = Math.round(rect.top + rect.height / 2);

		// Fire pointerup at the same coords as the click that opened the menu.
		document.dispatchEvent(
			new PointerEvent("pointerup", {
				bubbles: true,
				cancelable: true,
				pointerType: "mouse",
				clientX: cx,
				clientY: cy,
			})
		);

		await nextFrame();
		await nextFrame();

		// Menu should still be open and selected value unchanged
		await expectExists(t.getContent());
		await expect.element(t.valueBinding).toMatchTextContent("1");
	});

	it("should select an item when pointer drags from trigger to item (>10px move)", async () => {
		const t = await setupAligned({ value: "1" });
		const triggerEl = t.trigger.element() as HTMLElement;
		const rect = triggerEl.getBoundingClientRect();
		const cx = Math.round(rect.left + rect.width / 2);
		const cy = Math.round(rect.top + rect.height / 2);

		// Dispatch only pointerdown (not a full click) so the menu opens and the
		// threshold mechanism is armed but hasn't fired yet.
		triggerEl.dispatchEvent(
			new PointerEvent("pointerdown", {
				bubbles: true,
				cancelable: true,
				pointerType: "mouse",
				button: 0,
				clientX: cx,
				clientY: cy,
			})
		);
		await expectExists(t.getContent());
		// Wait for the content $effect to register the document handlers
		await nextFrame();

		// Move pointer more than 10px — threshold allows selection on pointerup
		document.dispatchEvent(
			new PointerEvent("pointermove", {
				bubbles: true,
				pointerType: "mouse",
				clientX: cx,
				clientY: cy + 20,
			})
		);

		// pointerup on item "3" (Cherry). bubbles:true ensures the capture handler
		// on document fires first (delta>10 → no preventDefault), then the item's
		// onpointerup handler fires and calls handleSelect().
		const itemEl = t.getItem("3").element() as HTMLElement;
		itemEl.dispatchEvent(
			new PointerEvent("pointerup", {
				bubbles: true,
				cancelable: true,
				pointerType: "mouse",
				clientX: cx,
				clientY: cy + 20,
			})
		);

		await nextFrame();
		await nextFrame();

		await expect.element(t.valueBinding).toMatchTextContent("3");
	});

	it("should close on resize", async () => {
		const t = await openAligned();

		window.dispatchEvent(new Event("resize"));
		await nextFrame();

		await expectNotExists(t.getContent());
	});

	it("should stay open when the page scrolls with portalled content", async () => {
		const previousMinHeight = document.body.style.minHeight;
		document.body.style.minHeight = "2000px";
		window.scrollTo(0, 0);

		try {
			const t = await openAligned({ value: "2" });

			window.scrollTo(0, 240);
			for (let i = 0; i < 3; i++) {
				await nextFrame();
			}

			await expectExists(t.getContent());
			await expect.element(t.openBinding).toMatchTextContent("true");
		} finally {
			document.body.style.minHeight = previousMinHeight;
			window.scrollTo(0, 0);
		}
	});

	it("should move the item-aligned portal with the trigger on page scroll", async () => {
		const previousMinHeight = document.body.style.minHeight;
		document.body.style.minHeight = "2000px";
		window.scrollTo(0, 0);

		try {
			const t = await openAligned({ contentProps: { preventScroll: false } });
			const wrapper = await waitForPositionedWrapper();
			const initialHeight = parseFloat(wrapper.style.height);

			window.scrollTo(0, 240);

			// The unlocked portal is document-positioned, so it follows page scroll in the
			// same rendering step without waiting for requestAnimationFrame.
			const triggerRect = (t.trigger.element() as HTMLElement).getBoundingClientRect();
			const itemRect = (t.getItem("1").element() as HTMLElement).getBoundingClientRect();
			const triggerMiddle = triggerRect.top + triggerRect.height / 2;
			const itemMiddle = itemRect.top + itemRect.height / 2;

			expect(Math.abs(itemMiddle - triggerMiddle)).toBeLessThanOrEqual(1);
			expect(parseFloat(wrapper.style.height)).toBe(initialHeight);

			await expectExists(t.getContent());
			await expect.element(t.openBinding).toMatchTextContent("true");
		} finally {
			document.body.style.minHeight = previousMinHeight;
			window.scrollTo(0, 0);
		}
	});

	it("should match Radix page scroll locking when preventScroll is enabled", async () => {
		const manyItems = Array.from({ length: 80 }, (_, index) => ({
			value: String(index + 1),
			label: `Item ${index + 1}`,
		}));
		const t = await openAligned(
			{ value: "20", contentProps: { preventScroll: true } },
			manyItems
		);
		const wrapper = await waitForPositionedWrapper();

		await vi.waitFor(() => {
			expect(document.body.style.overflow).toBe("hidden");
		});
		expect(wrapper.style.position).toBe("fixed");

		const viewportEl = t.viewport.element() as HTMLElement;
		const initialViewportScroll = viewportEl.scrollTop;
		viewportEl.scrollTop += 120;
		viewportEl.dispatchEvent(new Event("scroll", { bubbles: true }));
		expect(viewportEl.scrollTop).toBeGreaterThan(initialViewportScroll);

		await userEvent.keyboard(kbd.ESCAPE);
		await expectNotExists(t.getContent());
		await vi.waitFor(() => {
			expect(document.body.style.overflow).not.toBe("hidden");
		});
	});

	it("should not jump viewport scroll when hovering after scrolling item-aligned content", async () => {
		const manyItems = Array.from({ length: 80 }, (_, index) => ({
			value: String(index + 1),
			label: `Item ${index + 1}`,
		}));
		const t = await openAligned({}, manyItems);
		await waitForPositionedWrapper();

		const viewportEl = t.viewport.element() as HTMLElement;
		viewportEl.scrollTop = 420;
		viewportEl.dispatchEvent(new Event("scroll", { bubbles: true }));
		await nextFrame();

		const scrollTopAfterScroll = viewportEl.scrollTop;
		const item30 = t.getItem("30").element() as HTMLElement;
		item30.dispatchEvent(
			new PointerEvent("pointermove", {
				bubbles: true,
				pointerType: "mouse",
			})
		);
		await nextFrame();

		expect(Math.abs(viewportEl.scrollTop - scrollTopAfterScroll)).toBeLessThanOrEqual(1);
		await expectHighlighted(t.getItem("30"));
	});
});

function getItems(getter: typeof page.getByTestId, items = testItems) {
	const itemsArr: ReturnType<typeof page.getByTestId>[] = [];
	for (const item of items) {
		itemsArr.push(getter(getTestId(item)));
	}
	return itemsArr;
}

////////////////////////////////////
// HELPERS
////////////////////////////////////

type MaybeArray<T> = T | T[];
async function expectSelected(node: MaybeArray<ReturnType<typeof page.getByTestId>>) {
	if (Array.isArray(node)) {
		for (const n of node) {
			await expect.element(n).toHaveAttribute("data-selected");
			await expect.element(n).toHaveAttribute("aria-selected", "true");
		}
	} else {
		await expect.element(node).toHaveAttribute("data-selected");
		await expect.element(node).toHaveAttribute("aria-selected", "true");
	}
}

async function expectNotSelected(node: MaybeArray<ReturnType<typeof page.getByTestId>>) {
	if (Array.isArray(node)) {
		for (const n of node) {
			await expect.element(n).not.toHaveAttribute("data-selected");
			await expect.element(n).toHaveAttribute("aria-selected", "false");
		}
	} else {
		await expect.element(node).not.toHaveAttribute("data-selected");
		await expect.element(node).toHaveAttribute("aria-selected", "false");
	}
}

async function expectHighlighted(node: MaybeArray<ReturnType<typeof page.getByTestId>>) {
	if (Array.isArray(node)) {
		for (const n of node) {
			await expect.element(n).toHaveAttribute("data-highlighted");
		}
	} else {
		await expect.element(node).toHaveAttribute("data-highlighted");
	}
}

async function expectTriggerControlsListbox(
	trigger: ReturnType<typeof page.getByTestId>,
	listboxId: string
) {
	await expect.element(trigger).toHaveRole("combobox");
	await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
	await expect.element(trigger).not.toHaveAttribute("aria-controls");

	await trigger.click();
	const listbox = page.getByRole("listbox");
	await expect.element(listbox).toHaveAttribute("id", listboxId);
	await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
	await expect.element(trigger).toHaveAttribute("aria-controls", listboxId);

	await userEvent.keyboard("{Escape}");
	await expect.element(listbox).not.toBeInTheDocument();
	await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
	await expect.element(trigger).not.toHaveAttribute("aria-controls");
}

async function expectNotHighlighted(node: MaybeArray<ReturnType<typeof page.getByTestId>>) {
	if (Array.isArray(node)) {
		for (const n of node) {
			await expect.element(n).not.toHaveAttribute("data-highlighted");
		}
	} else {
		await expect.element(node).not.toHaveAttribute("data-highlighted");
	}
}

it("should not open when the trigger is disabled by an ancestor `fieldset`", async () => {
	await render(SelectFieldsetDisabledTest);
	const trigger = page.getByTestId("trigger");
	await expect.element(trigger).toBeDisabled();

	async function expectClosed() {
		await new Promise((r) => setTimeout(r, 100));
		expect(page.getByTestId("open-binding").element()).toMatchTextContent("false");
		expect(page.getByTestId("content").query()).toBeNull();
	}

	// browsers still dispatch pointer events to disabled form controls
	await trigger.click({ force: true });
	await expectClosed();

	trigger
		.element()
		.dispatchEvent(new PointerEvent("pointerup", { pointerType: "touch", bubbles: true }));
	await expectClosed();
});

describe("Settling content", () => {
	function itemInView(viewport: HTMLElement, item: HTMLElement) {
		const v = viewport.getBoundingClientRect();
		const i = item.getBoundingClientRect();
		return i.top >= v.top - 1 && i.bottom <= v.bottom + 1;
	}

	// a resize observer delivers after layout, before paint; two frames is past that
	function afterResizeDelivery() {
		return new Promise<void>((resolve) =>
			requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
		);
	}

	async function openOnLastItem(scale?: string) {
		await render(SelectSettlingContentTest, { value: "59", scale });
		await page.getByTestId("trigger").click();
		await expectExists(page.getByTestId("content"));
		const viewport = page.getByTestId("viewport").element() as HTMLElement;
		const item = page.getByTestId("item-59").element() as HTMLElement;
		const footer = page.getByTestId("footer").element() as HTMLElement;
		await vi.waitFor(() => expect(itemInView(viewport, item)).toBe(true));
		// the observer's initial notification is behind us before anything resizes
		await afterResizeDelivery();
		return { viewport, item, footer };
	}

	async function growFooter(viewport: HTMLElement, footer: HTMLElement, height: string) {
		const before = viewport.getBoundingClientRect().height;
		footer.style.height = height;
		await vi.waitFor(() =>
			expect(viewport.getBoundingClientRect().height).toBeLessThan(before)
		);
		await afterResizeDelivery();
	}

	it("should keep the highlighted item in view while the content is scaled", async () => {
		// Hold a frame of the opening transition without depending on animation timing.
		const { viewport } = await openOnLastItem("0.92");
		await userEvent.keyboard(kbd.HOME);
		const first = page.getByTestId("item-0").element() as HTMLElement;
		await vi.waitFor(() => expect(itemInView(viewport, first)).toBe(true));
	});

	it("should keep the selected item in view while chrome mounts after the content is positioned", async () => {
		const { viewport, item, footer } = await openOnLastItem();
		// chrome that takes its height only once the content is placed shrinks the
		// viewport under the alignment that just put the selection on screen — twice,
		// so one delayed alignment is not enough
		await growFooter(viewport, footer, "48px");
		await vi.waitFor(() => expect(itemInView(viewport, item)).toBe(true));
		await growFooter(viewport, footer, "96px");
		await vi.waitFor(() => expect(itemInView(viewport, item)).toBe(true));
	});

	it("should stop realigning once the user has scrolled", async () => {
		const { viewport, footer } = await openOnLastItem();
		viewport.dispatchEvent(new WheelEvent("wheel", { bubbles: true, deltaY: -100 }));
		viewport.scrollTop = 0;
		await growFooter(viewport, footer, "48px");
		expect(viewport.scrollTop).toBe(0);
	});
});

describe("select - activation without a pointer press", () => {
	it("should toggle the trigger on a click that no pointer press preceded", async () => {
		const t = await setupSingle();
		(t.trigger.element() as HTMLElement).click();
		await expectExists(t.getContent());
		await expect.element(t.openBinding).toMatchTextContent("true");
		await expect.element(t.trigger).toHaveFocus();
		(t.trigger.element() as HTMLElement).click();
		await expectNotExists(t.getContent());
		await expect.element(t.openBinding).toMatchTextContent("false");
	});

	it("should open on the event sequence of a WebKit accessibility press", async () => {
		const t = await setupSingle();
		const trigger = t.trigger.element() as HTMLElement;
		// focus, mousedown, mouseup and a zero-`detail` click, with no pointer events
		trigger.focus();
		for (const type of ["mousedown", "mouseup", "click"]) {
			trigger.dispatchEvent(
				new MouseEvent(type, { bubbles: true, cancelable: true, detail: 0 })
			);
		}
		await expectExists(t.getContent());
		await expect.element(t.openBinding).toMatchTextContent("true");
	});

	it("should not toggle again on the click that ends a mouse press", async () => {
		const onOpenChange = vi.fn();
		const t = await setupSingle({ onOpenChange });
		await t.trigger.click();
		await expectExists(t.getContent());
		expect(onOpenChange).toHaveBeenCalledTimes(1);
	});

	// Chromium 133 reports 0 for a tap whose pointer events were default-prevented
	it.each([1, 0])("should not toggle again on a tap's click with detail %i", async (detail) => {
		const onOpenChange = vi.fn();
		const t = await setupSingle({ onOpenChange });
		const trigger = t.trigger.element();
		for (const type of ["pointerdown", "pointerup"] as const) {
			trigger.dispatchEvent(
				new PointerEvent(type, {
					bubbles: true,
					cancelable: true,
					pointerType: "touch",
					isPrimary: true,
					button: 0,
					buttons: type === "pointerdown" ? 1 : 0,
				})
			);
		}
		// a touch click can arrive in a later task than the `pointerup` (Chromium on Android)
		await new Promise((resolve) => setTimeout(resolve));
		trigger.dispatchEvent(
			new PointerEvent("click", {
				bubbles: true,
				cancelable: true,
				pointerType: "touch",
				detail,
			})
		);
		await new Promise((resolve) => setTimeout(resolve, 50));
		await expectExists(t.getContent());
		expect(onOpenChange).toHaveBeenCalledTimes(1);
	});

	it.each([kbd.ENTER, kbd.SPACE])(
		"should toggle once when %s is pressed on the trigger",
		async (key) => {
			const onOpenChange = vi.fn();
			const t = await setupSingle({ onOpenChange });
			(t.trigger.element() as HTMLElement).focus();
			await userEvent.keyboard(key);
			await expectExists(t.getContent());
			expect(onOpenChange).toHaveBeenCalledTimes(1);
		}
	);

	it("should stay open when a space is typed during typeahead", async () => {
		const t = await setupSingle({}, [
			{ value: "1", label: "Apple pie" },
			{ value: "2", label: "Apple tart" },
		]);
		(t.trigger.element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ENTER);
		await expectExists(t.getContent());
		await userEvent.keyboard("Apple t");
		await expectHighlighted(page.getByTestId("2"));
		await expectExists(t.getContent());
		await expect.element(t.openBinding).toMatchTextContent("true");
	});

	it("should not toggle on a click without a pointer press when disabled", async () => {
		const onOpenChange = vi.fn();
		// a `div` trigger, which unlike a disabled `<button>` still receives the click
		await render(SelectChildTriggerTest, { onOpenChange, disabled: true });
		(page.getByTestId("trigger").element() as HTMLElement).click();
		await expectNotExists(page.getByTestId("content"));
		expect(onOpenChange).not.toHaveBeenCalled();
	});
});

describe("select - touch presses on an item", () => {
	function press(item: Element, pointerType: "touch" | "mouse") {
		for (const type of ["pointerdown", "pointerup"] as const) {
			item.dispatchEvent(
				new PointerEvent(type, {
					bubbles: true,
					cancelable: true,
					pointerType,
					isPrimary: true,
					button: 0,
					buttons: type === "pointerdown" ? 1 : 0,
				})
			);
		}
	}

	function click(item: Element) {
		item.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
	}

	it("should select on the click that ends a tap", async () => {
		const onValueChange = vi.fn();
		const t = await setupSingle({ onValueChange });
		await t.trigger.click();
		const item = page.getByTestId("1").element();
		press(item, "touch");
		expect(onValueChange).not.toHaveBeenCalled();
		click(item);
		expect(onValueChange).toHaveBeenCalledTimes(1);
		await expect.element(t.valueBinding).toMatchTextContent("1");
	});

	it("should not let the click that ends a tap reach the element behind the item", async () => {
		const onValueChange = vi.fn();
		const t = await setupSingle({ onValueChange });
		await t.trigger.click();
		const item = page.getByTestId("1").element();
		const rect = item.getBoundingClientRect();
		const x = rect.left + rect.width / 2;
		const y = rect.top + rect.height / 2;
		// a button under the item, earlier in the DOM so the content paints over it
		const behind = document.createElement("button");
		behind.style.cssText = `position:fixed;left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px`;
		const onBehindClick = vi.fn();
		behind.addEventListener("click", onBehindClick);
		document.body.prepend(behind);
		try {
			expect(document.elementFromPoint(x, y)).toBe(item);
			press(item, "touch");
			// the browser hit-tests the tap's click after `pointerup` handlers have run
			await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
			click(document.elementFromPoint(x, y)!);
			expect(onBehindClick).not.toHaveBeenCalled();
			expect(onValueChange).toHaveBeenCalledTimes(1);
			await expect.element(t.valueBinding).toMatchTextContent("1");
		} finally {
			behind.remove();
		}
	});

	// a finger that moves on a `touch-action: none` item ends in a `pointerup` with no click
	it("should select once when a tap follows a press that ended without a click", async () => {
		const onValueChange = vi.fn();
		const t = await setupSingle({ onValueChange, allowDeselect: true });
		await t.trigger.click();
		const item = page.getByTestId("1").element();
		press(item, "touch");
		press(item, "touch");
		click(item);
		expect(onValueChange).toHaveBeenCalledTimes(1);
		await expect.element(t.valueBinding).toMatchTextContent("1");
	});

	it("should toggle once when a tap follows a press that ended without a click in a multi select", async () => {
		const onValueChange = vi.fn();
		const t = await setupMultiple({ onValueChange });
		await t.trigger.click();
		const item = page.getByTestId("1").element();
		press(item, "touch");
		press(item, "touch");
		click(item);
		expect(onValueChange).toHaveBeenCalledTimes(1);
		await expect.element(t.valueBinding).toMatchTextContent("1");
	});

	it("should select once when a mouse press follows a touch that ended without a click", async () => {
		const onValueChange = vi.fn();
		const t = await setupSingle({ onValueChange, allowDeselect: true });
		await t.trigger.click();
		const item = page.getByTestId("1").element();
		press(item, "touch");
		press(item, "mouse");
		click(item);
		expect(onValueChange).toHaveBeenCalledTimes(1);
		await expect.element(t.valueBinding).toMatchTextContent("1");
	});
});

describe("select - typeahead on the closed trigger", () => {
	const typeaheadItems: Item[] = [
		{ value: "apple", label: "Apple" },
		{ value: "banana", label: "Banana" },
		{ value: "cherry", label: "Cherry" },
	];

	async function setupTypeahead() {
		await render(SelectDataTypeaheadTest, { items: typeaheadItems });
		const trigger = page.getByTestId("trigger");
		(trigger.element() as HTMLElement).focus();
		return { value: page.getByTestId("value") };
	}

	it("should select the matching item when a character is typed", async () => {
		const t = await setupTypeahead();
		await userEvent.keyboard("c");
		await expect.element(t.value).toHaveTextContent("cherry");
	});

	it("should select the matching item when a capital letter is typed with Shift", async () => {
		const t = await setupTypeahead();
		await userEvent.keyboard("{Shift>}c{/Shift}");
		await expect.element(t.value).toHaveTextContent("cherry");
	});

	it("should not treat modifier key presses as typeahead input", async () => {
		const t = await setupTypeahead();
		await userEvent.keyboard("{Control>}{/Control}");
		await userEvent.keyboard("b");
		await expect.element(t.value).toHaveTextContent("banana");
	});
});
