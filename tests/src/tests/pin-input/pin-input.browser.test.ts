import { expect, it, vi, afterEach } from "vitest";
import { render } from "vitest-browser-svelte";
import { REGEXP_ONLY_DIGITS } from "bits-ui";
import { getTestKbd } from "../utils.js";
import PinInputTest from "./pin-input-test.svelte";
import { tick, type ComponentProps } from "svelte";
import { page, userEvent } from "vitest/browser";

const kbd = getTestKbd();

async function setup(props: Partial<ComponentProps<typeof PinInputTest>> = {}) {
	// @ts-expect-error - testing lib needs to update their generic types
	const returned = await render(PinInputTest, { ...props });
	const cells = new Array(6).fill(null).map((_, i) => returned.getByTestId(`cell-${i}`));
	const binding = returned.getByTestId("binding");
	const hiddenInput = returned.getByTestId("input");

	async function copyAndPaste() {
		const toCopy = page.getByTestId("to-copy");
		await toCopy.tripleClick();
		await userEvent.copy();
		await hiddenInput.click();
		await userEvent.paste();
	}

	return {
		cells,
		binding,
		hiddenInput,
		copyAndPaste,
		...returned,
	};
}

afterEach(() => {
	vi.resetAllMocks();
});

it("should cancel pending selection-sync timers on value changes and unmount", async () => {
	const t = await setup();
	const scheduled: number[] = [];
	const cleared = new Set<number>();
	const origSetTimeout = window.setTimeout.bind(window);
	const origClearTimeout = window.clearTimeout.bind(window);
	const setTimeoutSpy = vi.spyOn(window, "setTimeout").mockImplementation(((
		fn: TimerHandler,
		ms?: number,
		...args: unknown[]
	) => {
		const id = origSetTimeout(fn, ms, ...args);
		if (ms === 50) scheduled.push(id);
		return id;
	}) as typeof setTimeout);
	const clearTimeoutSpy = vi.spyOn(window, "clearTimeout").mockImplementation((id) => {
		if (typeof id === "number") cleared.add(id);
		origClearTimeout(id);
	});

	try {
		const input = t.hiddenInput.element() as HTMLInputElement;
		input.value = "1";
		input.dispatchEvent(new Event("input", { bubbles: true }));
		await tick();

		const firstTimer = scheduled.at(-1);
		expect(firstTimer).toBeDefined();

		input.value = "12";
		input.dispatchEvent(new Event("input", { bubbles: true }));
		await tick();

		expect(cleared.has(firstTimer!)).toBe(true);
		const secondTimer = scheduled.at(-1);
		expect(secondTimer).toBeDefined();
		expect(secondTimer).not.toBe(firstTimer);

		await t.unmount();
		expect(cleared.has(secondTimer!)).toBe(true);
	} finally {
		setTimeoutSpy.mockRestore();
		clearTimeoutSpy.mockRestore();
	}
});

it("should focus the hidden input when `inputRef.focus()` is called", async () => {
	const t = await setup();
	await t.getByTestId("focus-input").click();
	await expect.element(t.hiddenInput).toHaveFocus();
});

it("should sync the `name` prop to the hidden input", async () => {
	const t = await setup({ name: "test" });
	await expect.element(t.hiddenInput).toHaveAttribute("name", "test");
});

it("should sync the `value` prop to the hidden input", async () => {
	const value = "123456";
	const t = await setup({ value });
	await expect.element(t.hiddenInput).toHaveValue(value);
});

it("should sync the `disabled` prop to the hidden input", async () => {
	const t = await setup({ disabled: true });
	await expect.element(t.hiddenInput).toHaveAttribute("disabled", "");
});

it("should respect binding to the `value` prop", async () => {
	const initialValue = "123456";
	const t = await setup({
		value: initialValue,
	});
	await expect.element(t.hiddenInput).toHaveValue(initialValue);
	await expect.element(t.binding).toMatchTextContent(initialValue);
	await t.binding.click();
	await expect.element(t.hiddenInput).toHaveValue("999999");
	await expect.element(t.binding).toMatchTextContent("999999");
});

it("should set the appropriate `isActive` prop on each cell", async () => {
	const mocked = vi.fn();
	const t = await setup({
		onComplete: mocked,
	});

	await t.hiddenInput.click();
	await expect.element(t.cells[0]).toHaveAttribute("data-active");
	await userEvent.keyboard("1");
	await expect.element(t.cells[0]).not.toHaveAttribute("data-active");
	await expect.element(t.cells[1]).toHaveAttribute("data-active");
	await userEvent.keyboard("2");
	await expect.element(t.cells[1]).not.toHaveAttribute("data-active");
	await expect.element(t.cells[2]).toHaveAttribute("data-active");
	await userEvent.keyboard("3");
	await expect.element(t.cells[2]).not.toHaveAttribute("data-active");
	await expect.element(t.cells[3]).toHaveAttribute("data-active");
	await userEvent.keyboard("4");
	await expect.element(t.cells[3]).not.toHaveAttribute("data-active");
	await expect.element(t.cells[4]).toHaveAttribute("data-active");
	await userEvent.keyboard("5");
	await expect.element(t.cells[4]).not.toHaveAttribute("data-active");
	await expect.element(t.cells[5]).toHaveAttribute("data-active");
	await userEvent.keyboard("6");
	await vi.waitFor(() => expect(mocked).toHaveBeenCalledTimes(1));
});

it("should handle backspace appropriately", async () => {
	const t = await setup();

	await t.hiddenInput.click();
	await t.hiddenInput.fill("123");
	await userEvent.keyboard(kbd.BACKSPACE);
	await expect.element(t.cells[2]).toMatchTextContent("");
	await expect.element(t.cells[2]).toHaveAttribute("data-active");
	await userEvent.keyboard(kbd.BACKSPACE);
	await expect.element(t.cells[1]).toMatchTextContent("");
	await expect.element(t.cells[1]).toHaveAttribute("data-active");
	await expect.element(t.cells[2]).not.toHaveAttribute("data-active");
});

it("should fire the `onComplete` callback when the input is complete", async () => {
	const mockComplete = vi.fn();
	const t = await setup({
		onComplete: mockComplete,
	});

	await t.hiddenInput.click();
	const keys = ["1", "2", "3", "4", "5", "6"];
	for (const key of keys) {
		await userEvent.keyboard(key);
	}
	expect(mockComplete).toHaveBeenCalledTimes(1);
	for (const _key of keys) {
		await userEvent.keyboard(kbd.BACKSPACE);
	}

	for (const key of keys) {
		await userEvent.keyboard(key);
	}
	expect(mockComplete).toHaveBeenCalledTimes(2);
});

it("should fire `onComplete` once when the callback reads and writes state (#2262)", async () => {
	const mockComplete = vi.fn();
	const t = await setup({
		onComplete: mockComplete,
		countCompletions: true,
	});

	await t.hiddenInput.click();
	for (const key of ["1", "2", "3", "4", "5", "6"]) {
		await userEvent.keyboard(key);
	}
	await expect.element(t.getByTestId("completions")).toHaveTextContent("1");
	expect(mockComplete).toHaveBeenCalledTimes(1);
	expect(mockComplete).toHaveBeenCalledWith("123456");
});

it("should handle paste events correctly", async () => {
	const mockComplete = vi.fn();
	const t = await setup({
		onComplete: mockComplete,
		toCopy: "123456",
	});

	await t.copyAndPaste();

	expect(mockComplete).toHaveBeenCalledTimes(1);
	expect(mockComplete).toHaveBeenCalledWith("123456");
});

it("should allow the user to sanitize pasted text (remove hyphens, etc.)", async () => {
	const mockComplete = vi.fn();
	const t = await setup({
		onComplete: mockComplete,
		pasteTransformer: (text) => text.replace(/-/g, ""),
		toCopy: "123-456",
	});

	await t.copyAndPaste();

	expect(mockComplete).toHaveBeenCalledTimes(1);
	expect(mockComplete).toHaveBeenCalledWith("123456");
});

it("should keep a read-only input unchanged when pasting with a transformer", async () => {
	const mockComplete = vi.fn();
	const t = await setup({
		readonly: true,
		onComplete: mockComplete,
		pasteTransformer: (text) => text.replace(/-/g, ""),
		toCopy: "123-456",
	});

	await t.copyAndPaste();

	await expect.element(t.hiddenInput).toHaveValue("");
	await expect.element(t.binding).toMatchTextContent("");
	expect(mockComplete).not.toHaveBeenCalled();
});

it("should ignore keys that do not match the pattern", async () => {
	const t = await setup({
		pattern: REGEXP_ONLY_DIGITS,
	});

	await t.hiddenInput.click();
	await userEvent.keyboard("123");
	await expect.element(t.hiddenInput).toHaveValue("123");

	await userEvent.keyboard(kbd.BACKSPACE);
	await userEvent.keyboard(kbd.BACKSPACE);
	await userEvent.keyboard(kbd.BACKSPACE);
	await expect.element(t.hiddenInput).toHaveValue("");
	await userEvent.keyboard("$");
	await expect.element(t.hiddenInput).toHaveValue("");
	await userEvent.keyboard("1$");
	await expect.element(t.hiddenInput).toHaveValue("1");
});

it("should keep accepting input after non-matching text arrives without a keydown", async () => {
	const t = await setup({
		pattern: REGEXP_ONLY_DIGITS,
	});

	await t.hiddenInput.click();
	await userEvent.keyboard("12");
	// inserts text without a `keydown`, like an input method or dictation
	document.execCommand("insertText", false, "a");
	await expect.element(t.hiddenInput).toHaveValue("12");

	await userEvent.keyboard("3456");
	await expect.element(t.hiddenInput).toHaveValue("123456");
	await expect.element(t.binding).toMatchTextContent("123456");
});

it("should keep the selected slot after rejecting non-matching text", async () => {
	const t = await setup({
		pattern: REGEXP_ONLY_DIGITS,
	});

	await t.hiddenInput.click();
	await userEvent.keyboard("1234");
	await userEvent.keyboard(kbd.ARROW_LEFT);
	await expect.element(t.cells[3]).toHaveAttribute("data-active");
	await userEvent.keyboard(kbd.ARROW_LEFT);
	await expect.element(t.cells[2]).toHaveAttribute("data-active");

	document.execCommand("insertText", false, "a");
	await expect.element(t.hiddenInput).toHaveValue("1234");

	await userEvent.keyboard("9");
	await expect.element(t.hiddenInput).toHaveValue("1294");
});

it("should allow deleting an initial value that does not match the pattern", async () => {
	const t = await setup({
		pattern: REGEXP_ONLY_DIGITS,
		value: "1a2b",
	});

	await t.hiddenInput.click();
	for (const remaining of ["1a2", "1a", "1", ""]) {
		await userEvent.keyboard(kbd.BACKSPACE);
		await expect.element(t.hiddenInput).toHaveValue(remaining);
	}
	await expect.element(t.binding).toMatchTextContent("");
});

it("should allow pasting numbers that match the pattern", async () => {
	const mockComplete = vi.fn();
	const mockClipboard = "123456";

	const t = await setup({
		pattern: REGEXP_ONLY_DIGITS,
		onComplete: mockComplete,
		toCopy: mockClipboard,
	});

	await t.copyAndPaste();

	expect(mockComplete).toHaveBeenCalledTimes(1);
	expect(mockComplete).toHaveBeenCalledWith("123456");
});

it("should not allow pasting numbers that do not match the pattern", async () => {
	const mockComplete = vi.fn();
	const mockClipboard = "abcdef";

	const t = await setup({
		pattern: REGEXP_ONLY_DIGITS,
		onComplete: mockComplete,
		toCopy: mockClipboard,
	});

	await t.copyAndPaste();

	expect(mockComplete).toHaveBeenCalledTimes(0);
});

it("should allow pasting more than the max-length if transformation is provided", async () => {
	const mockComplete = vi.fn();
	const mockClipboard = "1-2-3-4-5-6";

	const t = await setup({
		maxlength: 6,
		onComplete: mockComplete,
		pasteTransformer: (text) => text.replace(/-/g, ""),
		toCopy: mockClipboard,
	});

	await t.copyAndPaste();

	expect(mockComplete).toHaveBeenCalledTimes(1);
	expect(mockComplete).toHaveBeenCalledWith("123456");
});

it("should handle ArrowLeft navigation correctly", async () => {
	const t = await setup();

	await t.hiddenInput.click();
	await userEvent.keyboard("1");
	await userEvent.keyboard("2");
	await userEvent.keyboard("3");
	await userEvent.keyboard("4");
	await expect.element(t.hiddenInput).toHaveValue("1234");
	await expect.element(t.cells[4]).toHaveAttribute("data-active");

	await userEvent.keyboard(kbd.ARROW_LEFT);
	await expect.element(t.cells[3]).toHaveAttribute("data-active");
	await expect.element(t.cells[4]).not.toHaveAttribute("data-active");
	await expect.element(t.cells[2]).not.toHaveAttribute("data-active");

	await userEvent.keyboard(kbd.ARROW_LEFT);
	await expect.element(t.cells[2]).toHaveAttribute("data-active");
	await expect.element(t.cells[3]).not.toHaveAttribute("data-active");

	await userEvent.keyboard(kbd.ARROW_LEFT);
	await expect.element(t.cells[1]).toHaveAttribute("data-active");
	await expect.element(t.cells[2]).not.toHaveAttribute("data-active");

	await userEvent.keyboard(kbd.ARROW_LEFT);
	await expect.element(t.cells[0]).toHaveAttribute("data-active");
	await expect.element(t.cells[1]).not.toHaveAttribute("data-active");
});

it("should correctly replace characters when navigating back and typing", async () => {
	const t = await setup();

	await t.hiddenInput.click();
	await t.hiddenInput.fill("1234");
	await expect.element(t.hiddenInput).toHaveValue("1234");

	// navigate to beginning using Home
	await userEvent.keyboard(kbd.HOME);
	await expect.element(t.cells[0]).toHaveAttribute("data-active");

	// type 5 and 6 - should replace first two characters
	await userEvent.keyboard("5");
	await expect.element(t.hiddenInput).toHaveValue("5234");
	await expect.element(t.cells[0]).toMatchTextContent("5");
	await expect.element(t.cells[1]).toHaveAttribute("data-active");

	await userEvent.keyboard("6");
	await expect.element(t.hiddenInput).toHaveValue("5634");
	await expect.element(t.cells[0]).toMatchTextContent("5");
	await expect.element(t.cells[1]).toMatchTextContent("6");
	await expect.element(t.cells[2]).toMatchTextContent("3");
	await expect.element(t.cells[3]).toMatchTextContent("4");
});

it("should correctly replace characters when navigating back with ArrowLeft and typing", async () => {
	const t = await setup();

	await t.hiddenInput.click();
	await t.hiddenInput.fill("1234");
	await expect.element(t.hiddenInput).toHaveValue("1234");

	// navigate back using ArrowLeft
	await userEvent.keyboard(kbd.ARROW_LEFT);
	await expect.element(t.cells[3]).toHaveAttribute("data-active");

	await userEvent.keyboard(kbd.ARROW_LEFT);
	await expect.element(t.cells[2]).toHaveAttribute("data-active");

	await userEvent.keyboard(kbd.ARROW_LEFT);
	await expect.element(t.cells[1]).toHaveAttribute("data-active");

	await userEvent.keyboard(kbd.ARROW_LEFT);
	await expect.element(t.cells[0]).toHaveAttribute("data-active");

	// type 5 and 6 - should replace first two characters
	await userEvent.keyboard("5");
	await expect.element(t.hiddenInput).toHaveValue("5234");
	await expect.element(t.cells[0]).toMatchTextContent("5");
	await expect.element(t.cells[1]).toHaveAttribute("data-active");

	await userEvent.keyboard("6");
	await expect.element(t.hiddenInput).toHaveValue("5634");
	await expect.element(t.cells[0]).toMatchTextContent("5");
	await expect.element(t.cells[1]).toMatchTextContent("6");
	await expect.element(t.cells[2]).toMatchTextContent("3");
	await expect.element(t.cells[3]).toMatchTextContent("4");
});

it("should correctly replace characters when navigating with ArrowUp and typing", async () => {
	const t = await setup();

	await t.hiddenInput.click();
	await t.hiddenInput.fill("1234");
	await expect.element(t.hiddenInput).toHaveValue("1234");

	// navigate to beginning using ArrowUp (equivalent to Home)
	await userEvent.keyboard(kbd.ARROW_UP);
	await expect.element(t.cells[0]).toHaveAttribute("data-active");

	// type 5 and 6 - should replace first two characters
	await userEvent.keyboard("5");
	await expect.element(t.hiddenInput).toHaveValue("5234");
	await expect.element(t.cells[0]).toMatchTextContent("5");
	await expect.element(t.cells[1]).toHaveAttribute("data-active");

	await userEvent.keyboard("6");
	await expect.element(t.hiddenInput).toHaveValue("5634");
	await expect.element(t.cells[0]).toMatchTextContent("5");
	await expect.element(t.cells[1]).toMatchTextContent("6");
	await expect.element(t.cells[2]).toMatchTextContent("3");
	await expect.element(t.cells[3]).toMatchTextContent("4");
});
