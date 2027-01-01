import { expect, it, vi, describe } from "vitest";
import { render } from "vitest-browser-svelte";

import { expectExists, expectNotExists } from "../browser-utils";
import { getTestKbd } from "../utils.js";
import ScrollAreaTest, { type ScrollAreaTestProps } from "./scroll-area-test.svelte";
import { page, userEvent } from "vitest/browser";

const kbd = getTestKbd();

async function setup(props: ScrollAreaTestProps = {}) {
	await render(ScrollAreaTest, { ...props });

	const root = page.getByTestId("root");
	const viewport = page.getByTestId("viewport");
	const typeSelect = page.getByTestId("type");
	const heightInput = page.getByTestId("height");
	const widthInput = page.getByTestId("width");
	const numParagraphsInput = page.getByTestId("numParagraphs");

	function getScrollbarX() {
		return page.getByTestId("scrollbar-x");
	}

	function getScrollbarY() {
		return page.getByTestId("scrollbar-y");
	}

	function getThumbX() {
		return page.getByTestId("thumb-x");
	}

	function getThumbY() {
		return page.getByTestId("thumb-y");
	}

	function getCorner() {
		return page.getByTestId("corner");
	}

	return {
		root,
		viewport,
		typeSelect,
		heightInput,
		widthInput,
		numParagraphsInput,
		getScrollbarX,
		getScrollbarY,
		getThumbX,
		getThumbY,
		getCorner,
	};
}

describe("ScrollArea", () => {
	// if (navigator.userAgent.includes("WebKit")) {
	// 	it.skip("skipped on webkit");
	// 	return;
	// }

	it("should have bits data attrs", async () => {
		await setup({ type: "always", height: 5, numParagraphs: 10, wrapText: false });
		const parts = [
			"root",
			"viewport",
			"scrollbar-x",
			"scrollbar-y",
			"thumb-x",
			"thumb-y",
			"corner",
		];

		for (const part of parts) {
			const el = page.getByTestId(part);
			if (part.startsWith("scrollbar")) {
				await expect.element(el).toHaveAttribute("data-scroll-area-scrollbar");
			} else if (part.startsWith("thumb")) {
				await expect.element(el).toHaveAttribute("data-scroll-area-thumb");
			} else {
				await expect.element(el).toHaveAttribute(`data-scroll-area-${part}`);
			}
		}
	});

	it("should render the root and viewport elements", async () => {
		const t = await setup();
		await expect.element(t.root).toBeInTheDocument();
		await expect.element(t.viewport).toBeInTheDocument();
	});

	it("should show scrollbars when content overflows", async () => {
		const t = await setup({ numParagraphs: 20, height: 100 });

		await t.root.hover();

		await expectExists(t.getScrollbarY());
		await expectExists(t.getThumbY());
	});

	it("should hide scrollbars when content fits", async () => {
		const t = await setup({ numParagraphs: 1, height: 400 });

		await t.root.hover();

		await expectNotExists(t.getScrollbarY());
		await expectNotExists(t.getThumbY());
	});

	it("should show horizontal scrollbar when text doesn't wrap", async () => {
		const t = await setup({ wrapText: false, numParagraphs: 1, width: 50 });

		await t.root.hover();

		await expectExists(t.getScrollbarX());
		await expectExists(t.getThumbX());
	});

	it("should hide horizontal scrollbar when text wraps", async () => {
		const t = await setup({ wrapText: true, numParagraphs: 1, width: 100 });

		await t.root.hover();

		await expectNotExists(t.getScrollbarX());
		await expectNotExists(t.getThumbX());
	});

	it("should show corner when both scrollbars are visible", async () => {
		const t = await setup({ wrapText: false, numParagraphs: 20, height: 100, width: 50 });

		await t.root.hover();

		await expectExists(t.getCorner());
	});

	it("should hide corner when only one scrollbar is visible", async () => {
		const t = await setup({ wrapText: true, numParagraphs: 20, height: 100 });

		await t.root.hover();

		await expectNotExists(t.getCorner());
	});

	it("should show scrollbars on hover when type is 'hover'", async () => {
		const t = await setup({ type: "hover", numParagraphs: 20, height: 100 });

		await expectNotExists(t.getScrollbarY());

		await t.root.hover();
		await expectExists(t.getScrollbarY());

		// scrollbars should hide when leaving
		await t.root.unhover();
		await expectNotExists(t.getScrollbarY());
	});

	it("should always show scrollbars when type is 'always'", async () => {
		const t = await setup({ type: "always", numParagraphs: 20, height: 100 });

		await expectExists(t.getScrollbarY());

		await t.root.hover();
		await expectExists(t.getScrollbarY());
		await t.root.unhover();
		await expectExists(t.getScrollbarY());
	});

	it("should show scrollbars on scroll when type is 'scroll'", async () => {
		const t = await setup({ type: "scroll", numParagraphs: 20, height: 100 });

		expectNotExists(t.getScrollbarY());

		await t.viewport.click({ position: { x: 50, y: 50 } });
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expectExists(t.getScrollbarY());
	});

	it("should show scrollbars when content overflows when type is `auto`", async () => {
		const t = await setup({ type: "auto", numParagraphs: 20, height: 100, width: 100 });

		await expectExists(t.getScrollbarY());
	});

	it.each([
		{
			change: "content and viewport",
			scrollbar: "scrollbar-y",
			base: {},
			overflow: { numParagraphs: 20, height: 100 },
			fit: { numParagraphs: 1, height: 400 },
		},
		{
			change: "content only",
			scrollbar: "scrollbar-y",
			base: { height: 400 },
			overflow: { numParagraphs: 20 },
			fit: { numParagraphs: 1 },
		},
		{
			change: "viewport only",
			scrollbar: "scrollbar-y",
			base: { numParagraphs: 1 },
			overflow: { height: 100 },
			fit: { height: 400 },
		},
		{
			change: "text wrapping (horizontal)",
			scrollbar: "scrollbar-x",
			base: { numParagraphs: 1, width: 100 },
			overflow: { wrapText: false },
			fit: { wrapText: true },
		},
	] satisfies {
		change: string;
		scrollbar: string;
		base: ScrollAreaTestProps;
		overflow: ScrollAreaTestProps;
		fit: ScrollAreaTestProps;
	}[])(
		"should toggle the `auto` scrollbar when $change changes overflow",
		async ({ scrollbar, base, overflow, fit }) => {
			const rendered = await render(ScrollAreaTest, { type: "auto", ...base, ...overflow });
			const scrollbarEl = page.getByTestId(scrollbar);

			await expectExists(scrollbarEl);
			await rendered.rerender(fit);
			await expectNotExists(scrollbarEl);
			await rendered.rerender(overflow);
			await expectExists(scrollbarEl);
		}
	);

	it("should respond to dynamic content changes", async () => {
		const t = await setup({ numParagraphs: 1, height: 100 });

		await expectNotExists(t.getScrollbarY());

		await t.numParagraphsInput.click();
		await userEvent.keyboard("20");
		await userEvent.keyboard(kbd.ENTER);

		await t.root.hover();

		await expectExists(t.getScrollbarY());
	});

	it("should respond to size changes", async () => {
		const t = await setup({ numParagraphs: 20, height: 400 });

		await expectNotExists(t.getScrollbarY());

		await t.heightInput.click();
		await t.heightInput.fill("100");
		await userEvent.keyboard(kbd.ENTER);

		await t.root.hover();

		await expectExists(t.getScrollbarY());
	});

	it.each(["always", "auto"] as const)(
		"should not schedule resize work that can outlive a %s ScrollArea",
		async (type) => {
			const warnings: unknown[][] = [];
			const consoleWarn = vi
				.spyOn(console, "warn")
				.mockImplementation((...args: unknown[]) => {
					warnings.push(args);
				});
			const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");

			try {
				const rendered = await render(ScrollAreaTest, {
					type,
					height: 5,
					numParagraphs: 10,
					wrapText: false,
				});
				const thumbHeight = () =>
					parseFloat(
						getComputedStyle(
							page.getByTestId("scrollbar-y").element()
						).getPropertyValue("--bits-scroll-area-thumb-height")
					);

				// a 5px viewport clamps the thumb to its 18px minimum
				await expect.poll(thumbHeight).toBe(18);

				setTimeoutSpy.mockClear();
				// a real resize, so the test does not depend on how the component observes it
				await rendered.rerender({ height: 100 });
				await expect.poll(thumbHeight).toBeGreaterThan(18);
				await rendered.unmount();

				expect(setTimeoutSpy.mock.calls.some(([, delay]) => delay === 10)).toBe(false);
				await new Promise<void>((resolve) => setTimeout(resolve, 20));
				expect(
					warnings.some((args) =>
						args.some((argument) => String(argument).includes("derived_inert"))
					)
				).toBe(false);
			} finally {
				setTimeoutSpy.mockRestore();
				consoleWarn.mockRestore();
			}
		}
	);

	it.each(["contain", "none"])(
		"should respect overscroll-behavior: %s for track wheel events",
		async (behavior) => {
			const t = await setup({
				type: "always",
				height: 100,
				numParagraphs: 10,
				wrapText: false,
			});
			const viewport = t.viewport.element() as HTMLElement;
			await expectExists(t.getThumbX());
			await expectExists(t.getThumbY());

			function wheel(target: Element, deltaX: number, deltaY: number) {
				const event = new WheelEvent("wheel", {
					bubbles: true,
					cancelable: true,
					deltaX,
					deltaY,
				});
				target.dispatchEvent(event);
				return event.defaultPrevented;
			}

			const vertical = t.getScrollbarY().element();
			const horizontal = t.getThumbX().element();

			viewport.style.overscrollBehaviorY = behavior;
			expect(wheel(vertical, -1, -60)).toBe(true);
			expect(wheel(vertical, -60, -1)).toBe(false);
			expect(wheel(vertical, -60, -60)).toBe(true);
			expect(wheel(vertical, 0, -60)).toBe(true);
			expect(wheel(horizontal, -60, -1)).toBe(false);

			viewport.style.overscrollBehavior = `${behavior} auto`;
			expect(wheel(horizontal, -60, -1)).toBe(true);
			expect(wheel(horizontal, -1, -60)).toBe(false);
			expect(wheel(horizontal, -60, -60)).toBe(true);
			expect(wheel(horizontal, -60, 0)).toBe(true);
			expect(wheel(horizontal, 0, -60)).toBe(false);
			expect(wheel(vertical, -1, -60)).toBe(false);
		}
	);

	it("should allow wheel scrolling", async () => {
		if (navigator.userAgent.includes("WebKit")) {
			expect(true);
			return;
		}

		const t = await setup({ numParagraphs: 20, height: 100 });

		await t.viewport.hover({ position: { x: 50, y: 50 } });
		await expectExists(t.getScrollbarY());

		const initialScrollTop = t.viewport.element().scrollTop;

		await t.viewport.click({ position: { x: 50, y: 50 } });
		await userEvent.keyboard(kbd.ARROW_DOWN);

		await vi.waitFor(() =>
			expect(t.viewport.element().scrollTop).toBeGreaterThan(initialScrollTop)
		);
	});

	it("should handle both scrollbars simultaneously", async () => {
		if (navigator.userAgent.includes("WebKit")) {
			expect(true);
			return;
		}

		const t = await setup({ wrapText: false, numParagraphs: 20, height: 100, width: 50 });

		await t.root.hover();

		await expectExists(t.getScrollbarX());
		await expectExists(t.getScrollbarY());
		await expectExists(t.getCorner());

		const initialScrollTop = t.viewport.element().scrollTop;
		const initialScrollLeft = t.viewport.element().scrollLeft;

		await t.viewport.click();
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await userEvent.keyboard(kbd.ARROW_RIGHT);

		await vi.waitFor(() =>
			expect(t.viewport.element().scrollTop).toBeGreaterThan(initialScrollTop)
		);
		await vi.waitFor(() =>
			expect(t.viewport.element().scrollLeft).toBeGreaterThan(initialScrollLeft)
		);
	});

	it("should handle keyboard navigation", async () => {
		if (navigator.userAgent.includes("WebKit")) {
			expect(true);
			return;
		}
		const t = await setup({ numParagraphs: 20, height: 100 });

		await t.root.hover({ position: { x: 10, y: 10 } });
		await expectExists(t.getScrollbarY());

		await t.viewport.click();

		const initialScrollTop = t.viewport.element().scrollTop;

		await userEvent.keyboard(kbd.ARROW_DOWN);
		await vi.waitFor(() =>
			expect(t.viewport.element().scrollTop).toBeGreaterThan(initialScrollTop)
		);

		await userEvent.keyboard(kbd.PAGE_DOWN);
		await vi.waitFor(() =>
			expect(t.viewport.element().scrollTop).toBeGreaterThan(initialScrollTop)
		);

		await userEvent.keyboard(kbd.END);
		await vi.waitFor(() =>
			expect(t.viewport.element().scrollTop).toBeGreaterThan(initialScrollTop)
		);

		await userEvent.keyboard(kbd.HOME);
		await vi.waitFor(() => expect(t.viewport.element().scrollTop).toBe(0));
	});

	it("should handle RTL direction", async () => {
		if (navigator.userAgent.includes("WebKit")) {
			expect(true);
			return;
		}

		const t = await setup({ dir: "rtl", wrapText: false, numParagraphs: 1, width: 50 });

		await t.root.hover();
		const scrollbarX = t.getScrollbarX();
		await expectExists(scrollbarX);

		const initialScrollLeft = t.viewport.element().scrollLeft;

		await t.viewport.click();
		await userEvent.keyboard(kbd.ARROW_LEFT);

		await vi.waitFor(() => expect(t.viewport.element().scrollLeft).not.toBe(initialScrollLeft));
	});

	it("should restore webkitUserSelect when pointer capture is lost without pointerup", async () => {
		document.body.style.webkitUserSelect = "";

		const t = await setup({ type: "always", numParagraphs: 20, height: 100 });

		await expectExists(t.getScrollbarY());
		const scrollbar = t.getScrollbarY().element();

		expect(document.body.style.webkitUserSelect).toBe("");

		const rect = scrollbar.getBoundingClientRect();
		const pointerdownEvent = new PointerEvent("pointerdown", {
			bubbles: true,
			cancelable: true,
			pointerId: 1,
			button: 0,
			clientX: rect.left + 5,
			clientY: rect.top + 20,
		});
		scrollbar.dispatchEvent(pointerdownEvent);

		expect(document.body.style.webkitUserSelect).toBe("none");

		const lostCaptureEvent = new PointerEvent("lostpointercapture", {
			bubbles: true,
			cancelable: true,
			pointerId: 1,
		});
		scrollbar.dispatchEvent(lostCaptureEvent);

		expect(document.body.style.webkitUserSelect).toBe("");
	});
	it("should clear pending scroll timers and the thumb rAF loop on unmount (#2253)", async () => {
		const scheduled = new Set<number>();
		const cleared = new Set<number>();
		const origSetTimeout = window.setTimeout;
		const origClearTimeout = window.clearTimeout;
		const setTimeoutSpy = vi.spyOn(window, "setTimeout").mockImplementation(((
			fn: TimerHandler,
			ms?: number,
			...args: unknown[]
		) => {
			const id = origSetTimeout(fn, ms, ...args);
			if (ms === 100) scheduled.add(id);
			return id;
		}) as typeof setTimeout);
		const clearTimeoutSpy = vi.spyOn(window, "clearTimeout").mockImplementation((id) => {
			if (typeof id === "number") cleared.add(id);
			origClearTimeout(id);
		});
		const rafSpy = vi.spyOn(window, "requestAnimationFrame");

		try {
			const { unmount } = await render(ScrollAreaTest, {
				type: "scroll",
				numParagraphs: 20,
				height: 100,
			});
			const viewport = page.getByTestId("viewport").element() as HTMLElement;

			async function scrollBy(delta: number) {
				const scrolled = new Promise((r) =>
					viewport.addEventListener("scroll", r, { once: true })
				);
				viewport.scrollTop += delta;
				await scrolled;
			}

			await scrollBy(20);
			await expectExists(page.getByTestId("thumb-y"));
			// the thumb is mounted now, so this scroll starts its rAF loop
			await scrollBy(20);
			expect(scheduled.size).toBeGreaterThan(0);

			unmount();

			// every pending 100ms debounce timer is cancelled on teardown
			for (const id of scheduled) expect(cleared.has(id)).toBe(true);

			// and the thumb's rAF loop stops rescheduling itself
			await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
			const rafCalls = rafSpy.mock.calls.length;
			await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
			expect(rafSpy.mock.calls.length - rafCalls).toBe(2);
		} finally {
			setTimeoutSpy.mockRestore();
			clearTimeoutSpy.mockRestore();
			rafSpy.mockRestore();
		}
	});
});
