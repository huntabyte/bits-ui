import { expect, it, vi, describe } from "vitest";
import { render } from "vitest-browser-svelte";
import { mount, unmount, flushSync, type Component } from "svelte";
import { getTestKbd } from "../utils.js";
import PopoverTest, { type PopoverTestProps } from "./popover-test.svelte";
import PopoverForceMountTest, {
	type PopoverForceMountTestProps,
} from "./popover-force-mount-test.svelte";
import PopoverSiblingsTest from "./popover-siblings-test.svelte";
import {
	expectExists,
	expectNotExists,
	observeTransitionAttrs,
	waitForDismissibleLayer,
} from "../browser-utils";
import { page, userEvent } from "vitest/browser";
import PopoverMultipleTriggersTest from "./popover-multiple-triggers-test.svelte";
import PopoverOverlayTest from "./popover-overlay-test.svelte";
import PopoverHoverTest, { type PopoverHoverTestProps } from "./popover-hover-test.svelte";
import PopoverHiddenTriggerTabsTest from "./popover-hidden-trigger-tabs-test.svelte";
import PopoverScrollJitterTest from "./popover-scroll-jitter-test.svelte";
import PopoverHideWhenDetachedTest from "./popover-hide-when-detached-test.svelte";
import PopoverEditorToolbarTest from "./popover-editor-toolbar-test.svelte";
import PopoverLateTriggerTest from "./popover-late-trigger-test.svelte";

const kbd = getTestKbd();

async function setup(
	props: PopoverTestProps | PopoverForceMountTestProps = {},
	component: Component = PopoverTest
) {
	await render(component, { ...props });

	const trigger = page.getByTestId("trigger");
	function getContent() {
		return page.getByTestId("content");
	}
	return { trigger, getContent };
}

async function open(props: PopoverTestProps = {}, openWith: "click" | (string & {}) = "click") {
	const t = await setup(props);
	await expectNotExists(t.getContent());
	if (openWith === "click") {
		await t.trigger.click();
	} else {
		(t.trigger.element() as HTMLElement).focus();
		await userEvent.keyboard(openWith);
	}
	await expectExists(t.getContent());
	await waitForDismissibleLayer(t.getContent());
	const content = page.getByTestId("content");
	return { content, ...t };
}

function nextFrame() {
	return new Promise<void>((resolve) => {
		window.requestAnimationFrame(() => resolve());
	});
}

it("should have bits data attrs", async () => {
	await open();
	const parts = ["trigger", "content", "close", "arrow"];

	for (const part of parts) {
		const el = page.getByTestId(part);
		await expect.element(el).toHaveAttribute(`data-popover-${part}`);
	}
});

it("should not render the internal `forceMount` prop as an attribute on the content", async () => {
	const t = await open();
	await expect.element(t.content).not.toHaveAttribute("forcemount");
});

it("should not render the internal `forceMount` prop as an attribute on the content (force mounted)", async () => {
	const t = await setup({}, PopoverForceMountTest);
	await expectExists(t.getContent());
	await expect.element(t.getContent()).not.toHaveAttribute("forcemount");
});

it("should apply custom style prop to content", async () => {
	const t = await open({
		contentProps: {
			style: { backgroundColor: "rgb(255, 0, 0)" },
		},
	});
	const contentEl = t.content.element() as HTMLElement;
	expect(contentEl.style.backgroundColor).toBe("rgb(255, 0, 0)");
});

it("should apply custom style prop to content (static)", async () => {
	const t = await setup(
		{
			contentProps: {
				style: { backgroundColor: "rgb(0, 255, 0)" },
			},
		},
		PopoverForceMountTest
	);
	await expectExists(t.getContent());
	const contentEl = t.getContent().element() as HTMLElement;
	expect(contentEl.style.backgroundColor).toBe("rgb(0, 255, 0)");
});

it("should set role=dialog on content to match the trigger's aria-haspopup", async () => {
	const t = await open();
	await expect.element(t.trigger).toHaveAttribute("aria-haspopup", "dialog");
	await expect.element(t.content).toHaveAttribute("role", "dialog");
});

it("should set role=dialog on content (static)", async () => {
	const t = await setup({}, PopoverForceMountTest);
	await expectExists(t.getContent());
	await expect.element(t.getContent()).toHaveAttribute("role", "dialog");
});

it("should allow overriding the content role", async () => {
	const t = await open({ contentProps: { role: "region" } });
	await expect.element(t.content).toHaveAttribute("role", "region");
});

it("should have bits data attrs for overlay", async () => {
	await open({ withOverlay: true });
	const overlay = page.getByTestId("overlay");
	await expect.element(overlay).toHaveAttribute("data-popover-overlay");
});

it("should apply transition attrs to content and overlay during open and close", async () => {
	await render(PopoverTest, {
		withOverlay: true,
		contentProps: { forceMount: true },
		overlayProps: { forceMount: true },
	});

	const trigger = page.getByTestId("trigger");
	const contentObserver = observeTransitionAttrs(page.getByTestId("content").element());
	const overlayObserver = observeTransitionAttrs(page.getByTestId("overlay").element());

	await trigger.click();
	await vi.waitFor(() =>
		expect(contentObserver.history.some((entry) => entry.starting)).toBe(true)
	);
	await vi.waitFor(() =>
		expect(overlayObserver.history.some((entry) => entry.starting)).toBe(true)
	);

	await trigger.click();
	await vi.waitFor(() =>
		expect(contentObserver.history.some((entry) => entry.ending)).toBe(true)
	);
	await vi.waitFor(() =>
		expect(overlayObserver.history.some((entry) => entry.ending)).toBe(true)
	);

	contentObserver.disconnect();
	overlayObserver.disconnect();
});

it("should open on click", async () => {
	await open();
});

it("should open on enter", async () => {
	await open({}, kbd.ENTER);
});

it("should open on space", async () => {
	await open({}, kbd.SPACE);
});

it("should close on escape keydown by default", async () => {
	const t = await open();
	await userEvent.keyboard(kbd.ESCAPE);
	await expectNotExists(t.getContent());
});

it("should close on outside click", async () => {
	const mockFn = vi.fn();
	await open({
		contentProps: { onInteractOutside: mockFn },
	});

	await page.getByTestId("outside").click({ force: true });
	await vi.waitFor(() => expect(mockFn).toHaveBeenCalledTimes(1));

	vi.resetAllMocks();
});

it("should close before content visibly jumps to viewport origin when outside interaction hides the trigger", async () => {
	await render(PopoverHiddenTriggerTabsTest);

	await page.getByTestId("trigger").click();
	await expectExists(page.getByTestId("content"));
	await waitForDismissibleLayer(page.getByTestId("content"));
	await expect.element(page.getByTestId("open-binding")).toMatchTextContent("true");

	const content = page.getByTestId("content").element() as HTMLElement;
	const wrapper = content.parentElement as HTMLElement;
	const initialRect = wrapper.getBoundingClientRect();
	expect(initialRect.left).toBeGreaterThan(100);
	expect(initialRect.top).toBeGreaterThan(100);

	let sawVisibleTopLeftJump = false;
	const markIfVisibleTopLeft = () => {
		if (!document.body.contains(wrapper)) return;
		const rect = wrapper.getBoundingClientRect();
		const style = window.getComputedStyle(wrapper);
		const isVisible =
			style.visibility !== "hidden" &&
			style.display !== "none" &&
			style.opacity !== "0" &&
			style.pointerEvents !== "none";
		if (isVisible && rect.left < 20 && rect.top < 20) {
			sawVisibleTopLeftJump = true;
		}
	};

	let stopSampling = false;
	const sample = () => {
		if (stopSampling) return;
		markIfVisibleTopLeft();
		window.requestAnimationFrame(sample);
	};
	window.requestAnimationFrame(sample);

	const observer = new MutationObserver(() => {
		markIfVisibleTopLeft();
	});
	observer.observe(wrapper, { attributes: true, attributeFilter: ["style"] });

	await page.getByTestId("tab-other").click();

	await expectNotExists(page.getByTestId("content"));
	await expect.element(page.getByTestId("open-binding")).toMatchTextContent("false");

	stopSampling = true;
	observer.disconnect();

	expect(sawVisibleTopLeftJump).toBe(false);
});

it("should stay stably anchored during tiny page scroll bursts when preventScroll is false", async () => {
	await render(PopoverScrollJitterTest);

	window.scrollTo(0, 480);
	for (let i = 0; i < 3; i++) {
		await nextFrame();
	}

	await page.getByTestId("trigger").click();
	await expectExists(page.getByTestId("content"));

	const triggerEl = page.getByTestId("trigger").element() as HTMLElement;
	const contentEl = page.getByTestId("content").element() as HTMLElement;
	const wrapperEl = contentEl.parentElement as HTMLElement;
	function getGap() {
		const triggerRect = triggerEl.getBoundingClientRect();
		const wrapperRect = wrapperEl.getBoundingClientRect();
		return wrapperRect.top - triggerRect.bottom;
	}

	const initialSpaceBelow = window.innerHeight - triggerEl.getBoundingClientRect().bottom;
	expect(initialSpaceBelow).toBeGreaterThan(180);

	const baselineGap = getGap();
	const gaps = [baselineGap];
	const sideHistory = [contentEl.getAttribute("data-side") ?? ""];
	const sample = () => {
		gaps.push(getGap());
		sideHistory.push(contentEl.getAttribute("data-side") ?? "");
	};

	const observer = new MutationObserver(() => {
		sample();
	});
	observer.observe(wrapperEl, { attributes: true, attributeFilter: ["style"] });

	window.scrollTo({ top: window.scrollY + 40, behavior: "smooth" });
	for (let i = 0; i < 90; i++) {
		await nextFrame();
		sample();
	}

	window.scrollTo({ top: window.scrollY - 40, behavior: "smooth" });
	for (let i = 0; i < 90; i++) {
		await nextFrame();
		sample();
	}
	observer.disconnect();

	const maxGapDrift = Math.max(...gaps.map((gap) => Math.abs(gap - baselineGap)));
	expect([...new Set(sideHistory)]).toEqual(["bottom"]);
	expect(maxGapDrift).toBeLessThanOrEqual(0.3);
});

it("should not close when clicking within bounds", async () => {
	const mockFn = vi.fn();
	const t = await open({
		contentProps: { onInteractOutside: mockFn },
	});

	await t.getContent().click();

	await expectExists(t.getContent());
});

it("should close when the close button is clicked", async () => {
	const t = await open();
	await page.getByTestId("close").click();
	await expectNotExists(t.getContent());
});

it("should portal to the body by default", async () => {
	const t = await open();
	const contentWrapper = t.getContent().element()?.parentElement;
	expect(contentWrapper?.parentElement).toBe(document.body);
});

it("should portal to a custom element if specified", async () => {
	const t = await open({ portalProps: { to: "#portal-target" } });
	const portalTarget = page.getByTestId("portal-target").element() as HTMLElement;
	const contentWrapper = t.getContent().element()?.parentElement;
	expect(contentWrapper?.parentElement).toBe(portalTarget);
});

it("should not portal if `disabled` is passed to the portal ", async () => {
	const t = await open({
		portalProps: {
			disabled: true,
		},
	});
	const main = page.getByTestId("main").element() as HTMLElement;
	const contentWrapper = t.getContent().element()?.parentElement;
	expect(contentWrapper?.parentElement).toBe(main);
});

it("should allow ignoring the escapeKeydownBehavior ", async () => {
	const t = await open({
		contentProps: {
			escapeKeydownBehavior: "ignore",
		},
	});
	await userEvent.keyboard(kbd.ESCAPE);
	await expectExists(t.getContent());
});

it("should allow cancelling the `onEscapeKeydown` event", async () => {
	let preventedCount = 0;
	const t = await open({
		contentProps: {
			escapeKeydownBehavior: "close",
			onEscapeKeydown: (e) => {
				if (preventedCount > 0) return;
				e.preventDefault();
				preventedCount++;
			},
		},
	});
	await userEvent.keyboard(kbd.ESCAPE);
	await expectExists(t.getContent());
	await userEvent.keyboard(kbd.ESCAPE);
	await expectNotExists(t.getContent());
});

it("should allow ignoring the interactOutsideBehavior", async () => {
	const t = await open({
		contentProps: {
			interactOutsideBehavior: "ignore",
		},
	});
	await page.getByTestId("outside").click({ force: true });
	await expectExists(t.getContent());
});

it("should allow binding the `open` prop", async () => {
	const t = await open();
	const binding = page.getByTestId("binding");
	await expect.element(binding).toMatchTextContent("true");
	await userEvent.keyboard(kbd.ESCAPE);
	await expectNotExists(t.getContent());
	await expect.element(binding).toMatchTextContent("false");
	await binding.click();
	await expectExists(t.getContent());
	await expect.element(binding).toMatchTextContent("true");
});

it("should forceMount the content when `forceMount` is true", async () => {
	const t = await setup({}, PopoverForceMountTest);

	await expectExists(t.getContent());
});

it("should not pass an invalid `z-index: undefined` in the child snippet's wrapperProps style", async () => {
	// read the raw string, since browsers drop the invalid declaration from the DOM style
	setup({}, PopoverForceMountTest);
	const text = page.getByTestId("content-text");
	await expect
		.element(text)
		.toHaveAttribute("data-wrapper-style", expect.stringContaining("z-index"));
	expect(text.element().getAttribute("data-wrapper-style")).not.toMatch(/z-index:\s*undefined/);
});

it("should forceMount the content when `forceMount` is true and the `open` snippet prop is used to conditionally render the content", async () => {
	const t = await setup({ withOpenCheck: true }, PopoverForceMountTest);
	await expectNotExists(t.getContent());
	await page.getByTestId("trigger").click();
	await expectExists(t.getContent());
});

it("should apply the content z-index to the wrapper when force-mounted content opens after mounting closed", async () => {
	await render(PopoverForceMountTest, { contentProps: { style: "z-index: 50" } });
	const wrapper = () =>
		document.querySelector<HTMLElement>("[data-bits-floating-content-wrapper]");
	await expect.poll(() => wrapper()).not.toBeNull();
	await page.getByTestId("trigger").click();
	await expect.element(page.getByTestId("content")).toHaveAttribute("data-state", "open");
	await expect.poll(() => wrapper()?.style.zIndex).toBe("50");
});

it("should correctly handle focus when closing one popover by clicking another popover's trigger", async () => {
	await render(PopoverSiblingsTest);
	await page.getByTestId("open-1").click();
	await expectExists(page.getByTestId("content-1"));
	await waitForDismissibleLayer(page.getByTestId("content-1"));
	await page.getByTestId("open-2").click();
	await expectNotExists(page.getByTestId("content-1"));
	await expectExists(page.getByTestId("content-2"));
	await waitForDismissibleLayer(page.getByTestId("content-2"));
	await expect.element(page.getByTestId("close-2")).toHaveFocus();
	await page.getByTestId("open-3").click();
	await expectNotExists(page.getByTestId("content-2"));
	await expectExists(page.getByTestId("content-3"));
	await expect.element(page.getByTestId("close-3")).toHaveFocus();
	await page.getByTestId("close-3").click();
	await expectNotExists(page.getByTestId("content-3"));
});

it("should restore focus to the trigger that opened the popover", async () => {
	await render(PopoverMultipleTriggersTest);
	await page.getByTestId("trigger-1").click();
	await expectExists(page.getByTestId("content"));
	await userEvent.keyboard(kbd.ESCAPE);
	await expect.element(page.getByTestId("trigger-1")).toHaveFocus();

	await page.getByTestId("trigger-2").click();
	await expectExists(page.getByTestId("content"));
	await userEvent.keyboard(kbd.ESCAPE);
	await expect.element(page.getByTestId("trigger-2")).toHaveFocus();

	await page.getByTestId("trigger-3").click();
	await expectExists(page.getByTestId("content"));
	await userEvent.keyboard(kbd.ESCAPE);
	await expect.element(page.getByTestId("trigger-3")).toHaveFocus();
});

describe("triggers that mount after the root", () => {
	async function expectAnchoredTo(triggerId: string) {
		const trigger = page.getByTestId(triggerId);
		await trigger.click();
		const content = page.getByTestId("content");
		await expectExists(content);
		await expect
			.poll(() => {
				const t = (trigger.element() as HTMLElement).getBoundingClientRect();
				const c = (content.element() as HTMLElement).getBoundingClientRect();
				return Math.abs(c.top - t.bottom) < 20 && Math.abs(c.left - t.left) < 100;
			})
			.toBe(true);
		await userEvent.keyboard(kbd.ESCAPE);
		await expectNotExists(content);
	}

	it("should anchor the content to a trigger mounted after the root", async () => {
		await render(PopoverLateTriggerTest);
		await page.getByTestId("toggle-first").click();
		await expectAnchoredTo("trigger-1");
	});

	it("should anchor the content to a trigger that remounts", async () => {
		await render(PopoverLateTriggerTest);
		await page.getByTestId("toggle-first").click();
		await page.getByTestId("toggle-first").click();
		await page.getByTestId("toggle-first").click();
		await expectAnchoredTo("trigger-1");
	});

	it("should keep anchoring to the first trigger after a second is added and removed", async () => {
		await render(PopoverLateTriggerTest);
		await page.getByTestId("toggle-first").click();
		await page.getByTestId("toggle-second").click();
		await expectAnchoredTo("trigger-2");
		await page.getByTestId("toggle-second").click();
		await expectNotExists(page.getByTestId("trigger-2"));
		await expectAnchoredTo("trigger-1");
	});
});

it("should render overlay when popover is open", async () => {
	await open({ withOverlay: true });
	await expectExists(page.getByTestId("overlay"));
});

it("should not render overlay when popover is closed", async () => {
	await setup({ withOverlay: true });
	await expectNotExists(page.getByTestId("overlay"));
});

it("should forceMount overlay when forceMount is true", async () => {
	await setup({ withOverlay: true, overlayProps: { forceMount: true } });
	await expectExists(page.getByTestId("overlay"));
});

it("should have correct data-state attribute on overlay when open", async () => {
	await open({ withOverlay: true });
	const overlay = page.getByTestId("overlay");
	await expect.element(overlay).toHaveAttribute("data-state", "open");
});

it("should have correct data-state attribute on overlay when closed with forceMount", async () => {
	await setup({ withOverlay: true, overlayProps: { forceMount: true } });
	const overlay = page.getByTestId("overlay");
	await expect.element(overlay).toHaveAttribute("data-state", "closed");
});

it("should portal overlay along with content by default", async () => {
	await open({ withOverlay: true });
	const overlay = page.getByTestId("overlay").element();
	expect(overlay?.parentElement).toBe(document.body);
});

it("should portal overlay to custom element if specified", async () => {
	await open({ withOverlay: true, portalProps: { to: "#portal-target" } });
	const portalTarget = page.getByTestId("portal-target").element() as HTMLElement;
	const overlay = page.getByTestId("overlay").element();
	expect(overlay?.parentElement).toBe(portalTarget);
});

it("should render overlay with child snippet", async () => {
	await render(PopoverOverlayTest, { withChild: true });
	await page.getByTestId("trigger").click();
	await expectExists(page.getByTestId("overlay-child"));
	await expect.element(page.getByTestId("overlay-child")).toHaveAttribute("data-popover-overlay");
});

it("should pass open snippet prop to overlay child", async () => {
	await render(PopoverOverlayTest, { withChild: true });
	const trigger = page.getByTestId("trigger");
	await trigger.click();
	await expectExists(page.getByTestId("overlay-child"));
	await expect.element(page.getByTestId("overlay-child")).toHaveAttribute("data-open", "true");

	await userEvent.keyboard(kbd.ESCAPE);
	await expectNotExists(page.getByTestId("overlay-child"));
});

it("should pass open snippet prop to overlay children", async () => {
	await render(PopoverOverlayTest, { withChild: true, overlayProps: { forceMount: true } });
	const overlayChild = page.getByTestId("overlay-child");
	await expect.element(overlayChild).toHaveAttribute("data-open", "false");

	await page.getByTestId("trigger").click();
	await expect.element(overlayChild).toHaveAttribute("data-open", "true");
});

it("should keep focus on an external editor when the trigger prevents mousedown focus", async () => {
	await render(PopoverEditorToolbarTest);
	(page.getByTestId("editor").element() as HTMLElement).focus();
	await page.getByTestId("trigger").click();
	await expectExists(page.getByTestId("content"));
	await expect.element(page.getByTestId("editor")).toHaveFocus();
});

describe("openOnHover", () => {
	async function setupHover(props: PopoverHoverTestProps = {}) {
		await render(PopoverHoverTest, { ...props });

		const trigger = page.getByTestId("trigger");
		function getContent() {
			return page.getByTestId("content");
		}
		return { trigger, getContent };
	}

	it("should open on hover when openOnHover is true", async () => {
		const t = await setupHover({ triggerProps: { openOnHover: true, openDelay: 0 } });
		await expectNotExists(t.getContent());

		await t.trigger.hover();
		await expectExists(t.getContent());
	});

	it("should not open on hover when openOnHover is false (default)", async () => {
		const t = await setupHover({});
		await expectNotExists(t.getContent());

		await t.trigger.hover();
		await expectNotExists(t.getContent());
	});

	it("should respect openDelay before opening", async () => {
		const t = await setupHover({ triggerProps: { openOnHover: true, openDelay: 100 } });
		await expectNotExists(t.getContent());

		await t.trigger.hover();
		// should not be open immediately
		await expectNotExists(t.getContent());

		// wait for delay
		await vi.waitFor(
			async () => {
				await expectExists(t.getContent());
			},
			{ timeout: 200 }
		);
	});

	it("should close on hover out when no interaction", async () => {
		const t = await setupHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 0 },
		});

		await t.trigger.hover();
		await expectExists(t.getContent());

		// hover outside
		await page.getByTestId("outside").hover();
		await expectNotExists(t.getContent());
	});

	it("should respect closeDelay before closing", async () => {
		const t = await setupHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 100 },
		});

		await t.trigger.hover();
		await expectExists(t.getContent());

		// hover outside
		await page.getByTestId("outside").hover();
		// should still be open immediately after leaving
		await expectExists(t.getContent());

		// wait for close delay
		await vi.waitFor(
			async () => {
				await expectNotExists(t.getContent());
			},
			{ timeout: 200 }
		);
	});

	it("should stay open when moving from trigger to content (grace area)", async () => {
		const t = await setupHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 0 },
		});

		await t.trigger.hover();
		await expectExists(t.getContent());

		// move to content
		await t.getContent().hover();
		await expectExists(t.getContent());
	});

	it("should stay open when moving from content back to trigger", async () => {
		const t = await setupHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 0 },
		});

		await t.trigger.hover();
		await expectExists(t.getContent());

		// move to content
		await t.getContent().hover();
		await expectExists(t.getContent());

		// move back to trigger - should stay open without flickering
		await t.trigger.hover();
		await expectExists(t.getContent());
	});

	it("should close when leaving content without interaction", async () => {
		const t = await setupHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 0 },
		});

		await t.trigger.hover();
		await expectExists(t.getContent());

		// move to content then outside
		await t.getContent().hover();
		await expectExists(t.getContent());

		await page.getByTestId("outside").hover();
		await expectNotExists(t.getContent());
	});

	it("should stay open after clicking trigger while hovering (converts to click-opened)", async () => {
		const t = await setupHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 0 },
		});

		await t.trigger.hover();
		await expectExists(t.getContent());

		// click while hovering
		await t.trigger.click();

		// move outside - should stay open since it's now click-opened
		await page.getByTestId("outside").hover();
		await expectExists(t.getContent());
	});

	it("should stay open after clicking inside content (interaction)", async () => {
		const t = await setupHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 0 },
		});

		await t.trigger.hover();
		await expectExists(t.getContent());

		// click inside content
		await page.getByTestId("content-text").click();

		// move outside - should stay open due to interaction
		await page.getByTestId("outside").hover();
		await expectExists(t.getContent());
	});

	it("should stay open after focusing interactive element inside content", async () => {
		const t = await setupHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 0 },
		});

		await t.trigger.hover();
		await expectExists(t.getContent());

		// focus the button inside content
		(page.getByTestId("focusable-button").element() as HTMLElement).focus();

		// move outside - should stay open due to interaction
		await page.getByTestId("outside").hover();
		await expectExists(t.getContent());
	});

	it("should close on escape even when hover-opened", async () => {
		const t = await setupHover({ triggerProps: { openOnHover: true, openDelay: 0 } });

		await t.trigger.hover();
		await expectExists(t.getContent());

		await userEvent.keyboard(kbd.ESCAPE);
		await expectNotExists(t.getContent());
	});

	it("should close on outside click even when hover-opened", async () => {
		const t = await setupHover({ triggerProps: { openOnHover: true, openDelay: 0 } });

		await t.trigger.hover();
		await expectExists(t.getContent());

		await page.getByTestId("outside").click({ force: true });
		await expectNotExists(t.getContent());
	});

	it("should still open via click when openOnHover is true", async () => {
		const t = await setupHover({ triggerProps: { openOnHover: true, openDelay: 300 } });
		await expectNotExists(t.getContent());

		// click should open immediately without waiting for hover delay
		await t.trigger.click();
		await expectExists(t.getContent());
	});

	it("should still open via keyboard when openOnHover is true", async () => {
		const t = await setupHover({ triggerProps: { openOnHover: true, openDelay: 300 } });
		await expectNotExists(t.getContent());

		// keyboard should open immediately
		(t.trigger.element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ENTER);
		await expectExists(t.getContent());
	});

	it("should cancel open timeout if pointer leaves before delay completes", async () => {
		const t = await setupHover({ triggerProps: { openOnHover: true, openDelay: 200 } });
		await expectNotExists(t.getContent());

		await t.trigger.hover();
		// leave before delay
		await page.getByTestId("outside").hover();

		// wait longer than the delay
		await new Promise((r) => setTimeout(r, 300));
		// should not have opened
		await expectNotExists(t.getContent());
	});

	it("should cancel close timeout if pointer re-enters before delay completes", async () => {
		const t = await setupHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 200 },
		});

		await t.trigger.hover();
		await expectExists(t.getContent());

		// leave then quickly re-enter
		await page.getByTestId("outside").hover();
		await t.trigger.hover();

		// wait longer than close delay
		await new Promise((r) => setTimeout(r, 300));
		// should still be open
		await expectExists(t.getContent());
	});

	it("should close on second click and not reopen immediately via hover", async () => {
		const t = await setupHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 0 },
		});

		// hover opens
		await t.trigger.hover();
		await expectExists(t.getContent());

		// first click converts to click-based
		await t.trigger.click();
		await expectExists(t.getContent());

		// second click closes
		await t.trigger.click();
		await expectNotExists(t.getContent());

		// should not reopen via hover while mouse is still over trigger
		await new Promise((r) => setTimeout(r, 50));
		await expectNotExists(t.getContent());
	});

	it("should allow hover reopen after leaving and re-entering trigger", async () => {
		const t = await setupHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 0 },
		});

		// hover opens
		await t.trigger.hover();
		await expectExists(t.getContent());

		// first click converts
		await t.trigger.click();
		await expectExists(t.getContent());

		// second click closes
		await t.trigger.click();
		await expectNotExists(t.getContent());

		// leave trigger
		await page.getByTestId("outside").hover();

		// re-enter trigger - hover should work again
		await t.trigger.hover();
		await expectExists(t.getContent());
	});

	it("should allow click to explicitly reopen while in cooldown", async () => {
		const t = await setupHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 0 },
		});

		// hover opens
		await t.trigger.hover();
		await expectExists(t.getContent());

		// first click converts
		await t.trigger.click();

		// second click closes
		await t.trigger.click();
		await expectNotExists(t.getContent());

		// third click should explicitly reopen
		await t.trigger.click();
		await expectExists(t.getContent());
	});
});

describe("openOnHover with forceMount", () => {
	async function setupForceMountHover(props: PopoverForceMountTestProps = {}) {
		await render(PopoverForceMountTest, { withOpenCheck: true, ...props });

		const trigger = page.getByTestId("trigger");
		function getContent() {
			return page.getByTestId("content-text");
		}
		function getOutside() {
			return page.getByTestId("outside");
		}
		return { trigger, getContent, getOutside };
	}

	it("should open on hover when openOnHover is true", async () => {
		const t = await setupForceMountHover({ triggerProps: { openOnHover: true, openDelay: 0 } });
		await expectNotExists(t.getContent());

		await t.trigger.hover();
		await expectExists(t.getContent());
	});

	it("should not open on hover when openOnHover is false (default)", async () => {
		const t = await setupForceMountHover({});
		await expectNotExists(t.getContent());

		await t.trigger.hover();
		await expectNotExists(t.getContent());
	});

	it("should respect openDelay before opening", async () => {
		const t = await setupForceMountHover({
			triggerProps: { openOnHover: true, openDelay: 100 },
		});
		await expectNotExists(t.getContent());

		await t.trigger.hover();
		// should not be open immediately
		await expectNotExists(t.getContent());

		// wait for delay
		await vi.waitFor(
			async () => {
				await expectExists(t.getContent());
			},
			{ timeout: 200 }
		);
	});

	it("should close on hover out when no interaction", async () => {
		const t = await setupForceMountHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 0 },
		});

		await t.trigger.hover();
		await expectExists(t.getContent());

		// hover outside
		await t.getOutside().hover();
		await expectNotExists(t.getContent());
	});

	it("should reopen on second hover after closing via hover out (forceMount)", async () => {
		const t = await setupForceMountHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 0 },
		});

		// first hover opens
		await t.trigger.hover();
		await expectExists(t.getContent());

		// hover out closes
		await t.getOutside().hover();
		await expectNotExists(t.getContent());

		// second hover opens again
		await t.trigger.hover();
		await expectExists(t.getContent());
	});

	it("should respect closeDelay before closing", async () => {
		const t = await setupForceMountHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 100 },
		});

		await t.trigger.hover();
		await expectExists(t.getContent());

		// hover outside
		await t.getOutside().hover();
		// should still be open immediately after leaving
		await expectExists(t.getContent());

		// wait for close delay
		await vi.waitFor(
			async () => {
				await expectNotExists(t.getContent());
			},
			{ timeout: 200 }
		);
	});

	it("should stay open when moving from trigger to content (grace area)", async () => {
		const t = await setupForceMountHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 0 },
		});

		await t.trigger.hover();
		await expectExists(t.getContent());

		// move to content
		await t.getContent().hover();
		await expectExists(t.getContent());
	});

	it("should stay open when moving from content back to trigger", async () => {
		const t = await setupForceMountHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 0 },
		});

		await t.trigger.hover();
		await expectExists(t.getContent());

		// move to content
		await t.getContent().hover();
		await expectExists(t.getContent());

		// move back to trigger - should stay open without flickering
		await t.trigger.hover();
		await expectExists(t.getContent());
	});

	it("should close when leaving content without interaction", async () => {
		const t = await setupForceMountHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 0 },
		});

		await t.trigger.hover();
		await expectExists(t.getContent());

		// move to content then outside
		await t.getContent().hover();
		await expectExists(t.getContent());

		await t.getOutside().hover();
		await expectNotExists(t.getContent());
	});

	it("should stay open after clicking trigger while hovering (converts to click-opened)", async () => {
		const t = await setupForceMountHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 0 },
		});

		await t.trigger.hover();
		await expectExists(t.getContent());

		// click while hovering
		await t.trigger.click();

		// move outside - should stay open since it's now click-opened
		await t.getOutside().hover();
		await expectExists(t.getContent());
	});

	it("should stay open after clicking inside content (interaction)", async () => {
		const t = await setupForceMountHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 0 },
		});

		await t.trigger.hover();
		await expectExists(t.getContent());

		// click inside content
		await t.getContent().click();

		// move outside - should stay open due to interaction
		await t.getOutside().hover();
		await expectExists(t.getContent());
	});

	it("should stay open after focusing interactive element inside content", async () => {
		const t = await setupForceMountHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 0 },
		});

		await t.trigger.hover();
		await expectExists(t.getContent());

		// focus the button inside content
		(page.getByTestId("focusable-button").element() as HTMLElement).focus();

		// move outside - should stay open due to interaction
		await t.getOutside().hover();
		await expectExists(t.getContent());
	});

	it("should close on escape even when hover-opened", async () => {
		const t = await setupForceMountHover({ triggerProps: { openOnHover: true, openDelay: 0 } });

		await t.trigger.hover();
		await expectExists(t.getContent());

		await userEvent.keyboard(kbd.ESCAPE);
		await expectNotExists(t.getContent());
	});

	it("should close on outside click even when hover-opened", async () => {
		const t = await setupForceMountHover({ triggerProps: { openOnHover: true, openDelay: 0 } });

		await t.trigger.hover();
		await expectExists(t.getContent());

		await t.getOutside().click({ force: true });
		await expectNotExists(t.getContent());
	});

	it("should still open via click when openOnHover is true", async () => {
		const t = await setupForceMountHover({
			triggerProps: { openOnHover: true, openDelay: 300 },
		});
		await expectNotExists(t.getContent());

		// click should open immediately without waiting for hover delay
		await t.trigger.click();
		await expectExists(t.getContent());
	});

	it("should still open via keyboard when openOnHover is true", async () => {
		const t = await setupForceMountHover({
			triggerProps: { openOnHover: true, openDelay: 300 },
		});
		await expectNotExists(t.getContent());

		// keyboard should open immediately
		(t.trigger.element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ENTER);
		await expectExists(t.getContent());
	});

	it("should cancel open timeout if pointer leaves before delay completes", async () => {
		const t = await setupForceMountHover({
			triggerProps: { openOnHover: true, openDelay: 200 },
		});
		await expectNotExists(t.getContent());

		await t.trigger.hover();
		// leave before delay
		await t.getOutside().hover();

		// wait longer than the delay
		await new Promise((r) => setTimeout(r, 300));
		// should not have opened
		await expectNotExists(t.getContent());
	});

	it("should cancel close timeout if pointer re-enters before delay completes", async () => {
		const t = await setupForceMountHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 200 },
		});

		await t.trigger.hover();
		await expectExists(t.getContent());

		// leave then quickly re-enter
		await t.getOutside().hover();
		await t.trigger.hover();

		// wait longer than close delay
		await new Promise((r) => setTimeout(r, 300));
		// should still be open
		await expectExists(t.getContent());
	});

	it("should close on second click and not reopen immediately via hover", async () => {
		const t = await setupForceMountHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 0 },
		});

		// hover opens
		await t.trigger.hover();
		await expectExists(t.getContent());

		// first click converts to click-based
		await t.trigger.click();
		await expectExists(t.getContent());

		// second click closes
		await t.trigger.click();
		await expectNotExists(t.getContent());

		// should not reopen via hover while mouse is still over trigger
		await new Promise((r) => setTimeout(r, 50));
		await expectNotExists(t.getContent());
	});

	it("should allow hover reopen after leaving and re-entering trigger", async () => {
		const t = await setupForceMountHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 0 },
		});

		// hover opens
		await t.trigger.hover();
		await expectExists(t.getContent());

		// first click converts
		await t.trigger.click();
		await expectExists(t.getContent());

		// second click closes
		await t.trigger.click();
		await expectNotExists(t.getContent());

		// leave trigger
		await t.getOutside().hover();

		// re-enter trigger - hover should work again
		await t.trigger.hover();
		await expectExists(t.getContent());
	});

	it("should allow click to explicitly reopen while in cooldown", async () => {
		const t = await setupForceMountHover({
			triggerProps: { openOnHover: true, openDelay: 0, closeDelay: 0 },
		});

		// hover opens
		await t.trigger.hover();
		await expectExists(t.getContent());

		// first click converts
		await t.trigger.click();

		// second click closes
		await t.trigger.click();
		await expectNotExists(t.getContent());

		// third click should explicitly reopen
		await t.trigger.click();
		await expectExists(t.getContent());
	});
});

async function runShadowTriggerPress(inShadow: boolean) {
	const host = document.body.appendChild(document.createElement("div"));
	const root: ParentNode = inShadow ? host.attachShadow({ mode: "open" }) : host;
	const app = root.appendChild(document.createElement("div"));
	const portalTo = root.appendChild(document.createElement("div"));
	const component = mount(PopoverTest, { target: app, props: { portalProps: { to: portalTo } } });
	const get = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
	try {
		await userEvent.click(get("trigger")!);
		await vi.waitFor(() => expect(get("content")).not.toBeNull());
		await new Promise((r) => setTimeout(r, 100));
		// real-user-like press: pointerdown, ~60ms, then click
		const rect = get("trigger")!.getBoundingClientRect();
		get("trigger")!.dispatchEvent(
			new PointerEvent("pointerdown", {
				bubbles: true,
				composed: true,
				pointerType: "mouse",
				button: 0,
				clientX: rect.left + rect.width / 2,
				clientY: rect.top + rect.height / 2,
			})
		);
		await new Promise((r) => setTimeout(r, 60));
		get("trigger")!.click();
		flushSync();
		await new Promise((r) => setTimeout(r, 300));
		return get("content") !== null;
	} finally {
		unmount(component);
		host.remove();
	}
}

it("popover light DOM: trigger press closes", async () => {
	expect(await runShadowTriggerPress(false)).toBe(false);
});

it("popover shadow DOM: trigger press closes", async () => {
	expect(await runShadowTriggerPress(true)).toBe(false);
});

it("shadow outside callback preserves trusted event properties and callable methods", async () => {
	const host = document.body.appendChild(document.createElement("div"));
	const root = host.attachShadow({ mode: "open" });
	const app = root.appendChild(document.createElement("div"));
	const portalTo = root.appendChild(document.createElement("div"));
	let observed: { target: EventTarget | null; trusted: boolean; prevented: boolean } | undefined;
	const component = mount(PopoverTest, {
		target: app,
		props: {
			portalProps: { to: portalTo },
			contentProps: {
				onInteractOutside(e) {
					e.composedPath();
					e.stopPropagation();
					e.preventDefault();
					observed = {
						target: e.target,
						trusted: e.isTrusted,
						prevented: e.defaultPrevented,
					};
				},
			},
		},
	});
	const get = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
	try {
		await userEvent.click(get("trigger")!);
		await vi.waitFor(() => expect(get("content")).not.toBeNull());
		await userEvent.click(get("outside")!);
		await vi.waitFor(() => expect(observed).toBeDefined());
		expect(observed!.target).toBe(host);
		expect(observed!.prevented).toBe(true);
		expect(observed!.trusted).toBe(true);
		expect(get("content")).not.toBeNull();
	} finally {
		await unmount(component);
		host.remove();
	}
});

it("trigger containing a shadow-root child closes the popover on press", async () => {
	const t = await render(PopoverTest);
	const trigger = t.getByTestId("trigger").element() as HTMLElement;
	const icon = trigger.appendChild(document.createElement("span"));
	const child = icon.attachShadow({ mode: "open" }).appendChild(document.createElement("span"));
	child.textContent = "icon";
	await userEvent.click(trigger);
	await expect.element(t.getByTestId("content")).toBeVisible();
	await new Promise((r) => setTimeout(r, 100));
	const rect = child.getBoundingClientRect();
	child.dispatchEvent(
		new PointerEvent("pointerdown", {
			bubbles: true,
			composed: true,
			pointerType: "mouse",
			button: 0,
			clientX: rect.left + rect.width / 2,
			clientY: rect.top + rect.height / 2,
		})
	);
	await new Promise((r) => setTimeout(r, 60));
	child.click();
	await new Promise((r) => setTimeout(r, 300));
	expect(document.querySelector('[data-testid="content"]')).toBeNull();
});

it("should hide the content when the trigger is scrolled out of a nested scroll container and `hideWhenDetached` is true", async () => {
	await render(PopoverHideWhenDetachedTest);
	const content = page.getByTestId("content");
	await expect.element(content).toBeVisible();

	const scroller = page.getByTestId("scroller").element() as HTMLElement;
	scroller.scrollTop = 200;
	// give the scroll event and the next position update time to land
	await new Promise((r) => setTimeout(r, 100));

	await expect.element(content).not.toBeVisible();
	scroller.scrollTop = 0;
	await expect.element(content).toBeVisible();
});

it("should not stack `collisionPadding` on the trigger's scroll container when checking `hideWhenDetached`", async () => {
	// the scroller starts 200px down; a 230px top padding clears the viewport edge but
	// would fully cover the trigger if it were added to the scroller's top edge instead
	await render(PopoverHideWhenDetachedTest, { collisionPadding: { top: 230 } });
	const content = page.getByTestId("content");
	const trigger = page.getByTestId("trigger").element() as HTMLElement;
	expect(trigger.getBoundingClientRect().bottom).toBeGreaterThan(230);
	await expect.element(content).toBeVisible();
	// let the position update land before asserting it didn't hide the content
	await new Promise((r) => setTimeout(r, 100));
	await expect.element(content).toBeVisible();
});

it("should keep the viewport as the collision boundary for non-portalled content inside a scroll container", async () => {
	await render(PopoverHideWhenDetachedTest, { portalDisabled: true });
	const content = page.getByTestId("content");
	await expect.element(content).toBeVisible();
	const wrapper = content.element().parentElement as HTMLElement;
	// the scroller is 100px tall; the viewport leaves far more room below the trigger
	await expect
		.poll(() => parseFloat(wrapper.style.getPropertyValue("--bits-floating-available-height")))
		.toBeGreaterThan(200);
});
