import { page } from "vitest/browser";
import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import ContextMenuOutsideTest from "./context-menu-outside-test.svelte";
import TouchOutsideStopPropagationTest from "./touch-outside-stop-propagation-test.svelte";
import PopoverSiblingsTest from "../popover/popover-siblings-test.svelte";
import PopoverTest from "../popover/popover-test.svelte";
import { expectExists, expectNotExists, waitForDismissibleLayer } from "../browser-utils";

function dispatch(
	target: Element,
	type: "pointerdown" | "pointerup" | "pointercancel" | "click",
	init: PointerEventInit = {}
) {
	const EventType = type.startsWith("pointer") ? PointerEvent : MouseEvent;
	const rect = target.getBoundingClientRect();
	target.dispatchEvent(
		new EventType(type, {
			bubbles: true,
			composed: true,
			cancelable: true,
			clientX: rect.left + rect.width / 2,
			clientY: rect.top + rect.height / 2,
			button: 0,
			buttons: type === "pointerdown" ? 1 : 0,
			pointerType: "touch",
			...init,
		})
	);
}

describe("dismissible layer - touch outside click", () => {
	it("dismisses on a tap whose target stops click propagation", async () => {
		const onInteractOutside = vi.fn();
		await render(TouchOutsideStopPropagationTest, { onInteractOutside });
		await page.getByTestId("trigger").click();
		await expectExists(page.getByTestId("content"));
		await waitForDismissibleLayer(page.getByTestId("content"));
		const target = page.getByTestId("outside-stop").element();

		// a finger lands: the layer arms its one-shot click listener after a short
		// debounce, and nothing is dismissed yet (it may be the start of a scroll)
		dispatch(target, "pointerdown");
		await new Promise((resolve) => setTimeout(resolve, 30));
		expect(onInteractOutside).not.toHaveBeenCalled();
		await expectExists(page.getByTestId("content"));

		// the finger lifts: pointerup, then the click the target swallows
		dispatch(target, "pointerup");
		dispatch(target, "click");

		await expect.poll(() => onInteractOutside.mock.calls.length).toBe(1);
		await expectNotExists(page.getByTestId("content"));
		// the capture-phase backup runs as a task; it must not dismiss a second time
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(onInteractOutside).toHaveBeenCalledTimes(1);
	});

	it("dismisses on a tap whose target prevents the click", async () => {
		const onInteractOutside = vi.fn();
		await render(PopoverTest, { contentProps: { onInteractOutside } });
		await page.getByTestId("trigger").click();
		await expectExists(page.getByTestId("content"));
		await waitForDismissibleLayer(page.getByTestId("content"));
		const target = page.getByTestId("outside").element();
		// like a link handled by a client-side router
		target.addEventListener("click", (e) => e.preventDefault());

		dispatch(target, "pointerdown");
		dispatch(target, "pointerup");
		dispatch(target, "click");

		await expectNotExists(page.getByTestId("content"));
		expect(onInteractOutside).toHaveBeenCalledTimes(1);
	});

	it("dismisses when a tap's click lands right after its pointerdown", async () => {
		await render(PopoverSiblingsTest);
		await page.getByTestId("open-1").click();
		await expectExists(page.getByTestId("content-1"));
		await waitForDismissibleLayer(page.getByTestId("content-1"));
		const sibling = page.getByTestId("open-2").element();

		// WebKit can fire the whole tap within ~1ms, well before any debounce flushes
		dispatch(sibling, "pointerdown");
		dispatch(sibling, "pointerup");
		dispatch(sibling, "click");

		await expectNotExists(page.getByTestId("content-1"));
		await expectExists(page.getByTestId("content-2"));
	});
});

describe("dismissible layer - pen outside click", () => {
	it("waits for the click of a tap before dismissing", async () => {
		await render(PopoverSiblingsTest);
		await page.getByTestId("open-1").click();
		await expectExists(page.getByTestId("content-1"));
		await waitForDismissibleLayer(page.getByTestId("content-1"));
		const pen = { pointerType: "pen" };

		// Android hit-tests the click when the pen lifts, so the layer must still be there
		dispatch(document.body, "pointerdown", pen);
		await new Promise((resolve) => setTimeout(resolve, 30));
		await expectExists(page.getByTestId("content-1"));

		dispatch(document.body, "pointerup", pen);
		dispatch(document.body, "click", pen);
		await expectNotExists(page.getByTestId("content-1"));
	});

	it("dismisses on a side button press, which has no click", async () => {
		await render(ContextMenuOutsideTest);
		await page.getByTestId("trigger").click();
		await expectExists(page.getByTestId("content"));
		await waitForDismissibleLayer(page.getByTestId("content"));
		const target = page.getByTestId("outside-context-trigger").element();

		dispatch(target, "pointerdown", { pointerType: "pen", button: 2, buttons: 2 });

		await expectNotExists(page.getByTestId("content"));
	});
});

// a scroll ends in `pointercancel` and a long press in `pointerup`, neither with a click
describe.each(["touch", "pen"])("dismissible layer - %s press without a click", (pointerType) => {
	async function press(end: "pointercancel" | "pointerup") {
		await render(PopoverSiblingsTest);
		await page.getByTestId("open-1").click();
		await expectExists(page.getByTestId("content-1"));
		await waitForDismissibleLayer(page.getByTestId("content-1"));
		dispatch(document.body, "pointerdown", { pointerType });
		await new Promise((resolve) => setTimeout(resolve, 30));
		dispatch(document.body, end, { pointerType });
	}

	async function expectStillOpen() {
		await new Promise((resolve) => setTimeout(resolve, 50));
		await expectExists(page.getByTestId("content-1"));
	}

	it.each(["pointercancel", "pointerup"] as const)(
		"stays open on a later keyboard click inside (%s)",
		async (end) => {
			await press(end);
			(page.getByTestId("content-1").element() as HTMLElement).click();
			await expectStillOpen();
		}
	);

	it("stays open on a later programmatic click outside a canceled press", async () => {
		await press("pointercancel");
		document.body.click();
		await expectStillOpen();
	});

	it("still dismisses on a tap when another pointer is canceled", async () => {
		await press("pointerup");
		dispatch(document.body, "pointerdown", { pointerType, pointerId: 2 });
		await new Promise((resolve) => setTimeout(resolve, 30));
		// a palm that a pen landing next to it cancels
		dispatch(document.body, "pointercancel", { pointerType: "touch", pointerId: 1 });
		dispatch(document.body, "pointerup", { pointerType, pointerId: 2 });
		dispatch(document.body, "click", { pointerType, pointerId: 2 });
		await expectNotExists(page.getByTestId("content-1"));
	});
});
