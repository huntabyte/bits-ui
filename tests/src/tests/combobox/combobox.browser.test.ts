import { page, userEvent } from "vitest/browser";
import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { mount, unmount, tick, type Component } from "svelte";
import { getTestKbd } from "../utils.js";
import ComboboxTest from "./combobox-test.svelte";
import type { ComboboxSingleTestProps, Item } from "./combobox-test.svelte";
import type { ComboboxMultipleTestProps } from "./combobox-multi-test.svelte";
import ComboboxMultiTest from "./combobox-multi-test.svelte";
import ComboboxAutoHighlightViewportTest from "./combobox-auto-highlight-viewport-test.svelte";
import ComboboxTriggerInputTest from "./combobox-trigger-input-test.svelte";
import ComboboxForceMountTest, {
	type ComboboxForceMountTestProps,
} from "./combobox-force-mount-test.svelte";
import { expectExists, expectNotExists, waitForDismissibleLayer } from "../browser-utils";
import ComboboxFieldsetDisabledTest from "./combobox-fieldset-disabled-test.svelte";
import ComboboxPageScrollTest from "./combobox-page-scroll-test.svelte";
import DisabledOptionTest from "../select/disabled-option-test.svelte";

const kbd = getTestKbd();

const testItems: Item[] = [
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

it("auto-highlights the first match even when it is outside the scrolled viewport", async () => {
	await render(ComboboxAutoHighlightViewportTest);
	await page.getByTestId("trigger").click({ force: true });
	await waitForDismissibleLayer(page.getByTestId("content"));
	const viewport = page.getByTestId("viewport").element();
	viewport.scrollTop = viewport.scrollHeight;
	expect(viewport.scrollTop).toBeGreaterThan(0);
	await userEvent.type(page.getByTestId("input"), "B");
	await expectHighlighted(page.getByTestId("item-0"));
	await expect.poll(() => viewport.scrollTop).toBe(0);
});

// Shared contract with Base UI's public boolean autoHighlight prop.
// Reference: https://github.com/mui/base-ui/blob/aeba3eb9f4613424c1a66f767bb20d25233306b6/packages/react/src/combobox/root/ComboboxRoot.test.tsx
describe.each(["single", "multiple"] as const)("combobox autoHighlight - %s", (type) => {
	const setup = type === "single" ? setupSingle : setupMultiple;

	it.each([false, true])(
		"does not highlight on pointer open (autoHighlight=%s)",
		async (autoHighlight) => {
			const t = await setup({ autoHighlight });
			await t.trigger.click({ force: true });
			await expectExists(t.getContent());
			await expectNotHighlighted(getItems(page.getByTestId));
			await expect.element(t.input).not.toHaveAttribute("aria-activedescendant");
		}
	);

	it("does not highlight after filtering by default", async () => {
		const t = await setup();
		await t.user.type(t.input, "B");
		await expectExists(t.getContent());
		await expectNotHighlighted(page.getByTestId("2"));
		await expect.element(t.input).not.toHaveAttribute("aria-activedescendant");
		await t.user.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(page.getByTestId("2"));
	});

	it("clears a keyboard highlight when filtering with autoHighlight=false", async () => {
		const t = await setup({ autoHighlight: false });
		(t.input.element() as HTMLElement).focus();
		await t.user.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(page.getByTestId("1"));
		await t.user.type(t.input, "B");
		await expectNotHighlighted(page.getByTestId("2"));
		await expect.element(t.input).not.toHaveAttribute("aria-activedescendant");
	});

	it("does not restore the selection while filtering with autoHighlight=false", async () => {
		const t =
			type === "single"
				? await setupSingle({ autoHighlight: false, value: "3" })
				: await setupMultiple({ autoHighlight: false, value: ["3"] });
		await t.trigger.click({ force: true });
		await expectHighlighted(page.getByTestId("3"));
		await t.user.clear(t.input);
		await t.user.type(t.input, "C");
		await expectNotHighlighted(page.getByTestId("3"));
		await expect.element(t.input).not.toHaveAttribute("aria-activedescendant");
	});

	it("opens and highlights on a typed input event without a keydown", async () => {
		const t = await setup({ autoHighlight: true });
		const input = t.input.element() as HTMLInputElement;
		input.focus();
		input.value = "B";
		input.dispatchEvent(
			new InputEvent("input", { bubbles: true, inputType: "insertFromPaste" })
		);
		await expectHighlighted(page.getByTestId("2"));
	});

	it("highlights after IME composition commits and ignores composing Enter", async () => {
		const t = await setup({ autoHighlight: true });
		await t.trigger.click({ force: true });
		const input = t.input.element() as HTMLInputElement;
		input.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
		input.value = "B";
		input.dispatchEvent(
			new InputEvent("input", {
				bubbles: true,
				inputType: "insertCompositionText",
				isComposing: true,
			})
		);
		await expect.element(t.input).not.toHaveAttribute("aria-activedescendant");
		input.dispatchEvent(
			new KeyboardEvent("keydown", { bubbles: true, key: "Enter", isComposing: true })
		);
		await expectExists(t.getContent());
		input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "B" }));
		await expectHighlighted(page.getByTestId("2"));
		await t.user.keyboard(kbd.ENTER);
		await expect.element(t.input).toHaveValue("B");
	});

	it.each([kbd.ARROW_DOWN, kbd.ARROW_UP])("highlights on keyboard open with %s", async (key) => {
		const t = await setup({ autoHighlight: true });
		(t.input.element() as HTMLElement).focus();
		await t.user.keyboard(key);
		await expectHighlighted(page.getByTestId(key === kbd.ARROW_DOWN ? "1" : "4"));
	});

	it("restores the selection on open and after clearing the query", async () => {
		const t =
			type === "single"
				? await setupSingle({ autoHighlight: true, value: "3" })
				: await setupMultiple({ autoHighlight: true, value: ["3"] });
		await t.trigger.click({ force: true });
		await expectHighlighted(page.getByTestId("3"));
		await t.user.clear(t.input);
		await t.user.type(t.input, "B");
		await expectHighlighted(page.getByTestId("2"));
		await t.user.clear(t.input);
		await expectHighlighted(page.getByTestId("3"));
		await t.user.keyboard(kbd.ESCAPE);
		await t.user.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(page.getByTestId("3"));
	});

	it("highlights delayed results, skips disabled items, and selects with Enter", async () => {
		const t = await setup({ autoHighlight: true }, []);
		await t.user.type(t.input, "B");
		await expectExists(t.getContent());
		await expect.element(t.input).not.toHaveAttribute("aria-activedescendant");
		await t.rerender({
			items: [
				{ value: "disabled", label: "Bad", disabled: true },
				{ value: "2", label: "Banana" },
				{ value: "3", label: "Blackberry" },
			],
		});
		await expectHighlighted(page.getByTestId("2"));
		await expect
			.element(t.input)
			.toHaveAttribute("aria-activedescendant", page.getByTestId("2").element().id);
		await t.user.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(page.getByTestId("3"));
		await t.rerender({
			items: [
				{ value: "2", label: "Banana" },
				{ value: "3", label: "Blackberry" },
				{ value: "4", label: "Blueberry" },
			],
		});
		await expectHighlighted(page.getByTestId("3"));
		await t.user.keyboard(kbd.ENTER);
		await expect.element(t.input).toHaveValue("Blackberry");
	});

	it("clears a removed highlight and recovers when results return", async () => {
		const t = await setup({ autoHighlight: true });
		await t.user.type(t.input, "B");
		await expectHighlighted(page.getByTestId("2"));
		await t.rerender({ items: [] });
		await expect.element(t.input).not.toHaveAttribute("aria-activedescendant");
		await t.rerender({ items: testItems });
		await expectHighlighted(page.getByTestId("2"));
	});

	it("discards pending highlighting after closing", async () => {
		const t = await setup({ autoHighlight: true }, []);
		await t.user.type(t.input, "B");
		await t.user.keyboard(kbd.ESCAPE);
		await expectNotExists(t.getContent());
		await t.rerender({ items: testItems });
		await t.trigger.click({ force: true });
		await expectExists(t.getContent());
		await expectNotHighlighted(getItems(page.getByTestId));
	});

	it("does not highlight delayed results after disabling autoHighlight", async () => {
		const t = await setup({ autoHighlight: true }, []);
		await t.user.type(t.input, "B");
		await t.rerender({ autoHighlight: false });
		await t.rerender({ items: testItems });
		await expectNotHighlighted(page.getByTestId("2"));
		await expect.element(t.input).not.toHaveAttribute("aria-activedescendant");
	});
});

async function setupSingle(
	props: Partial<ComboboxSingleTestProps | ComboboxForceMountTestProps> = {},
	items: Item[] = testItems,
	// oxlint-disable-next-line no-explicit-any
	component: Component<any, any, any> = ComboboxTest
) {
	const user = userEvent;
	const returned = await render(component, { name: "test", ...props, items });
	const input = page.getByTestId("input");
	const trigger = page.getByTestId("trigger");
	const openBinding = page.getByTestId("open-binding");
	const valueBinding = page.getByTestId("value-binding");
	const outside = page.getByTestId("outside");

	function getContent() {
		return page.getByTestId("content");
	}

	function getHiddenInput(name = "test") {
		return returned.container.querySelector(`input[name="${name}"]`) as HTMLInputElement;
	}

	return {
		user,
		input,
		trigger,
		valueBinding,
		openBinding,
		outside,
		getHiddenInput,
		getContent,
		...returned,
	};
}

async function setupMultiple(
	props: Partial<ComboboxMultipleTestProps> = {},
	items: Item[] = testItems
) {
	const user = userEvent;
	const returned = await render(ComboboxMultiTest, { name: "test", ...props, items });
	const input = page.getByTestId("input");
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
		user,
		input,
		trigger,
		openBinding,
		valueBinding,
		outside,
		submit,
		getHiddenInputs,
		getContent,
		...returned,
	};
}

async function openSingle(
	props: Partial<ComboboxSingleTestProps> = {},
	openWith: "click" | "type" | (string & {}) = "click",
	searchValue?: string
) {
	const returned = await setupSingle(props);

	await expectNotExists(page.getByTestId("content"));
	if (openWith === "click") {
		await returned.trigger.click({ force: true });
	} else if (openWith === "type" && searchValue) {
		await returned.user.type(returned.input, searchValue);
	} else {
		(returned.input.element() as HTMLElement).focus();
		await returned.user.keyboard(openWith);
	}
	await expectExists(page.getByTestId("content"));
	await waitForDismissibleLayer(page.getByTestId("content"));
	const content = page.getByTestId("content");
	const group = page.getByTestId("group");
	const groupHeading = page.getByTestId("group-label");
	await tick();
	return {
		...returned,
		group,
		groupHeading,
		content,
	};
}

async function openMultiple(
	props: Partial<ComboboxMultipleTestProps> = {},
	openWith: "click" | "type" | (string & {}) = "click",
	searchValue?: string
) {
	const returned = await setupMultiple(props);
	await expectNotExists(page.getByTestId("content"));

	if (openWith === "click") {
		await returned.user.click(returned.trigger, { force: true });
	} else if (openWith === "type" && searchValue) {
		await returned.user.type(returned.input, searchValue);
	} else {
		(returned.input.element() as HTMLElement).focus();
		await returned.user.keyboard(openWith);
	}
	await expectExists(page.getByTestId("content"));
	await waitForDismissibleLayer(page.getByTestId("content"));
	const content = page.getByTestId("content");
	return {
		...returned,
		content,
	};
}

const OPEN_KEYS = [kbd.ARROW_DOWN, kbd.ARROW_UP];

describe("combobox - single", () => {
	it("should open on click", async () => {
		await openSingle();
	});

	it.each(OPEN_KEYS)("should open on %s keydown", async (key) => {
		await openSingle({}, key);
	});

	it("should apply the appropriate `aria-labelledby` attribute to the group", async () => {
		const t = await openSingle();

		await expect
			.element(t.group)
			.toHaveAttribute("aria-labelledby", t.groupHeading.element().id);
	});

	it("should point the input's `aria-controls` at the listbox only while it is mounted", async () => {
		const t = await setupSingle();
		await expect.element(t.input).not.toHaveAttribute("aria-controls");

		(t.input.element() as HTMLElement).focus();
		await t.user.keyboard(kbd.ARROW_DOWN);
		const listbox = page.getByRole("listbox");
		await expect.element(listbox).toBeInTheDocument();
		await expect.element(t.input).toHaveAttribute("aria-expanded", "true");
		await expect.element(t.input).toHaveAttribute("aria-controls", listbox.element().id);

		await t.user.keyboard(kbd.ESCAPE);
		await expect.element(listbox).not.toBeInTheDocument();
		await expect.element(t.input).not.toHaveAttribute("aria-controls");
	});

	it("should select item with the enter key", async () => {
		await openSingle();
		await expect.element(page.getByTestId("input")).toHaveFocus();
		await expect.element(page.getByTestId("content")).toBeVisible();
		await userEvent.keyboard(kbd.ARROW_DOWN);

		await expect.element(page.getByTestId("1")).toHaveAttribute("data-highlighted");
		await expect.element(page.getByTestId("2")).not.toHaveAttribute("data-highlighted");
		await userEvent.keyboard(kbd.ENTER);
		await expect.element(page.getByTestId("input")).toHaveValue("A");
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
		const portalTarget = page.getByTestId("portal-target").element();
		expect(t.content.element().parentElement?.parentElement).toBe(portalTarget);
	});

	it("should not portal if `disabled` is passed as portal prop", async () => {
		const t = await openSingle({ portalProps: { disabled: true } });
		const main = page.getByTestId("main").element();
		expect(t.content.element().parentElement?.parentElement).toBe(main);
	});

	it("should respect binding the `open` prop", async () => {
		const t = await setupSingle();
		await expect.element(t.openBinding).toMatchTextContent("false");
		await t.openBinding.click();
		await expect.element(t.openBinding).toMatchTextContent("true");
		await expectExists(t.getContent());
		await userEvent.keyboard(kbd.ESCAPE);
		await expectNotExists(t.getContent());
		await expect.element(t.openBinding).toMatchTextContent("false");
	});

	it("should respect binding the `value` prop", async () => {
		const t = await openSingle({ value: "1" });
		await expect.element(t.valueBinding).toMatchTextContent("1");
		await t.valueBinding.click();
		await expect.element(t.valueBinding).toMatchTextContent("empty");
	});

	it("should call `onValueChange` when the value changes", async () => {
		const mock = vi.fn();
		await openSingle({
			onValueChange: mock,
		});
		const [item1] = getItems(page.getByTestId);
		await item1.click();
		expect(mock).toHaveBeenCalledWith("1");
	});

	it("should select items when clicked", async () => {
		const t = await openSingle();
		const item1 = page.getByTestId("1");
		await expectNotExists(page.getByTestId("1-indicator"));
		await item1.click();
		await expect.element(t.input).toHaveValue("A");
		await expect.element(t.getHiddenInput()).toHaveValue("1");
		await t.trigger.click();
		await expectSelected(item1);
	});

	it("should expose `aria-selected` false on all items when no value is selected", async () => {
		await openSingle();
		const items = getItems(page.getByTestId);
		await expectNotSelected(items);
	});

	it("should leave Home/End to the input instead of moving the highlight", async () => {
		const t = await openSingle({}, kbd.ARROW_DOWN);
		const [item0, item1, , item3] = getItems(page.getByTestId);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item1);

		await userEvent.keyboard(kbd.END);
		await expectHighlighted(item1);
		await expectNotHighlighted(item3);
		await userEvent.keyboard(kbd.HOME);
		await expectHighlighted(item1);
		await expectNotHighlighted(item0);

		await t.user.type(t.input, "b");
		const input = t.input.element() as HTMLInputElement;
		await userEvent.keyboard(kbd.HOME);
		expect(input.selectionStart).toBe(0);
		await userEvent.keyboard(kbd.END);
		expect(input.selectionStart).toBe(1);
	});

	it("should navigate through the items using the keyboard (loop = false)", async () => {
		await openSingle({}, kbd.ARROW_DOWN);

		const [item0, item1, item2, item3] = getItems(page.getByTestId);

		await expectHighlighted(item0);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item2);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item3);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item3);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item2);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item0);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item0);
	});

	it("should auto-highlight the first matching item after input when `autoHighlight` is true", async () => {
		const t = await setupSingle({ autoHighlight: true }, [
			{ value: "1", label: "apple" },
			{ value: "2", label: "banana" },
			{ value: "3", label: "cherry" },
			{ value: "4", label: "date" },
		]);
		await t.trigger.click({ force: true });
		await expectExists(t.getContent());
		const [item1, item2, item3, item4] = getItems(page.getByTestId);

		await expectNotHighlighted([item1, item2, item3, item4]);
		await t.user.type(t.input, "b");
		await expectHighlighted(item2);
		await expect.element(t.input).toHaveAttribute("aria-activedescendant", item2.element().id);
		await t.user.keyboard(kbd.ESCAPE);
		await expectNotExists(t.getContent());
		t.unmount();
	});

	it("should clear the auto-highlight when input filtering removes all items", async () => {
		const t = await openSingle({ autoHighlight: true });

		await t.user.type(t.input, "B");
		await expectHighlighted(page.getByTestId("2"));
		await t.user.type(t.input, "Z");
		await expect.element(t.input).not.toHaveAttribute("aria-activedescendant");
		await t.user.keyboard(kbd.ESCAPE);
		await expectNotExists(t.getContent());
		t.unmount();
	});

	it("should navigate through the items using the keyboard (loop = true)", async () => {
		await openSingle(
			{
				loop: true,
			},
			kbd.ARROW_DOWN
		);

		const [item0, item1, item2, item3] = getItems(page.getByTestId);

		await expectHighlighted(item0);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item2);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item3);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		expectNotHighlighted(item3);
		await expectHighlighted(item0);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item3);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item2);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item0);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item3);
	});

	it("should allow items to be selected using the keyboard", async () => {
		const t = await openSingle({}, kbd.ARROW_DOWN);
		const item1 = page.getByTestId("1");
		const item2 = page.getByTestId("2");
		const item3 = page.getByTestId("3");
		const item4 = page.getByTestId("4");

		await userEvent.keyboard(kbd.ARROW_DOWN);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await userEvent.keyboard(kbd.ENTER);
		await expect.element(t.input).toHaveValue("D");
		await expect.element(t.getHiddenInput()).toHaveValue("4");
		await t.trigger.click();
		await expectNotSelected([item1, item2, item3]);
		await expectSelected(item4);
	});

	it("should apply the `data-highlighted` attribute on mouseover", async () => {
		await openSingle({}, kbd.ARROW_DOWN);
		const [item1, item2] = getItems(page.getByTestId);
		await item1.hover();
		await expectHighlighted(item1);
		await item2.hover();
		await expectHighlighted(item2);
		await expectNotHighlighted(item1);
	});

	it("should start keyboard navigation at the highlighted item even if hovered with mouse", async () => {
		const t = await openSingle({}, kbd.ARROW_DOWN);
		const [item1, item2, item3] = getItems(page.getByTestId);
		await t.input.click();
		await item1.hover();
		await expectHighlighted(item1);
		await item2.hover();
		await expectHighlighted(item2);
		await expectNotHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item3);
		await expectNotHighlighted(item2);
	});

	it("items are not shown when filtering has no match", async () => {
		const t = await openSingle();
		await t.user.type(t.input, "z");
		await expectNotExists(page.getByTestId("1"));
		await expectNotExists(page.getByTestId("2"));
	});

	it("should highlight the first filtered item after typing in the input", async () => {
		const t = await openSingle({ autoHighlight: true });
		await t.user.type(t.input, "b");
		await expectHighlighted(page.getByTestId("2")); // B
	});

	it("should select the highlighted filtered item with Enter after typing", async () => {
		const t = await openSingle({ autoHighlight: true });
		await t.user.type(t.input, "b");
		await expectHighlighted(page.getByTestId("2")); // B
		await t.user.keyboard(kbd.ENTER);
		await expect.element(t.input).toHaveValue("B");
		await expect.element(t.getHiddenInput()).toHaveValue("2");
	});

	it("should select a default item when provided", async () => {
		const t = await openSingle({
			value: "2",
			inputProps: {
				defaultValue: "B",
			},
		});
		await expect.element(page.getByTestId("2-indicator")).toBeInTheDocument();
		await expect.element(t.input).toHaveValue("B");
		await expect.element(t.getHiddenInput()).toHaveValue("2");
		const [_, item2] = getItems(page.getByTestId);
		await expectSelected(item2);
	});

	it("should allow navigating after navigating to the bottom, closing, and reopening the menu", async () => {
		const t = await openSingle({}, kbd.ARROW_DOWN);
		const item1 = page.getByTestId("1");
		const item2 = page.getByTestId("2");
		const item3 = page.getByTestId("3");
		const item4 = page.getByTestId("4");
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
		await expect.element(t.input).toHaveFocus();

		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectExists(t.getContent());
		await expectHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item2);
	});

	it("should forceMount the content when `forceMount` is true", async () => {
		await setupSingle({}, [], ComboboxForceMountTest);

		await expect.element(page.getByTestId("content")).toBeVisible();
	});

	it("should forceMount the content when `forceMount` is true and the `open` snippet prop is used to conditionally render the content", async () => {
		const t = await setupSingle({ withOpenCheck: true }, [], ComboboxForceMountTest);

		await expectNotExists(page.getByTestId("content"));
		await t.trigger.click();

		await expectExists(page.getByTestId("content"));
	});

	it("should not allow deselecting an item when `allowDeselect` is false", async () => {
		const t = await openSingle({
			allowDeselect: false,
		});

		const item1 = page.getByTestId("1");
		await item1.click();
		await t.trigger.click();

		await expectSelected(item1);

		await item1.click();
		await t.trigger.click();
		await expectSelected(item1);
	});

	it("should clear the input when the selected item is deselected when `clearOnDeselect` is `true`", async () => {
		const t = await openSingle({
			inputProps: {
				clearOnDeselect: true,
			},
		});
		const item1 = page.getByTestId("1");

		await item1.click();
		await expect.element(t.input).toHaveValue("A");
		await t.trigger.click();
		await expectSelected(item1);

		await item1.click();

		await expect.element(t.input).toHaveValue("");
		await expect.element(t.input).not.toHaveValue("A");
	});

	it("should allow programmatic updates to the value alongside `inputValue`", async () => {
		const t = await setupSingle();
		const setter = page.getByTestId("value-binding-3");
		await setter.click();
		await expect.element(t.input).toHaveValue("C");
	});

	it("should select a highlighted item with an empty string value on `Enter`", async () => {
		const t = await setupSingle({ value: "1" }, [
			{ value: "1", label: "A" },
			{ value: "", label: "All" },
		]);
		const allItem = page.getByRole("option", { name: "All", exact: false });
		(t.input.element() as HTMLElement).focus();

		await t.user.keyboard(kbd.ARROW_DOWN);
		await expect.element(page.getByTestId("1")).toHaveAttribute("data-highlighted");
		await t.user.keyboard(kbd.ARROW_DOWN);
		await expect.element(allItem).toHaveAttribute("data-highlighted");
		await t.user.keyboard(kbd.ENTER);
		await expectNotExists(t.getContent());

		await t.user.keyboard(kbd.ARROW_DOWN);
		await expect.element(allItem).toHaveAttribute("data-selected");
		await expect.element(allItem).toHaveAttribute("data-highlighted");
	});

	it("does not select an option when disabled while open", async () => {
		const onValueChange = vi.fn();
		const t = await setupSingle({ value: "1", onValueChange });
		await t.trigger.click();
		await expectExists(t.getContent());
		await t.rerender({ disabled: true });
		await page.getByTestId("2").click({ force: true });
		await expect.element(t.valueBinding).toHaveTextContent("1");
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("does not select the highlighted option with the keyboard when disabled while open", async () => {
		const onValueChange = vi.fn();
		const t = await setupSingle({ value: "1", onValueChange });
		(t.input.element() as HTMLElement).focus();
		await t.user.keyboard(kbd.ARROW_DOWN);
		await expectExists(t.getContent());
		await t.user.keyboard(kbd.ARROW_DOWN);
		await expect.element(page.getByTestId("2")).toHaveAttribute("data-highlighted");
		await t.rerender({ disabled: true });
		await expect.element(page.getByTestId("2")).toHaveAttribute("data-disabled");
		// the disabled input loses focus, so a real Enter can't reach it
		t.input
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
	])(
		"ignores $key on a highlighted option that becomes disabled (multiple: $multiple)",
		async ({ multiple, key }) => {
			const onValueChange = vi.fn();
			await render(DisabledOptionTest, {
				combobox: true,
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

	it("ignores Enter after hovering an already-disabled option", async () => {
		const onValueChange = vi.fn();
		const t = await setupSingle(
			{ value: "1", onValueChange },
			testItems.map((item) => ({ ...item, disabled: item.value === "2" }))
		);
		const input = t.input.element() as HTMLElement;
		input.focus();
		await t.user.keyboard(kbd.ARROW_DOWN);
		await expect.element(page.getByTestId("1")).toHaveAttribute("data-highlighted");
		const option = page.getByTestId("2");
		await expect.element(option).toHaveAttribute("data-disabled");
		await t.user.hover(option);
		await expect.element(t.input).toHaveAttribute("aria-activedescendant", option.element().id);
		expect(document.activeElement).toBe(input);
		await t.user.keyboard(kbd.ENTER);
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("should scroll only the viewport, not the page, when highlighting an item that overflows the window", async () => {
		render(ComboboxPageScrollTest);
		const input = page.getByTestId("input");
		const inputEl = input.element() as HTMLElement;
		window.scrollTo(
			0,
			// the input sits at the bottom edge, so the first item opens below the fold
			inputEl.getBoundingClientRect().bottom + window.scrollY - window.innerHeight + 5
		);
		await new Promise((r) => setTimeout(r, 50));
		const baselineY = window.scrollY;
		expect(baselineY).toBeGreaterThan(0);

		// open from the keyboard: a pointer click lets the driver scroll the page itself
		inputEl.focus({ preventScroll: true });
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectExists(page.getByTestId("content"));
		await expect.element(page.getByTestId("0")).toHaveAttribute("data-highlighted");
		await new Promise((r) => setTimeout(r, 100));
		expect(window.scrollY).toBe(baselineY);

		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expect.element(page.getByTestId("1")).toHaveAttribute("data-highlighted");
		await new Promise((r) => setTimeout(r, 50));
		expect(window.scrollY).toBe(baselineY);
	});

	it.each(["right", "middle"] as const)(
		"should not select an item on a %s click",
		async (button) => {
			const onValueChange = vi.fn();
			const t = await openSingle({ onValueChange });
			await page.getByTestId("1").click({ button });
			expect(onValueChange).not.toHaveBeenCalled();
			await expectExists(t.content);
		}
	);
});

// ////////////////////////////////////
// // MULTIPLE
// ////////////////////////////////////
describe("combobox - multiple", () => {
	it("should open on click", async () => {
		await openMultiple();
	});

	it.each(OPEN_KEYS)("should open on %s keydown", async (key) => {
		await openMultiple({}, key);
	});

	it("should select item with the enter key", async () => {
		const t = await openMultiple();
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await userEvent.keyboard(kbd.ENTER);
		await expect.element(t.input).toHaveValue("A");
	});

	it("should not render a hidden input if the `name` prop is passed and a value is not selected", async () => {
		const t = await setupMultiple();
		expect(t.getHiddenInputs()).toHaveLength(0);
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
		await t.openBinding.click();
		await expect.element(t.openBinding).toMatchTextContent("false");
		await expectNotExists(t.getContent());
		await t.openBinding.click();
		await expect.element(t.openBinding).toMatchTextContent("true");
		await expect.element(page.getByTestId("content")).toBeInTheDocument();
	});

	it("should respect binding the `value` prop", async () => {
		const t = await openMultiple({ value: ["1", "2"] });
		await expect.element(t.valueBinding).toMatchTextContent(/^1,2$/);
		await t.valueBinding.click();
		await expect.element(t.valueBinding).toMatchTextContent("empty");
	});

	it("should call `onValueChange` when the value changes", async () => {
		const mock = vi.fn();
		await openMultiple({ value: ["1", "2"], onValueChange: mock });
		const [item1] = getItems(page.getByTestId);
		await item1.click();
		expect(mock).toHaveBeenCalledWith(["2"]);
	});

	it("should select items when clicked", async () => {
		const t = await openMultiple();
		const [item] = getItems(page.getByTestId);
		await expectNotExists(page.getByTestId("1-indicator"));
		await item.click();
		await expect.element(t.input).toHaveValue("A");
		expect(t.getHiddenInputs()).toHaveLength(1);
		expect(t.getHiddenInputs()[0]).toHaveValue("1");
		await t.input.click();

		await expectSelected(item);
		await expectExists(page.getByTestId("1-indicator"));
	});

	it("should navigate through the items using the keyboard (loop = false)", async () => {
		await openMultiple({}, kbd.ARROW_DOWN);

		const [item0, item1, item2, item3] = getItems(page.getByTestId);

		await expectHighlighted(item0);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item2);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item3);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item3);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item2);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item0);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item0);
	});

	it("should navigate through the items using the keyboard (loop = true)", async () => {
		await openMultiple(
			{
				loop: true,
			},
			kbd.ARROW_DOWN
		);

		const [item0, item1, item2, item3] = getItems(page.getByTestId);

		await expectHighlighted(item0);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item2);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectHighlighted(item3);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectNotHighlighted(item3);
		await expectHighlighted(item0);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item3);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item2);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item1);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item0);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item3);
	});

	it("should allow items to be selected using the keyboard", async () => {
		const t = await openMultiple({}, kbd.ARROW_DOWN);
		const [item1, item2, item3, item4] = getItems(page.getByTestId);

		await userEvent.keyboard(kbd.ARROW_DOWN);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await userEvent.keyboard(kbd.ENTER);
		await expect.element(t.input).toHaveValue("D");
		const hiddenInputs = t.getHiddenInputs();
		expect(hiddenInputs).toHaveLength(1);
		await expect.element(hiddenInputs[0]).toHaveValue("4");
		await t.input.click();
		await expectNotSelected([item1, item2, item3]);
		await expectSelected(item4);
	});

	it("should allow multiple items to be selected using the keyboard", async () => {
		const t = await openMultiple({}, kbd.ARROW_DOWN);

		const [item0, item1, item2, item3] = getItems(page.getByTestId);

		await userEvent.keyboard(kbd.ARROW_DOWN);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await userEvent.keyboard(kbd.ENTER);
		await expect.element(t.input).toHaveValue("D");
		const hiddenInputs = t.getHiddenInputs();
		expect(hiddenInputs).toHaveLength(1);
		await expect.element(hiddenInputs[0]).toHaveValue("4");
		await expectSelected(item3);
		await expectNotSelected([item0, item1, item2]);
		await userEvent.keyboard(kbd.ARROW_UP);
		await expectHighlighted(item2);
		await userEvent.keyboard(kbd.ENTER);
		await expectSelected([item3, item2]);
		await expectNotSelected([item0, item1]);
	});

	it("should apply the `data-highlighted` attribute on mouseover", async () => {
		await openMultiple({}, kbd.ARROW_DOWN);
		const [item1, item2] = getItems(page.getByTestId);
		await item1.hover();
		await expectHighlighted(item1);
		await item2.hover();
		await expectHighlighted(item2);
		await expectNotHighlighted(item1);
	});

	it("items are not shown when filtering has no match", async () => {
		const t = await openMultiple();
		await t.user.type(t.input, "z");
		await expectNotExists(page.getByTestId("1"));
		await expectNotExists(page.getByTestId("2"));
	});

	it("should highlight the first filtered item after typing in the input", async () => {
		const t = await openMultiple({ autoHighlight: true });
		await t.user.type(t.input, "b");
		await expectHighlighted(page.getByTestId("2")); // B
	});

	it("should select the highlighted filtered item with Enter after typing", async () => {
		const t = await openMultiple({ autoHighlight: true });
		await t.user.type(t.input, "b");
		await expectHighlighted(page.getByTestId("2")); // B
		await t.user.keyboard(kbd.ENTER);
		await expect.element(t.input).toHaveValue("B");
		expect(t.getHiddenInputs()).toHaveLength(1);
		await expect.element(t.getHiddenInputs()[0]).toHaveValue("2");
	});

	it("should not move highlight to first item when clicking a non-first item in multi-select", async () => {
		await openMultiple();
		const [item1, , , item4] = getItems(page.getByTestId);
		await item4.hover();
		await expectHighlighted(item4);
		await item4.click();
		await expectHighlighted(item4);
		await expectNotHighlighted(item1);
	});

	it("should select a default item when provided", async () => {
		const t = await openMultiple({
			value: ["2"],
			inputProps: {
				defaultValue: "B",
			},
		});
		await expectExists(page.getByTestId("2-indicator"));
		await expect.element(t.input).toHaveValue("B");

		await expect.element(t.getHiddenInputs()[0]).toHaveValue("2");
		const [_, item2] = getItems(page.getByTestId);
		await expectSelected(item2);
	});

	it("should block form submission without a selection when required", async () => {
		const submit = vi.fn();
		const t = await setupMultiple({
			required: true,
			onFormSubmit: (data) => submit(data.getAll("test")),
		});

		await t.submit.click();
		expect(submit).not.toHaveBeenCalled();
		await expect.element(t.input).toHaveFocus();

		await t.trigger.click();
		await page.getByRole("option", { name: "B" }).click();
		await t.submit.click();
		expect(submit).toHaveBeenCalledExactlyOnceWith(["2"]);

		await t.valueBinding.click();
		await t.submit.click();
		expect(submit).toHaveBeenCalledTimes(1);
	});

	it("should submit an empty array when the user submits the form without selecting any items", async () => {
		let submittedValues: string[] | undefined;
		const t = await setupMultiple({
			onFormSubmit: (fd) => {
				submittedValues = fd.getAll("themes") as string[];
			},
			name: "themes",
		});
		await t.submit.click();

		expect(submittedValues).toHaveLength(0);
	});

	it("should clear the input when the last item is deselected when `clearOnDeselect` is `true`", async () => {
		const t = await openMultiple({
			inputProps: {
				clearOnDeselect: true,
			},
		});
		const [item, item2, item3] = getItems(page.getByTestId);
		await expectNotExists(page.getByTestId("1-indicator"));
		await item.click();
		await expect.element(t.input).toHaveValue("A");
		expect(t.getHiddenInputs()).toHaveLength(1);
		await expect.element(t.getHiddenInputs()[0]).toHaveValue("1");
		await t.input.click();

		await expectSelected(item);
		await expectExists(page.getByTestId("1-indicator"));
		await item.click();
		await expect.element(t.input).toHaveValue("");
		await expect.element(t.input).not.toHaveValue("A");
		await item2.click();
		await item3.click();
		expect(t.getHiddenInputs()).toHaveLength(2);
		await expect.element(t.getHiddenInputs()[0]).toHaveValue("2");
		await expect.element(t.getHiddenInputs()[1]).toHaveValue("3");
		await item3.click();
		expect(t.getHiddenInputs()).toHaveLength(1);
		await expect.element(t.getHiddenInputs()[0]).toHaveValue("2");
		await item2.click();
		await expect.element(t.input).toHaveValue("");
		expect(t.getHiddenInputs()).toHaveLength(0);
	});

	it("should not update the input value when the item is deselected", async () => {
		const t = await openMultiple({});
		const [item1, item2] = getItems(page.getByTestId);
		await expectNotSelected([item1, item2]);
		await item1.click();
		await item2.click();
		await expectSelected([item1, item2]);
		await expect.element(t.input).toHaveValue("B");
		await item1.click();
		await expectNotSelected(item1);
		await expect.element(t.input).toHaveValue("A");
	});
});

function getItems(getter: typeof page.getByTestId, items = testItems) {
	const itemsArr: ReturnType<typeof page.getByTestId>[] = [];
	for (const item of items) {
		itemsArr.push(getter(item.value));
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

async function expectNotHighlighted(node: MaybeArray<ReturnType<typeof page.getByTestId>>) {
	if (Array.isArray(node)) {
		for (const n of node) {
			await expect.element(n).not.toHaveAttribute("data-highlighted");
		}
	} else {
		await expect.element(node).not.toHaveAttribute("data-highlighted");
	}
}

describe("Touch", () => {
	function touch(target: Element, type: "pointerdown" | "pointerup" | "pointercancel") {
		target.dispatchEvent(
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

	it("should not open the trigger on touch down, which also fires when a scroll starts on it", async () => {
		const t = await setupSingle();
		const trigger = t.trigger.element();
		touch(trigger, "pointerdown");
		await tick();
		await expectNotExists(t.getContent());
		await expect.element(t.openBinding).toMatchTextContent("false");
		expect(document.activeElement).not.toBe(t.input.element());
		// the browser cancels the pointer once the finger scrolls
		touch(trigger, "pointercancel");
		await tick();
		await expectNotExists(t.getContent());
		await expect.element(t.openBinding).toMatchTextContent("false");
	});

	it("should open the trigger on a tap", async () => {
		const t = await setupSingle();
		const trigger = t.trigger.element();
		touch(trigger, "pointerdown");
		await tick();
		await expectNotExists(t.getContent());
		expect(document.activeElement).not.toBe(t.input.element());
		touch(trigger, "pointerup");
		await expectExists(t.getContent());
		await expect.element(t.openBinding).toMatchTextContent("true");
		await expect.element(t.input).toHaveFocus();
	});
});

describe("Activation without a pointer press", () => {
	it("should toggle the trigger on a click that no pointer press preceded", async () => {
		const t = await setupSingle();
		(t.trigger.element() as HTMLElement).click();
		await expectExists(t.getContent());
		await expect.element(t.openBinding).toMatchTextContent("true");
		await expect.element(t.input).toHaveFocus();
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

	it("should not toggle again on the click that ends a mouse press", async () => {
		const onOpenChange = vi.fn();
		const t = await setupSingle({ onOpenChange });
		await t.trigger.click();
		await expectExists(t.getContent());
		expect(onOpenChange).toHaveBeenCalledTimes(1);
	});

	it.each([kbd.ENTER, kbd.SPACE])(
		"should toggle once when %s is pressed on the trigger",
		async (key) => {
			const onOpenChange = vi.fn();
			const t = await setupSingle({ onOpenChange });
			(t.trigger.element() as HTMLElement).focus();
			await t.user.keyboard(key);
			await expectExists(t.getContent());
			expect(onOpenChange).toHaveBeenCalledTimes(1);
		}
	);

	it("should toggle once when a label inside the trigger is clicked without a pointer press", async () => {
		const onOpenChange = vi.fn();
		await render(ComboboxTriggerInputTest, { onOpenChange });
		// the label would forward a second zero-`detail` click to its input
		(page.getByTestId("label").element() as HTMLElement).click();
		await expectExists(page.getByTestId("content"));
		expect(onOpenChange).toHaveBeenCalledTimes(1);
	});

	it("should not toggle on a click without a pointer press when disabled", async () => {
		const onOpenChange = vi.fn();
		// a `div` trigger, which unlike a disabled `<button>` still receives the click
		await render(ComboboxTriggerInputTest, { onOpenChange, disabled: true });
		const outside = page.getByTestId("outside").element() as HTMLElement;
		outside.focus();
		(page.getByTestId("trigger").element() as HTMLElement).click();
		await tick();
		await expectNotExists(page.getByTestId("content"));
		expect(onOpenChange).not.toHaveBeenCalled();
		expect(document.activeElement).toBe(outside);
	});
});

it("should not open when the trigger is disabled by an ancestor `fieldset`", async () => {
	await render(ComboboxFieldsetDisabledTest);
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

it.each([false, true])("input press keeps combobox open (shadow: %s)", async (inShadow) => {
	const host = document.body.appendChild(document.createElement("div"));
	const root: ParentNode = inShadow ? host.attachShadow({ mode: "open" }) : host;
	const app = root.appendChild(document.createElement("div"));
	const portalTo = root.appendChild(document.createElement("div"));
	const component = mount(ComboboxTest, {
		target: app,
		props: { items: [{ value: "a", label: "A" }], open: true, portalProps: { to: portalTo } },
	});
	const get = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
	try {
		await vi.waitFor(() => expect(get("content")).not.toBeNull());
		await new Promise((r) => setTimeout(r, 100));
		const input = get("input")!;
		const rect = input.getBoundingClientRect();
		input.dispatchEvent(
			new PointerEvent("pointerdown", {
				bubbles: true,
				composed: true,
				cancelable: true,
				pointerType: "mouse",
				button: 0,
				clientX: rect.left + rect.width / 2,
				clientY: rect.top + rect.height / 2,
			})
		);
		await new Promise((r) => setTimeout(r, 60));
		expect(get("content")).not.toBeNull();
	} finally {
		unmount(component);
		host.remove();
	}
});
