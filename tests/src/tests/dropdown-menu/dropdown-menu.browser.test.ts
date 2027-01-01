import { mount, unmount } from "svelte";
import DropdownMenuShadowTest from "./dropdown-menu-shadow-test.svelte";
import { expect, it, vi, afterEach, onTestFinished, describe } from "vitest";
import { render } from "vitest-browser-svelte";
import { page, userEvent } from "vitest/browser";
import { getTestKbd } from "../utils.js";
import type { DropdownMenuTestProps } from "./dropdown-menu-test.svelte";
import type { DropdownMenuForceMountTestProps } from "./dropdown-menu-force-mount-test.svelte";
import DropdownMenuForceMountTest from "./dropdown-menu-force-mount-test.svelte";
import {
	bodyPointerEventsOnRemoval,
	expectExists,
	expectNotExists,
	getPointerAwayFromSubmenuIntentClientCoords,
	getPointerLeaveTowardSubmenuClientCoords,
	getPointerMidpointTowardSubmenuClientCoords,
	waitForDismissibleLayer,
} from "../browser-utils";
import DropdownMenuTest from "./dropdown-menu-test.svelte";
import DropdownMenuInitiallyOpenTest from "./dropdown-menu-initially-open-test.svelte";
import DropdownMenuMultipleTest from "./dropdown-menu-multiple-test.svelte";
import DropdownMenuScrollPaddingTest from "./dropdown-menu-scroll-padding-test.svelte";
import DropdownMenuFieldsetDisabledTest from "./dropdown-menu-fieldset-disabled-test.svelte";
import DropdownMenuTooltipTriggerTest from "./dropdown-menu-tooltip-trigger-test.svelte";
import DropdownMenuScrollItemsTest from "./dropdown-menu-scroll-items-test.svelte";
import MenuSubDirectionTest from "./menu-sub-direction-test.svelte";
import DropdownMenuTextValueTest from "./dropdown-menu-text-value-test.svelte";
import DropdownMenuCheckboxGroupLimitTest from "./dropdown-menu-checkbox-group-limit-test.svelte";

const kbd = getTestKbd();
const OPEN_KEYS = [kbd.ENTER, kbd.ARROW_DOWN, kbd.SPACE];

type DropdownMenuSetupProps = (DropdownMenuTestProps | DropdownMenuForceMountTestProps) & {
	component?: typeof DropdownMenuTest | typeof DropdownMenuForceMountTest;
};

/**
 * Helper function to reduce boilerplate in tests
 */
async function setup(props: DropdownMenuSetupProps = {}) {
	const { component: comp = DropdownMenuTest, ...rest } = props;
	const t = await render(comp, { ...rest });
	const trigger = page.getByTestId("trigger");
	onTestFinished(() => t.unmount());

	const open = async () => {
		await trigger.click();
		await expectExists(page.getByTestId("content"));
	};
	return {
		...t,
		getContent: () => page.getByTestId("content"),
		getSubContent: () => page.getByTestId("sub-content"),
		open,
		trigger,
	};
}

async function open(props: DropdownMenuSetupProps = {}) {
	const t = await setup(props);
	await expectNotExists(t.getContent());
	await t.trigger.click();
	await expectExists(t.getContent());
	await waitForDismissibleLayer(t.getContent());
	return { ...t };
}

async function openWithKbd(props: DropdownMenuSetupProps = {}, key: string = kbd.ENTER) {
	const t = await setup(props);
	await expectNotExists(page.getByTestId("content"));
	(t.trigger.element() as HTMLElement).focus();
	await expect.element(t.trigger).toHaveFocus();
	await userEvent.keyboard(key);
	await expectExists(page.getByTestId("content"));
	await waitForDismissibleLayer(page.getByTestId("content"));
	return t;
}

async function openSubmenu(props: Awaited<ReturnType<typeof openWithKbd>>) {
	const t = props;
	await focusSubTrigger();

	await expectNotExists(t.getSubContent());
	await userEvent.keyboard(kbd.ARROW_RIGHT);
	await expectExists(t.getSubContent());
	await expect.element(page.getByTestId("sub-item")).toHaveFocus();

	return {
		...t,
	};
}

async function focusSubTrigger(): Promise<void> {
	const subtrigger = page.getByTestId("sub-trigger");
	if (subtrigger.element() === document.activeElement) return;
	await userEvent.keyboard(kbd.ARROW_DOWN);
	if (subtrigger.element() === document.activeElement) return;
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(subtrigger).toHaveFocus();
}

function holdOpenAutoFocusFrame() {
	const requestAnimationFrame = window.requestAnimationFrame;
	let heldFrame: FrameRequestCallback | undefined;

	return {
		onOpenAutoFocus() {
			window.requestAnimationFrame = (callback) => {
				window.requestAnimationFrame = requestAnimationFrame;
				heldFrame = callback;
				return -1;
			};
		},
		async release() {
			if (!heldFrame) throw new Error("Open autofocus frame was not scheduled");
			heldFrame(performance.now());
			await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
		},
		restore() {
			window.requestAnimationFrame = requestAnimationFrame;
		},
	};
}

afterEach(() => {
	vi.resetAllMocks();
});

it("should have bits data attrs", async () => {
	const t = await setup();
	await t.trigger.click();

	const parts = [
		"content",
		"trigger",
		"group",
		"group-heading",
		"separator",
		"sub-trigger",
		"item",
		"checkbox-item",
		"radio-group",
		"radio-item",
		"checkbox-group",
	];

	for (const part of parts) {
		const el = page.getByTestId(part);
		await expect.element(el).toHaveAttribute(`data-dropdown-menu-${part}`);
	}

	await page.getByTestId("sub-trigger").click();

	const subContent = page.getByTestId("sub-content");
	await expect.element(subContent).toHaveAttribute(`data-dropdown-menu-sub-content`);
});

it("should not expose the group heading and separator as groups", async () => {
	const t = await setup();
	await t.trigger.click();

	// The group itself is the only `group` in the menu — a heading is the group's
	// accessible name (referenced by `aria-labelledby`, which works off the id, not the
	// role), and a separator is a separator. Exposing either as `role="group"` puts empty
	// groups into the a11y tree. This also matches `Select`/`Command`, whose group
	// headings set no role at all.
	await expect.element(page.getByTestId("group")).toHaveAttribute("role", "group");
	await expect.element(page.getByTestId("separator")).toHaveAttribute("role", "separator");
	expect(page.getByTestId("group-heading").element().hasAttribute("role")).toBe(false);

	// The heading still names its group.
	const headingId = page.getByTestId("group-heading").element().id;
	await expect.element(page.getByTestId("group")).toHaveAttribute("aria-labelledby", headingId);
});

it.each(OPEN_KEYS)("should open when %s is pressed & respects binding", async (key) => {
	await openWithKbd({}, key);
	await expect.element(page.getByTestId("item")).toHaveFocus();
});

it("should open when clicked & respects binding", async () => {
	const t = await setup();
	const binding = page.getByTestId("binding");
	await expect.element(binding).toMatchTextContent("false");
	await t.trigger.click();
	await expectExists(page.getByTestId("content"));
	await expect.element(binding).toMatchTextContent("true");
});

it("should manage focus correctly when opened with pointer", async () => {
	await open();

	const item = page.getByTestId("item");
	await expect.element(item).not.toHaveFocus();

	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(item).toHaveFocus();
});

it("should manage focus correctly when opened with keyboard", async () => {
	const t = await setup();

	await expectNotExists(page.getByTestId("content"));

	(t.trigger.element() as HTMLElement).focus();
	await expect.element(t.trigger).toHaveFocus();
	await userEvent.keyboard(kbd.ENTER);

	await expectExists(page.getByTestId("content"));
	const item = page.getByTestId("item");
	await expect.element(item).toHaveFocus();
});

it("should open submenu with keyboard on subtrigger", async () => {
	await openWithKbd();

	await focusSubTrigger();
	await expectNotExists(page.getByTestId("sub-content"));
	await userEvent.keyboard(kbd.ARROW_RIGHT);
	await expectExists(page.getByTestId("sub-content"));
	await expect.element(page.getByTestId("sub-item")).toHaveFocus();
});

it("should not let delayed parent autofocus dismiss a focused submenu", async () => {
	const parentAutoFocus = holdOpenAutoFocusFrame();

	try {
		const t = await setup({
			contentProps: { onOpenAutoFocus: parentAutoFocus.onOpenAutoFocus },
		});

		await t.trigger.click();
		await expectExists(t.getContent());

		const subTrigger = page.getByTestId("sub-trigger");
		(subTrigger.element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ARROW_RIGHT);
		await expectExists(t.getSubContent());
		await waitForDismissibleLayer(t.getSubContent());

		const subItem = page.getByTestId("sub-item");
		await expect.element(subItem).toHaveFocus();
		await parentAutoFocus.release();

		await expect.element(t.getSubContent()).toBeInTheDocument();
		await expect.element(subItem).toHaveFocus();
	} finally {
		parentAutoFocus.restore();
	}
});

it("should not let delayed autofocus override focus already inside its scope", async () => {
	const autoFocus = holdOpenAutoFocusFrame();

	try {
		const t = await setup({
			contentProps: { onOpenAutoFocus: autoFocus.onOpenAutoFocus },
		});

		await t.trigger.click();
		await expectExists(t.getContent());

		const subTrigger = page.getByTestId("sub-trigger");
		(subTrigger.element() as HTMLElement).focus();
		await expect.element(subTrigger).toHaveFocus();
		await autoFocus.release();

		await expect.element(subTrigger).toHaveFocus();
	} finally {
		autoFocus.restore();
	}
});

it("should focus the content when opened with the keyboard while the trigger's tooltip is open", async () => {
	const t = await render(DropdownMenuTooltipTriggerTest);
	onTestFinished(() => t.unmount());
	await page.getByTestId("outside").click();

	const trigger = page.getByTestId("trigger");
	(trigger.element() as HTMLElement).focus();
	await expectExists(page.getByTestId("tooltip-content"));
	trigger.element().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));

	await expectExists(page.getByTestId("content"));
	await expect.element(page.getByTestId("item")).toHaveFocus();
});

it("should keep submenu open while pointer is moving toward it", async () => {
	const t = await open({
		subTriggerProps: { openDelay: 0 },
	});
	const subTrigger = page.getByTestId("sub-trigger");
	await subTrigger.click();
	await expectExists(t.getSubContent());

	const subTriggerEl = subTrigger.element() as HTMLElement;
	const subContentEl = t.getSubContent().element() as HTMLElement;
	const subContentWrapper = subContentEl.parentElement as HTMLElement;
	const triggerRect = subTriggerEl.getBoundingClientRect();
	const contentRect = subContentEl.getBoundingClientRect();
	const leaveToward = getPointerLeaveTowardSubmenuClientCoords(triggerRect, contentRect);
	const midToward = getPointerMidpointTowardSubmenuClientCoords(triggerRect, contentRect);

	subTriggerEl.dispatchEvent(
		new PointerEvent("pointerleave", {
			bubbles: true,
			pointerType: "mouse",
			clientX: leaveToward.x,
			clientY: leaveToward.y,
			relatedTarget: subContentWrapper,
		})
	);

	document.dispatchEvent(
		new PointerEvent("pointermove", {
			bubbles: true,
			pointerType: "mouse",
			clientX: midToward.x,
			clientY: midToward.y,
		})
	);

	await expectExists(t.getSubContent());
});

it("should close submenu when pointer intent changes away from submenu", async () => {
	const t = await open({
		subTriggerProps: { openDelay: 0 },
	});
	const subTrigger = page.getByTestId("sub-trigger");
	await subTrigger.click();
	await expectExists(t.getSubContent());

	const subTriggerEl = subTrigger.element() as HTMLElement;
	const subContentEl = t.getSubContent().element() as HTMLElement;
	const subContentWrapper = subContentEl.parentElement as HTMLElement;
	const triggerRect = subTriggerEl.getBoundingClientRect();
	const contentRect = subContentEl.getBoundingClientRect();
	const leavePt = getPointerMidpointTowardSubmenuClientCoords(triggerRect, contentRect);
	const awayFromSub = getPointerAwayFromSubmenuIntentClientCoords(triggerRect, contentRect);

	subTriggerEl.dispatchEvent(
		new PointerEvent("pointerleave", {
			bubbles: true,
			pointerType: "mouse",
			clientX: leavePt.x,
			clientY: leavePt.y,
			relatedTarget: subContentWrapper,
		})
	);

	document.dispatchEvent(
		new PointerEvent("pointermove", {
			bubbles: true,
			pointerType: "mouse",
			clientX: awayFromSub.x,
			clientY: awayFromSub.y,
		})
	);

	await expectNotExists(t.getSubContent());
	await page.getByTestId("item-2").hover();
	await expect.element(page.getByTestId("item-2")).toHaveAttribute("data-highlighted");
});

it("should close submenu soon after the pointer stops moving closer to it", async () => {
	const t = await open({
		subTriggerProps: { openDelay: 0 },
		subContentProps: { sideOffset: 16 },
	});
	const subTrigger = page.getByTestId("sub-trigger");
	await subTrigger.click();
	await expectExists(t.getSubContent());

	const subTriggerEl = subTrigger.element() as HTMLElement;
	const subContentEl = t.getSubContent().element() as HTMLElement;
	const subContentWrapper = subContentEl.parentElement as HTMLElement;
	const triggerRect = subTriggerEl.getBoundingClientRect();
	const contentRect = subContentEl.getBoundingClientRect();
	const leavePt = getPointerMidpointTowardSubmenuClientCoords(triggerRect, contentRect);

	subTriggerEl.dispatchEvent(
		new PointerEvent("pointerleave", {
			bubbles: true,
			pointerType: "mouse",
			clientX: leavePt.x,
			clientY: leavePt.y,
			relatedTarget: subContentWrapper,
		})
	);

	for (let i = 0; i < 10; i++) {
		document.dispatchEvent(
			new PointerEvent("pointermove", {
				bubbles: true,
				pointerType: "mouse",
				clientX: leavePt.x,
				clientY: leavePt.y,
			})
		);
		await new Promise<void>((resolve) => setTimeout(resolve, 50));
	}

	expect(() => t.getSubContent().element()).toThrow();
});

it("should keep submenu open while the pointer keeps moving closer", async () => {
	const t = await open({
		subTriggerProps: { openDelay: 0 },
		subContentProps: { sideOffset: 40 },
	});
	const subTrigger = page.getByTestId("sub-trigger");
	await subTrigger.click();
	await expectExists(t.getSubContent());

	const subTriggerEl = subTrigger.element() as HTMLElement;
	const subContentEl = t.getSubContent().element() as HTMLElement;
	const triggerRect = subTriggerEl.getBoundingClientRect();
	const contentRect = subContentEl.getBoundingClientRect();
	const y = triggerRect.top + triggerRect.height / 2;
	// the submenu may flip to either side of the trigger
	const dir = contentRect.left >= triggerRect.right ? 1 : -1;
	const startX = dir === 1 ? triggerRect.right + 1 : triggerRect.left - 1;
	const endX = dir === 1 ? contentRect.left - 2 : contentRect.right + 2;
	const steps = Math.floor(Math.abs(endX - startX) / 2);
	expect(steps).toBeGreaterThan(10);

	subTriggerEl.dispatchEvent(
		new PointerEvent("pointerleave", {
			bubbles: true,
			pointerType: "mouse",
			clientX: startX,
			clientY: y,
			relatedTarget: subContentEl.parentElement,
		})
	);

	// 2px closer every 20ms, staying short of the content, for well over the 100ms window
	for (let i = 1; i <= steps; i++) {
		document.dispatchEvent(
			new PointerEvent("pointermove", {
				bubbles: true,
				pointerType: "mouse",
				clientX: startX + dir * i * 2,
				clientY: y,
			})
		);
		await new Promise<void>((resolve) => setTimeout(resolve, 20));
	}

	expect(t.getSubContent().element()).toBeTruthy();
});

it("should close submenu within ~300ms when the pointer leaves and stops", async () => {
	const t = await open({
		subTriggerProps: { openDelay: 0 },
		subContentProps: { sideOffset: 16 },
	});
	const subTrigger = page.getByTestId("sub-trigger");
	await subTrigger.click();
	await expectExists(t.getSubContent());

	const subTriggerEl = subTrigger.element() as HTMLElement;
	const subContentEl = t.getSubContent().element() as HTMLElement;
	const leavePt = getPointerMidpointTowardSubmenuClientCoords(
		subTriggerEl.getBoundingClientRect(),
		subContentEl.getBoundingClientRect()
	);

	subTriggerEl.dispatchEvent(
		new PointerEvent("pointerleave", {
			bubbles: true,
			pointerType: "mouse",
			clientX: leavePt.x,
			clientY: leavePt.y,
			relatedTarget: subContentEl.parentElement,
		})
	);
	document.dispatchEvent(
		new PointerEvent("pointermove", {
			bubbles: true,
			pointerType: "mouse",
			clientX: leavePt.x,
			clientY: leavePt.y,
		})
	);

	await expect
		.poll(() => document.querySelector("[data-testid='sub-content']"), { timeout: 300 })
		.toBeNull();
});

it("should toggle the checkbox item when clicked & respects binding", async () => {
	const t = await open();
	const checkedBinding = page.getByTestId("checked-binding");
	const indicator = page.getByTestId("checkbox-indicator");
	await expect.element(indicator).not.toMatchTextContent("checked");
	await expect.element(checkedBinding).toMatchTextContent("false");
	const checkbox = page.getByTestId("checkbox-item");
	await checkbox.click();
	await expect.element(checkedBinding).toMatchTextContent("true");
	await t.trigger.click();
	await expect.element(indicator).toMatchTextContent("true");
	await page.getByTestId("checkbox-item").click();
	await expect.element(checkedBinding).toMatchTextContent("false");

	await checkedBinding.click();
	await expect.element(checkedBinding).toMatchTextContent("true");
	await t.trigger.click();
	await expect.element(page.getByTestId("checkbox-indicator")).toMatchTextContent("true");
});

it("should toggle checkbox items within submenus when clicked & respects binding", async () => {
	const props = await openWithKbd();
	await openSubmenu(props);

	const subCheckedBinding = page.getByTestId("sub-checked-binding");
	await expect.element(subCheckedBinding).toMatchTextContent("false");
	const indicator = page.getByTestId("sub-checkbox-indicator");
	await expect.element(indicator).not.toMatchTextContent("true");
	const subCheckbox = page.getByTestId("sub-checkbox-item");
	await subCheckbox.click();
	await expectNotExists(page.getByTestId("content"));
	await expect.element(subCheckedBinding).toMatchTextContent("true");
});

it("should check the radio item when clicked & respects binding", async () => {
	await open();
	const radioBinding = page.getByTestId("radio-binding");
	await expect.element(radioBinding).toMatchTextContent("");
	const radioItem1 = page.getByTestId("radio-item");
	await radioItem1.click();
	await expect.element(radioBinding).toMatchTextContent("1");
	await expectNotExists(page.getByTestId("content"));
});

it("should skip over disabled items when navigating with the keyboard", async () => {
	await openWithKbd();
	await expect.element(page.getByTestId("item")).toHaveFocus();
	await focusSubTrigger();
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(page.getByTestId("checkbox-item")).toHaveFocus();
	await expect.element(page.getByTestId("disabled-item")).not.toHaveFocus();
	await expect.element(page.getByTestId("disabled-item-2")).not.toHaveFocus();
});

it("should not loop through the menu items when the `loop` prop is set to false/undefined", async () => {
	await openWithKbd({
		contentProps: {
			loop: false,
		},
	});
	await focusSubTrigger();
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(page.getByTestId("checkbox-item")).toHaveFocus();
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(page.getByTestId("item-2")).toHaveFocus();
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(page.getByTestId("radio-item")).toHaveFocus();
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(page.getByTestId("radio-item-2")).toHaveFocus();
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(page.getByTestId("item")).not.toHaveFocus();
});

it("should loop through the menu items when the `loop` prop is set to true", async () => {
	await openWithKbd({
		contentProps: {
			loop: true,
		},
	});
	await focusSubTrigger();
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(page.getByTestId("checkbox-item")).toHaveFocus();
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(page.getByTestId("item-2")).toHaveFocus();
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(page.getByTestId("radio-item")).toHaveFocus();
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(page.getByTestId("radio-item-2")).toHaveFocus();
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(page.getByTestId("checkbox-group-item-1")).toHaveFocus();
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(page.getByTestId("checkbox-group-item-2")).toHaveFocus();
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(page.getByTestId("item")).toHaveFocus();
});

it("should close the menu on escape", async () => {
	await openWithKbd();
	await userEvent.keyboard(kbd.ESCAPE);
	await expectNotExists(page.getByTestId("content"));
});

it.each([
	["default", {}],
	["forceMount", { component: DropdownMenuForceMountTest, withOpenCheck: true }],
] as const)(
	"should restore body pointer-events as soon as the menu closes (%s)",
	async (_, props) => {
		// https://github.com/huntabyte/bits-ui/issues/2202
		await openWithKbd(props);
		await vi.waitFor(() => expect(document.body.style.pointerEvents).toBe("none"));
		const restored = bodyPointerEventsOnRemoval(page.getByTestId("content").element());
		await userEvent.keyboard(kbd.ESCAPE);
		expect(await restored).toBe("");
	}
);

it("should not take focus back when the pointer leaves an item of a closed menu", async () => {
	const t = await setup({ component: DropdownMenuForceMountTest });
	await t.trigger.click();
	await expect.element(t.trigger).toHaveAttribute("data-state", "open");
	const item = page.getByTestId("item");
	await item.click();
	await expect.element(t.trigger).toHaveAttribute("data-state", "closed");
	const nextButton = page.getByTestId("next-button");
	(nextButton.element() as HTMLElement).focus();

	item.element().dispatchEvent(
		new PointerEvent("pointerleave", { bubbles: true, pointerType: "mouse" })
	);

	await expect.element(nextButton).toHaveFocus();
});

it("should respect the `escapeKeydownBehavior` prop", async () => {
	await openWithKbd({
		contentProps: {
			escapeKeydownBehavior: "ignore",
		},
	});
	await userEvent.keyboard(kbd.ESCAPE);
	await expectExists(page.getByTestId("content"));
});

it("should respect the `interactOutsideBehavior` prop - ignore", async () => {
	await open({
		contentProps: {
			interactOutsideBehavior: "ignore",
		},
	});
	await page.getByTestId("outside").click({ force: true });
	await expectExists(page.getByTestId("content"));
});

it("should respect the `interactOutsideBehavior` prop - close", async () => {
	await open({
		contentProps: {
			interactOutsideBehavior: "close",
		},
	});

	const outside = page.getByTestId("outside");
	await outside.click({ force: true });
	await expectNotExists(page.getByTestId("content"));
});

it("should close when clicking outside if the trigger's id isn't a valid CSS identifier", async () => {
	await open({ triggerProps: { id: "1" } });
	await page.getByTestId("outside").click({ force: true });
	await expectNotExists(page.getByTestId("content"));
});

it("should portal to the body if a `portal` prop is not passed", async () => {
	await open();
	const content = page.getByTestId("content").element() as HTMLElement;
	expect(content.parentElement?.parentElement).toEqual(document.body);
});

it("should portal to the portal target if a valid `portal` prop is passed", async () => {
	await open({
		portalProps: {
			to: "#portal-target",
		},
	});
	const content = page.getByTestId("content").element() as HTMLElement;
	const portalTarget = page.getByTestId("portal-target").element() as HTMLElement;
	expect(content.parentElement?.parentElement).toEqual(portalTarget);
});

it("should not portal if `disabled` is passed to the portal", async () => {
	await open({
		portalProps: {
			disabled: true,
		},
	});
	const content = page.getByTestId("content").element() as HTMLElement;
	const ogContainer = page.getByTestId("non-portal-container").element() as HTMLElement;
	const contentWrapper = content.parentElement;
	expect(contentWrapper?.parentElement).not.toEqual(document.body);
	expect(contentWrapper?.parentElement).toEqual(ogContainer);
});

it("should allow preventing autofocusing first item with `onOpenAutoFocus`  prop", async () => {
	await openWithKbd({
		openFocusOverride: true,
		contentProps: {
			onOpenAutoFocus: (e) => {
				e.preventDefault();
			},
		},
	});
	await expect.element(page.getByTestId("item")).not.toHaveFocus();
});

it("should forceMount the content when `forceMount` is true", async () => {
	await setup({ component: DropdownMenuForceMountTest });

	await expectExists(page.getByTestId("content"));
});

it("should forceMount the content when `forceMount` is true and the `open` snippet prop is used to conditionally render the content", async () => {
	const t = await setup({
		withOpenCheck: true,
		component: DropdownMenuForceMountTest,
	});

	await expectNotExists(page.getByTestId("content"));

	await t.trigger.click();
	await expectExists(page.getByTestId("content"));
});

it.each([DropdownMenuTest, DropdownMenuForceMountTest])(
	"should close the menu and focus the next tabbable element when `TAB` is pressed while the menu is open",
	async (component) => {
		await openWithKbd({
			component,
			withOpenCheck: true,
		});
		const nextButton = page.getByTestId("next-button");
		await userEvent.tab();

		await expectNotExists(page.getByTestId("content"));
		await expect.element(nextButton).toHaveFocus();
	}
);

it.each([DropdownMenuTest, DropdownMenuForceMountTest])(
	"should close the menu and focus the previous tabbable element when `SHIFT+TAB` is pressed while the menu is open",
	async (component) => {
		await openWithKbd({
			component,
			withOpenCheck: true,
		});
		const previousButton = page.getByTestId("previous-button");
		await userEvent.keyboard(kbd.SHIFT_TAB);
		await expect.element(previousButton).toHaveFocus();
		await expectNotExists(page.getByTestId("content"));
	}
);

it("should respect the `onSelect` prop on SubTrigger", async () => {
	const onSelect = vi.fn();
	await open({
		subTriggerProps: {
			onSelect,
		},
	});
	await page.getByTestId("sub-trigger").click();

	expect(onSelect).toHaveBeenCalled();

	await userEvent.keyboard(kbd.ENTER);
	expect(onSelect).toHaveBeenCalledTimes(2);

	await userEvent.keyboard(kbd.ARROW_RIGHT);
	expect(onSelect).toHaveBeenCalledTimes(3);
});

// CI hates this
it("should respect the `value` prop on CheckboxGroup", async () => {
	const t = await open({
		group: ["1"],
	});

	const checkboxGroupItem1 = page.getByTestId("checkbox-group-item-1");
	await expect.element(checkboxGroupItem1).toHaveAttribute("aria-checked", "true");

	await expect.element(page.getByTestId("checkbox-indicator-1")).toMatchTextContent("true");
	await expect.element(page.getByTestId("checkbox-indicator-2")).toMatchTextContent("false");

	await checkboxGroupItem1.click();
	await expectNotExists(page.getByTestId("content"));
	await t.open();

	await expect.element(page.getByTestId("checkbox-indicator-1")).toMatchTextContent("false");
	await expect.element(page.getByTestId("checkbox-indicator-2")).toMatchTextContent("false");

	await page.getByTestId("checkbox-group-item-2").click();
	await t.open();

	await expect.element(page.getByTestId("checkbox-indicator-1")).toMatchTextContent("false");
	await expect.element(page.getByTestId("checkbox-indicator-2")).toMatchTextContent("true");

	await userEvent.keyboard(kbd.ESCAPE);

	await expectNotExists(page.getByTestId("content"));
	// we click twice, once to close the menu and once again to clear it
	await page.getByTestId("checkbox-group-binding").click();
	await expectNotExists(page.getByTestId("content"));
	await t.open();

	await expect.element(page.getByTestId("checkbox-indicator-1")).toMatchTextContent("false");
	await expect.element(page.getByTestId("checkbox-indicator-2")).toMatchTextContent("false");
});

// CI hates this
it("calls `onValueChange` when the value of the checkbox group changes", async () => {
	const onValueChange = vi.fn();
	await open({
		checkboxGroupProps: {
			onValueChange,
		},
	});
	await page.getByTestId("checkbox-group-item-1").click();
	expect(onValueChange).toHaveBeenCalledWith(["1"]);
});

it("should only call `onValueChange` once when the value of the checkbox group changes", async () => {
	const onValueChange = vi.fn();
	const t = await open({
		checkboxGroupProps: {
			onValueChange,
		},
	});
	await t.getByTestId("checkbox-group-item-1").click();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(["1"]);
	onValueChange.mockClear();

	// re-open the menu since we can't pass `closeOnSelect` to CheckboxItem
	await t.open();
	await t.getByTestId("checkbox-group-item-2").click();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(["1", "2"]);
	onValueChange.mockClear();

	await t.open();
	await t.getByTestId("checkbox-group-item-1").click();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(["2"]);
});

it("should call `onSelect` on the sub item when the sub item is selected", async () => {
	const onSelect = vi.fn();
	await open({
		subItemProps: {
			onSelect,
		},
	});
	await page.getByTestId("sub-trigger").click();
	await expectExists(page.getByTestId("sub-content"));

	await page.getByTestId("sub-item").click();
	expect(onSelect).toHaveBeenCalled();
});

it.each([true, false])(
	"should respect the `closeOnSelect=%s` prop on the sub item",
	async (closeOnSelect) => {
		await open({
			subItemProps: {
				closeOnSelect,
			},
		});
		await page.getByTestId("sub-trigger").click();
		await expectExists(page.getByTestId("sub-content"));

		await page.getByTestId("sub-item").click();
		if (closeOnSelect) {
			await expectNotExists(page.getByTestId("sub-content"));
		} else {
			await expectExists(page.getByTestId("sub-content"));
		}
	}
);

it("should not cause unwanted focus jumps between different dropdown menus", async () => {
	const t = await render(DropdownMenuMultipleTest);
	onTestFinished(() => t.unmount());

	const trigger1 = page.getByTestId("trigger-1");
	const trigger2 = page.getByTestId("trigger-2");
	const content1 = page.getByTestId("content-1");
	const content2 = page.getByTestId("content-2");

	// open and close dropdown 1
	await trigger1.click();
	await expectExists(content1);
	await userEvent.keyboard(kbd.ESCAPE);
	await expectNotExists(content1);

	// trigger 1 should have focus after closing
	await expect.element(trigger1).toHaveFocus();

	// now open dropdown 2
	await trigger2.click();
	await expectExists(content2);

	// close dropdown 2
	await userEvent.keyboard(kbd.ESCAPE);
	await expectNotExists(content2);

	// focus should return to trigger 2, NOT jump back to trigger 1
	await expect.element(trigger2).toHaveFocus();
	await expect.element(trigger1).not.toHaveFocus();
});

it("should not scroll to previous dropdown trigger when closing a different dropdown", async () => {
	const t = await render(DropdownMenuMultipleTest);
	onTestFinished(() => t.unmount());

	const trigger1 = page.getByTestId("trigger-1");
	const trigger2 = page.getByTestId("trigger-2");
	const trigger3 = page.getByTestId("trigger-3");
	const topButton = page.getByTestId("top-button");
	const content1 = page.getByTestId("content-1");
	const content2 = page.getByTestId("content-2");
	const content3 = page.getByTestId("content-3");

	// open and close dropdown 1
	await trigger1.click();
	await expectExists(content1);
	await userEvent.keyboard(kbd.ESCAPE);
	await expectNotExists(content1);

	// focus something else to clear focus from trigger 1
	await topButton.click();
	await expect.element(topButton).toHaveFocus();

	// open and close dropdown 2
	await trigger2.click();
	await expectExists(content2);
	await userEvent.keyboard(kbd.ESCAPE);
	await expectNotExists(content2);

	// trigger 2 should have focus, not trigger 1
	await expect.element(trigger2).toHaveFocus();
	await expect.element(trigger1).not.toHaveFocus();

	// open dropdown 3
	await trigger3.click();
	await expectExists(content3);
	await waitForDismissibleLayer(content3);
	await userEvent.click(topButton, { force: true });

	await expectNotExists(content3);
});

it("should properly restore focus when clicking between multiple dropdowns", async () => {
	const t = await render(DropdownMenuMultipleTest);
	onTestFinished(() => t.unmount());

	const trigger1 = page.getByTestId("trigger-1");
	const trigger2 = page.getByTestId("trigger-2");
	const trigger3 = page.getByTestId("trigger-3");
	const content1 = page.getByTestId("content-1");
	const content2 = page.getByTestId("content-2");
	const content3 = page.getByTestId("content-3");

	// open dropdown 1
	await trigger1.click();
	await expectExists(content1);
	await userEvent.keyboard(kbd.ESCAPE);

	await expectNotExists(content1);
	await expect.element(trigger1).toHaveFocus();

	// open dropdown 2
	await trigger2.click();
	await expectExists(content2);
	await userEvent.keyboard(kbd.ESCAPE);

	await expectNotExists(content2);
	await expect.element(trigger2).toHaveFocus();

	// open dropdown 3
	await trigger3.click();
	await expectExists(content3);
	await userEvent.keyboard(kbd.ESCAPE);

	await expectNotExists(content3);

	// trigger 3 should have focus, not any other trigger
	await expect.element(trigger3).toHaveFocus();
	await expect.element(trigger1).not.toHaveFocus();
	await expect.element(trigger2).not.toHaveFocus();
});

it("should maintain correct focus when opening dropdown via keyboard", async () => {
	const t = await render(DropdownMenuMultipleTest);
	onTestFinished(() => t.unmount());

	const trigger1 = page.getByTestId("trigger-1");
	const trigger2 = page.getByTestId("trigger-2");

	// focus and open dropdown 1 with keyboard
	(trigger1.element() as HTMLElement).focus();
	await expect.element(trigger1).toHaveFocus();
	await userEvent.keyboard(kbd.ENTER);
	await expectExists(page.getByTestId("content-1"));

	// close with escape
	await userEvent.keyboard(kbd.ESCAPE);
	await expectNotExists(page.getByTestId("content-1"));

	// tab to trigger 2
	await userEvent.tab();
	await expect.element(trigger2).toHaveFocus();

	// open dropdown 2 with keyboard
	await userEvent.keyboard(kbd.ENTER);
	await expectExists(page.getByTestId("content-2"));

	// close with escape
	await userEvent.keyboard(kbd.ESCAPE);
	await expectNotExists(page.getByTestId("content-2"));

	// focus should be on trigger 2, not trigger 1
	await expect.element(trigger2).toHaveFocus();
	await expect.element(trigger1).not.toHaveFocus();
});

it("should apply custom style prop to content", async () => {
	const t = await open({
		contentProps: {
			style: { backgroundColor: "rgb(255, 0, 0)" },
		},
	});
	const contentEl = t.getContent().element() as HTMLElement;
	expect(contentEl.style.backgroundColor).toBe("rgb(255, 0, 0)");
});

it("keyboard navigation should not cause unwanted jumps between menus", async () => {
	const t = await render(DropdownMenuMultipleTest, { contentProps: { preventScroll: false } });
	onTestFinished(() => t.unmount());

	const trigger1 = page.getByTestId("trigger-1");
	const trigger2 = page.getByTestId("trigger-2");
	const content1 = page.getByTestId("content-1");
	const content2 = page.getByTestId("content-2");

	await trigger1.click();
	await expectExists(content1);
	await waitForDismissibleLayer(content1);
	await trigger2.click();
	await expectExists(content2);
	await expectNotExists(content1);
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expectNotExists(content1);
});

it("should call `focus` with `preventScroll: true` on hover and item-leave so `scroll-padding` does not scroll the page", async () => {
	const t = await render(DropdownMenuScrollPaddingTest);
	onTestFinished(() => t.unmount());

	await page.getByTestId("trigger").click();
	await expectExists(page.getByTestId("content"));

	const focusSpy = vi.spyOn(HTMLElement.prototype, "focus");
	try {
		const scrollYBeforeHover = window.scrollY;
		// hover one item then another to trigger both onpointermove (item focus)
		// and onItemLeave (content focus)
		await page.getByTestId("item-1").hover();
		await page.getByTestId("item-2").hover();

		const relevantCalls = focusSpy.mock.calls
			.map(([options], i) => ({
				options,
				testid: (focusSpy.mock.contexts[i] as HTMLElement).getAttribute("data-testid"),
			}))
			.filter(
				({ testid }) => testid === "item-1" || testid === "item-2" || testid === "content"
			);

		expect(window.scrollY).toBe(scrollYBeforeHover);
		expect(relevantCalls).toEqual(
			expect.arrayContaining([
				{ testid: "item-1", options: { preventScroll: true } },
				{ testid: "item-2", options: { preventScroll: true } },
				{ testid: "content", options: { preventScroll: true } },
			])
		);
	} finally {
		focusSpy.mockRestore();
	}
});

it("should point the trigger at the content while the menu is open", async () => {
	const t = await open();
	const id = t.getContent().element().id;
	expect(id).not.toBe("");
	await expect.element(t.trigger).toHaveAttribute("aria-controls", id);
	await userEvent.keyboard(kbd.ESCAPE);
	await expectNotExists(t.getContent());
	await expect.element(t.trigger).not.toHaveAttribute("aria-controls");
});

it("should point the trigger at the content when the menu starts open", async () => {
	await render(DropdownMenuInitiallyOpenTest);
	await expectExists(page.getByTestId("content"));
	await expect
		.element(page.getByTestId("trigger"))
		.toHaveAttribute("aria-controls", "menu-content-a");
});

it("should follow the content id when it changes while the menu is open", async () => {
	await render(DropdownMenuInitiallyOpenTest);
	await expectExists(page.getByTestId("content"));
	await page.getByTestId("rename").click();
	await expect.element(page.getByTestId("content")).toHaveAttribute("id", "menu-content-b");
	await expect
		.element(page.getByTestId("trigger"))
		.toHaveAttribute("aria-controls", "menu-content-b");
});

it("should not render positioning props as attributes on the sub content", async () => {
	const t = await openSubmenu(
		await openWithKbd({ subContentProps: { side: "left", align: "center", sideOffset: 4 } })
	);
	const subContent = t.getSubContent();
	await expect.element(subContent).not.toHaveAttribute("align");
	await expect.element(subContent).not.toHaveAttribute("side");
	await expect.element(subContent).not.toHaveAttribute("sideOffset");
	await expect.element(subContent).toHaveAttribute("data-align", "center");
});

it("should point the sub trigger at the sub content while the submenu is open", async () => {
	const t = await openSubmenu(await openWithKbd());
	const id = t.getSubContent().element().id;
	expect(id).not.toBe("");
	await expect.element(page.getByTestId("sub-trigger")).toHaveAttribute("aria-controls", id);
});

it("should not open when the trigger is disabled by an ancestor `fieldset`", async () => {
	await render(DropdownMenuFieldsetDisabledTest);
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

describe("mouse press on an item", () => {
	type Point = { clientX: number; clientY: number };

	function mousePointer(type: string, point: Point) {
		return new PointerEvent(type, {
			...point,
			bubbles: true,
			cancelable: true,
			pointerType: "mouse",
			isPrimary: true,
			button: 0,
		});
	}

	function centerOf(testId: string): Point {
		const rect = page.getByTestId(testId).element().getBoundingClientRect();
		return { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 };
	}

	function itemAt({ clientX, clientY }: Point) {
		return document
			.elementFromPoint(clientX, clientY)!
			.closest<HTMLElement>("[role=menuitem]")!;
	}

	async function scrollContent(px: number) {
		(page.getByTestId("content").element() as HTMLElement).scrollTop += px;
		await new Promise((r) => setTimeout(r, 100));
	}

	async function setupScroll() {
		const onSelect = vi.fn();
		await render(DropdownMenuScrollItemsTest, { onSelect });
		await page.getByTestId("trigger").click();
		await expectExists(page.getByTestId("content"));
		await new Promise((r) => setTimeout(r, 100));
		return onSelect;
	}

	it("should select the pressed item when the content scrolls under a still pointer", async () => {
		const onSelect = await setupScroll();
		const point = centerOf("item-1");
		page.getByTestId("item-1").element().dispatchEvent(mousePointer("pointerdown", point));
		await scrollContent(60);

		const released = itemAt(point);
		expect(released.dataset.testid).not.toBe("item-1");
		released.dispatchEvent(mousePointer("pointerup", point));
		await vi.waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1));
		expect(onSelect).toHaveBeenCalledWith(1);
	});

	it("should not reuse a press that ended off an item", async () => {
		const onSelect = await setupScroll();
		const point = centerOf("item-1");
		const content = page.getByTestId("content").element();
		page.getByTestId("item-1").element().dispatchEvent(mousePointer("pointerdown", point));
		content.dispatchEvent(mousePointer("pointerup", point));
		await scrollContent(60);

		const released = itemAt(point);
		content.dispatchEvent(mousePointer("pointerdown", point));
		released.dispatchEvent(mousePointer("pointerup", point));
		await vi.waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1));
		expect(onSelect).toHaveBeenCalledWith(Number(released.dataset.testid!.slice(5)));
	});

	it("should select the item released on when dragging from the trigger", async () => {
		const onSelect = vi.fn();
		await render(DropdownMenuScrollItemsTest, { onSelect });
		const trigger = page.getByTestId("trigger").element();
		trigger.dispatchEvent(mousePointer("pointerdown", centerOf("trigger")));
		await expectExists(page.getByTestId("content"));
		await new Promise((r) => setTimeout(r, 100));
		const point = centerOf("item-2");
		page.getByTestId("item-2").element().dispatchEvent(mousePointer("pointerup", point));
		await vi.waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1));
		expect(onSelect).toHaveBeenCalledWith(2);
	});
});

for (const inShadow of [false, true]) {
	it(`disabled portaled submenu press keeps parent open in ${inShadow ? "shadow" : "light"} DOM`, async () => {
		const host = document.body.appendChild(document.createElement("div"));
		const root = inShadow ? host.attachShadow({ mode: "open" }) : host;
		const app = root.appendChild(document.createElement("div"));
		const portalTo = root.appendChild(document.createElement("div"));
		const component = mount(DropdownMenuShadowTest, { target: app, props: { portalTo } });
		const get = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
		try {
			await vi.waitFor(() => expect(get("shadow-menu-disabled")).not.toBeNull());
			await new Promise((resolve) => setTimeout(resolve, 100));
			const target = get("shadow-menu-disabled")!;
			const rect = target.getBoundingClientRect();
			target.dispatchEvent(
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
			await new Promise((resolve) => setTimeout(resolve, 60));
			expect(get("shadow-menu-content")).not.toBeNull();
		} finally {
			await unmount(component);
			host.remove();
		}
	});
}

describe("submenu direction", () => {
	type MenuKind = "dropdown" | "context" | "menubar";

	async function openDirectionSubmenu(kind: MenuKind, dir: "ltr" | "rtl") {
		await page.getByTestId("trigger").click({ button: kind === "context" ? "right" : "left" });
		const trigger = page.getByTestId("sub-trigger");
		await expect.element(trigger).toBeVisible();
		(trigger.element() as HTMLElement).focus();
		await userEvent.keyboard(dir === "rtl" ? "{ArrowLeft}" : "{ArrowRight}");
		await expect.element(page.getByTestId("sub-item")).toHaveFocus();
	}

	async function expectPlacement(side: "left" | "right" | "top" | "bottom") {
		const content = page.getByTestId("sub-content");
		await expect.element(content).toHaveAttribute("data-side", side);
		await expect
			.poll(() => {
				const anchor = page.getByTestId("sub-trigger").element().getBoundingClientRect();
				const floating = content.element().getBoundingClientRect();
				if (side === "left") return floating.right <= anchor.left + 1;
				if (side === "right") return floating.left >= anchor.right - 1;
				if (side === "top") return floating.bottom <= anchor.top + 1;
				return floating.top >= anchor.bottom - 1;
			})
			.toBe(true);
		expect(page.getByTestId("menu-container").element().contains(content.element())).toBe(
			false
		);
	}

	describe.each<MenuKind>(["dropdown", "context", "menubar"])("%s submenu direction", (kind) => {
		it("keeps the LTR fallback without a config", async () => {
			await render(MenuSubDirectionTest, { kind });
			await openDirectionSubmenu(kind, "ltr");
			await expectPlacement("right");
		});

		it.each([false, true])(
			"inherits reactive direction through portals (forceMount=%s)",
			async (forceMount) => {
				const { rerender } = await render(MenuSubDirectionTest, {
					kind,
					dir: "rtl",
					forceMount,
				});
				await openDirectionSubmenu(kind, "rtl");
				await expectPlacement("left");
				await rerender({ dir: "ltr" });
				await expectPlacement("right");
				await userEvent.keyboard("{ArrowLeft}");
				await expect.element(page.getByTestId("sub-trigger")).toHaveFocus();
				if (!forceMount) {
					await expect.element(page.getByTestId("sub-content")).not.toBeInTheDocument();
				}
				await userEvent.keyboard("{ArrowRight}");
				await expect.element(page.getByTestId("sub-item")).toHaveFocus();
				await rerender({ dir: "rtl" });
				await expectPlacement("left");
				await userEvent.keyboard("{ArrowRight}");
				await expect.element(page.getByTestId("sub-trigger")).toHaveFocus();
			}
		);

		it("respects nested config and component overrides", async () => {
			const { rerender } = await render(MenuSubDirectionTest, {
				kind,
				dir: "rtl",
				nestedDir: "ltr",
			});
			await openDirectionSubmenu(kind, "ltr");
			await expectPlacement("right");
			await rerender({ componentDir: "rtl" });
			await expectPlacement("left");
			await rerender({ componentDir: undefined });
			await expectPlacement("right");
			await rerender({ nestedDir: undefined });
			await expectPlacement("left");
		});

		it.each(["left", "right", "top", "bottom"] as const)(
			"preserves an explicit physical %s side",
			async (side) => {
				const { rerender } = await render(MenuSubDirectionTest, { kind, dir: "rtl", side });
				await openDirectionSubmenu(kind, "rtl");
				await expectPlacement(side);
				await rerender({ dir: "ltr" });
				await expectPlacement(side);
				await rerender({ side: undefined });
				await expectPlacement("right");
			}
		);
	});
});

it("should use `textValue` for typeahead instead of the item's text content", async () => {
	render(DropdownMenuTextValueTest);
	await page.getByTestId("trigger").click();
	await expectExists(page.getByTestId("content"));

	await userEvent.keyboard("b");
	await expect.element(page.getByTestId("banana")).toHaveFocus();
});

it("should use `textValue` for typeahead on checkbox items", async () => {
	render(DropdownMenuTextValueTest);
	await page.getByTestId("trigger").click();
	await expectExists(page.getByTestId("content"));

	await userEvent.keyboard("c");
	await expect.element(page.getByTestId("cherry")).toHaveFocus();
});

it("should fall back to the item's text content for typeahead without `textValue`", async () => {
	render(DropdownMenuTextValueTest);
	await page.getByTestId("trigger").click();
	await expectExists(page.getByTestId("content"));

	await userEvent.keyboard("d");
	await expect.element(page.getByTestId("date")).toHaveFocus();
});

it("should keep checkbox items in sync when their group refuses a change", async () => {
	render(DropdownMenuCheckboxGroupLimitTest);
	await page.getByTestId("trigger").click();
	await expectExists(page.getByTestId("content"));

	const one = page.getByTestId("one");
	const two = page.getByTestId("two");
	await expect.element(one).toHaveAttribute("aria-checked", "true");
	// refused add
	await two.click();
	await expect.element(two).toHaveAttribute("aria-checked", "false");
	await expect.element(one).toHaveAttribute("aria-checked", "true");
	// refused removal
	await one.click();
	await expect.element(one).toHaveAttribute("aria-checked", "true");
});

// Chromium 133 reports 0 for a tap whose pointer events were default-prevented
it.each([1, 0])("should not toggle again on a tap's click with detail %i", async (detail) => {
	const onOpenChange = vi.fn();
	const t = await setup({ onOpenChange });
	const init = { bubbles: true, cancelable: true, pointerType: "touch" };
	for (const type of ["pointerdown", "pointerup"]) {
		t.trigger.element().dispatchEvent(new PointerEvent(type, init));
	}
	t.trigger.element().dispatchEvent(new PointerEvent("click", { ...init, detail }));
	await new Promise((resolve) => setTimeout(resolve, 50));
	await expectExists(t.getContent());
	expect(onOpenChange).toHaveBeenCalledTimes(1);
});
