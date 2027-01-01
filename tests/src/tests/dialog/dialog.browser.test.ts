import { userEvent, page } from "vitest/browser";
import { expect, it, vi, describe } from "vitest";
import { render } from "vitest-browser-svelte";
import { mount, tick, unmount, type Component } from "svelte";
import { getTestKbd } from "../utils.js";
import DialogTest, { type DialogTestProps } from "./dialog-test.svelte";
import DialogNestedTest from "./dialog-nested-test.svelte";
import {
	bodyPointerEventsOnRemoval,
	expectExists,
	expectNotExists,
	observeTransitionAttrs,
	waitForDismissibleLayer,
} from "../browser-utils";
import DialogEscapeTest from "./dialog-escape-test.svelte";
import DialogForceMountTest from "./dialog-force-mount-test.svelte";
import DialogIntegrationTest from "./dialog-integration-test.svelte";
import DialogTooltipTest from "./dialog-tooltip-test.svelte";
import DialogAlertDialogNestedTest from "./dialog-alert-dialog-nested-test.svelte";
import DialogScrollbarGutterTest from "./dialog-scrollbar-gutter-test.svelte";
import DialogSingleFocusableTest from "./dialog-single-focusable-test.svelte";
import DialogShadowRootTest from "./dialog-shadow-root-test.svelte";
import DialogShadowFieldTest from "./dialog-shadow-field-test.svelte";
import DialogOpenOnMountTest from "./dialog-open-on-mount-test.svelte";
import DialogBodyPointerTest from "./dialog-body-pointer-test.svelte";
import DialogNestedPopoverTest from "./dialog-nested-popover-test.svelte";

const kbd = getTestKbd();

async function setup(props: DialogTestProps = {}, component: Component = DialogTest) {
	const t = await render(component, { ...props });
	const trigger = page.getByTestId("trigger");

	return {
		...t,
		trigger,
	};
}

async function open(props: DialogTestProps = {}, component: Component = DialogTest) {
	const t = await setup(props, component);
	await expectNotExists(page.getByTestId("content"));
	await t.trigger.click();
	await expectExists(page.getByTestId("content"));
	await waitForDismissibleLayer(page.getByTestId("content"));
	return t;
}

describe("Data Attributes", () => {
	it("should have bits data attrs", async () => {
		await open();
		const parts = ["trigger", "overlay", "close", "title", "description", "content"];
		for (const part of parts) {
			const el = page.getByTestId(part);
			await expect.element(el).toHaveAttribute(`data-dialog-${part}`);
		}
	});

	it("should have expected data attributes", async () => {
		await open();
		const overlay = page.getByTestId("overlay");
		await expect.element(overlay).toHaveAttribute("data-state", "open");
		const content = page.getByTestId("content");
		await expect.element(content).toHaveAttribute("data-state", "open");
	});

	it("should apply transition attrs to content and overlay during open and close", async () => {
		await setup({}, DialogForceMountTest);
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

		await userEvent.keyboard(kbd.ESCAPE);
		await vi.waitFor(() =>
			expect(contentObserver.history.some((entry) => entry.ending)).toBe(true)
		);
		await vi.waitFor(() =>
			expect(overlayObserver.history.some((entry) => entry.ending)).toBe(true)
		);

		contentObserver.disconnect();
		overlayObserver.disconnect();
	});
});

describe("Open/Close Behavior", () => {
	it("should open when the trigger is clicked", async () => {
		await open();
	});

	it("should close when the close button is clicked", async () => {
		await open();
		const close = page.getByTestId("close");
		await close.click();
		await expectNotExists(page.getByTestId("content"));
	});

	it("should close when the `Escape` key is pressed", async () => {
		await open();
		await userEvent.keyboard(kbd.ESCAPE);
		await expectNotExists(page.getByTestId("content"));
		await expect.element(page.getByTestId("trigger")).toHaveFocus();
	});

	it("should stay open when a child prevents Escape", async () => {
		const onEscapeKeydown = vi.fn();
		await open({ contentProps: { onEscapeKeydown } });
		const button = page.getByTestId("open-focus-override").element() as HTMLElement;
		button.focus();
		button.addEventListener("keydown", (e) => e.preventDefault(), { once: true });

		await userEvent.keyboard(kbd.ESCAPE);
		expect(onEscapeKeydown).not.toHaveBeenCalled();
		await expectExists(page.getByTestId("content"));

		await userEvent.keyboard(kbd.ESCAPE);
		expect(onEscapeKeydown).toHaveBeenCalledTimes(1);
		await expectNotExists(page.getByTestId("content"));
	});

	it("should close when the overlay is clicked", async () => {
		await open();
		await expectExists(page.getByTestId("overlay"));
		await page.getByTestId("overlay").click();
		await expectNotExists(page.getByTestId("content"));
	});

	it("should not close when content is clicked", async () => {
		await open();
		await page.getByTestId("content").click();
		await expectExists(page.getByTestId("content"));
	});
});

describe("Focus Management", () => {
	it.each([true, false])(
		"should focus the trigger when the dialog is closed (force mount: %s)",
		async (withOpenCheck) => {
			await setup({ withOpenCheck }, DialogForceMountTest);
			await page.getByTestId("trigger").click();
			await expectExists(page.getByTestId("content"));
			await userEvent.keyboard(kbd.ESCAPE);
			await expect.element(page.getByTestId("trigger")).toHaveFocus();
		}
	);

	it("should respect `onOpenAutoFocus` prop", async () => {
		await open({
			contentProps: {
				onOpenAutoFocus: (e) => {
					e.preventDefault();
					document.getElementById("open-focus-override")?.focus();
				},
			},
		});
		await expect.element(page.getByTestId("open-focus-override")).toHaveFocus();
	});

	it.each([true, false])(
		"should respect `onOpenAutoFocus` prop (force mount: %s)",
		async (withOpenCheck) => {
			await setup(
				{
					withOpenCheck,
					contentProps: {
						onOpenAutoFocus: (e) => {
							e.preventDefault();
							document.getElementById("open-focus-override")?.focus();
						},
					},
				},
				DialogForceMountTest
			);
			await page.getByTestId("trigger").click();
			await expectExists(page.getByTestId("content"));
			await expect.element(page.getByTestId("open-focus-override")).toHaveFocus();
		}
	);

	it.each([true, false])(
		"should respect `onCloseAutoFocus` prop (force mount: %s)",
		async (withOpenCheck) => {
			await setup(
				{
					withOpenCheck,
					contentProps: {
						onCloseAutoFocus: (e) => {
							e.preventDefault();
							document.getElementById("close-focus-override")?.focus();
						},
					},
				},
				DialogForceMountTest
			);
			await page.getByTestId("trigger").click();
			await expectExists(page.getByTestId("content"));
			await userEvent.keyboard(kbd.ESCAPE);
			await expect.element(page.getByTestId("close-focus-override")).toHaveFocus();
		}
	);

	it("should respect `onCloseAutoFocus` prop", async () => {
		await open({
			contentProps: {
				onCloseAutoFocus: (e) => {
					e.preventDefault();
					document.getElementById("close-focus-override")?.focus();
				},
			},
		});
		await userEvent.keyboard(kbd.ESCAPE);
		await expect.element(page.getByTestId("close-focus-override")).toHaveFocus();
	});

	it("should focus first focusable item upon opening", async () => {
		await open();
		await expect.element(page.getByTestId("close")).toHaveFocus();
	});

	it("should return focus to programmatically focused element when closed", async () => {
		await setup();

		const outsideButton = page.getByTestId("outside").element() as HTMLElement;
		outsideButton.tabIndex = 0;
		outsideButton.focus();
		await expect.element(outsideButton).toHaveFocus();

		const toggleButton = page.getByTestId("toggle");
		const toggleElement = toggleButton.element();
		if (!(toggleElement instanceof HTMLElement)) throw new Error("Missing toggle button");
		toggleElement.focus();
		await userEvent.keyboard(kbd.ENTER);
		await expectExists(page.getByTestId("content"));

		await userEvent.keyboard(kbd.ESCAPE);
		await expectNotExists(page.getByTestId("content"));

		await expect.element(toggleButton).toHaveFocus();
	});

	it("should still respect onCloseAutoFocus when opened programmatically", async () => {
		await setup({
			contentProps: {
				onCloseAutoFocus: (e) => {
					e.preventDefault();
					document.getElementById("close-focus-override")?.focus();
				},
			},
		});

		const outsideButton = page.getByTestId("outside").element() as HTMLElement;
		outsideButton.tabIndex = 0;
		outsideButton.focus();

		await page.getByTestId("toggle").click();
		await expectExists(page.getByTestId("content"));

		await userEvent.keyboard(kbd.ESCAPE);
		await expectNotExists(page.getByTestId("content"));

		await expect.element(page.getByTestId("close-focus-override")).toHaveFocus();
	});

	it.each([
		{
			name: "portaled popover",
			props: {},
			forward: ["first", "popover-trigger", "last", "in-popover"],
		},
		{
			name: "inline popover",
			props: { popoverPortalDisabled: true },
			forward: ["first", "popover-trigger", "in-popover", "last"],
		},
		{
			name: "inline dialog with a page tab stop before the portaled popover",
			props: { dialogPortalDisabled: true },
			forward: ["first", "popover-trigger", "last", "in-popover"],
		},
	])(
		"should keep Tab looping through the dialog and a nested `trapFocus={false}` popover ($name)",
		async ({ props, forward }) => {
			await render(DialogNestedPopoverTest, props);
			await page.getByTestId("trigger").click();
			await expectExists(page.getByTestId("content"));
			await waitForDismissibleLayer(page.getByTestId("content"));
			await page.getByTestId("popover-trigger").click();
			await expectExists(page.getByTestId("popover-content"));

			const expectFocus = async (id: string) => {
				await expect.element(page.getByTestId(id)).toHaveFocus();
			};

			(page.getByTestId("in-popover").element() as HTMLElement).focus();
			const start = forward.indexOf("in-popover");
			for (let i = 1; i <= forward.length; i++) {
				await userEvent.keyboard(kbd.TAB);
				await expectFocus(forward[(start + i) % forward.length]!);
			}
			for (let i = 1; i <= forward.length; i++) {
				await userEvent.keyboard(kbd.SHIFT_TAB);
				await expectFocus(forward[(start - i + forward.length) % forward.length]!);
			}
		}
	);

	it.each([
		["Behind the dialog", "behind"],
		["After the dialog", "after"],
	])(
		"should pull focus moved to %s back while a nested `trapFocus={false}` popover is open",
		async (_, id) => {
			await render(DialogNestedPopoverTest);
			await page.getByTestId("trigger").click();
			await waitForDismissibleLayer(page.getByTestId("content"));
			await page.getByTestId("popover-trigger").click();
			await expect.element(page.getByTestId("in-popover")).toHaveFocus();

			(page.getByTestId(id).element() as HTMLElement).focus();
			await expect.element(page.getByTestId("popover-trigger")).toHaveFocus();
		}
	);

	it("should move Shift+Tab from a nested popover's content element to the dialog", async () => {
		await render(DialogNestedPopoverTest, { dialogPortalDisabled: true });
		await page.getByTestId("trigger").click();
		await waitForDismissibleLayer(page.getByTestId("content"));
		await page.getByTestId("popover-trigger").click();
		await expect.element(page.getByTestId("in-popover")).toHaveFocus();

		(page.getByTestId("popover-content").element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.SHIFT_TAB);
		await expect.element(page.getByTestId("last")).toHaveFocus();
	});

	it("should trap focus and allow Escape to close when only one focusable element exists", async () => {
		await render(DialogSingleFocusableTest);
		const trigger = page.getByTestId("trigger");
		await trigger.click();
		await expectExists(page.getByTestId("content"));

		const closeButton = page.getByTestId("close");
		await expect.element(closeButton).toHaveFocus();

		await userEvent.keyboard(kbd.TAB);
		await expect.element(closeButton).toHaveFocus();

		await userEvent.keyboard(kbd.ESCAPE);
		await expectNotExists(page.getByTestId("content"));
	});
});

describe("Shadow Root", () => {
	it("should trap focus and restore it to the trigger inside a shadow root", async () => {
		const host = document.body.appendChild(document.createElement("div"));
		const shadowRoot = host.attachShadow({ mode: "open" });
		const app = shadowRoot.appendChild(document.createElement("div"));
		// portal after the trigger so nothing focusable follows the dialog content
		const portalTo = shadowRoot.appendChild(document.createElement("div"));
		const component = mount(DialogShadowRootTest, { target: app, props: { portalTo } });
		const get = (id: string) => shadowRoot.querySelector<HTMLElement>(`[data-testid="${id}"]`);
		const expectFocus = (id: string) =>
			vi.waitFor(() => expect(shadowRoot.activeElement).toBe(get(id)));

		try {
			get("trigger")!.focus();
			await userEvent.keyboard(kbd.ENTER);
			await expectFocus("first");

			await userEvent.keyboard(kbd.TAB);
			await expectFocus("second");
			await userEvent.keyboard(kbd.TAB);
			await expectFocus("close");
			await userEvent.keyboard(kbd.TAB);
			await expectFocus("first");
			await userEvent.keyboard(kbd.SHIFT_TAB);
			await expectFocus("close");

			await userEvent.keyboard(kbd.ESCAPE);
			await vi.waitFor(() => expect(get("content")).toBeNull());
			await expectFocus("trigger");
		} finally {
			unmount(component);
			host.remove();
		}
	});

	it("should not pull focus out of a nested `trapFocus={false}` popover portaled outside the shadow root", async () => {
		const host = document.body.appendChild(document.createElement("div"));
		const shadowRoot = host.attachShadow({ mode: "open" });
		const app = shadowRoot.appendChild(document.createElement("div"));
		const portalTo = shadowRoot.appendChild(document.createElement("div"));
		const component = mount(DialogShadowRootTest, {
			target: app,
			props: { portalTo, withPopover: true },
		});
		const get = (id: string) => shadowRoot.querySelector<HTMLElement>(`[data-testid="${id}"]`);

		try {
			get("trigger")!.focus();
			await userEvent.keyboard(kbd.ENTER);
			await vi.waitFor(() => expect(shadowRoot.activeElement).toBe(get("first")));

			get("popover-trigger")!.click();
			const inPopover = await vi.waitFor(() => {
				const el = document.querySelector<HTMLElement>('[data-testid="in-popover"]');
				expect(el).not.toBeNull();
				return el!;
			});
			inPopover.focus();
			await new Promise((r) => requestAnimationFrame(r));
			await vi.waitFor(() => expect(document.activeElement).toBe(inPopover));

			await userEvent.keyboard(kbd.TAB);
			await vi.waitFor(() => expect(shadowRoot.activeElement).toBe(get("first")));
		} finally {
			unmount(component);
			host.remove();
		}
	});

	it("should keep focus on an input inside an open shadow root within the content", async () => {
		await open({}, DialogShadowFieldTest);
		const shadowRoot = page.getByTestId("shadow-host").element().shadowRoot!;
		const input = shadowRoot.querySelector("input")!;

		await page.getByTestId("light").click();
		await expect.element(page.getByTestId("light")).toHaveFocus();

		input.focus();
		await userEvent.keyboard("abc");
		expect(shadowRoot.activeElement).toBe(input);
		expect(input.value).toBe("abc");
	});

	it("should not steal open auto-focus from an input inside an open shadow root", async () => {
		const shadowRoot = () => page.getByTestId("shadow-host").element().shadowRoot!;
		await open(
			{
				contentProps: {
					onOpenAutoFocus: () => shadowRoot().querySelector("input")!.focus(),
				},
			},
			DialogShadowFieldTest
		);
		// wait past the deferred auto-focus frame
		await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
		expect(shadowRoot().activeElement).toBe(shadowRoot().querySelector("input"));
	});
});

describe("Portal Behavior", () => {
	it("should portal to body when using portal element", async () => {
		await open();

		const content = page.getByTestId("content").element();
		expect(content.parentElement).toEqual(document.body);
	});

	it("should not portal to body when portal is disabled", async () => {
		await open({
			portalProps: {
				disabled: true,
			},
		});
		const content = page.getByTestId("content").element();
		expect(content.parentElement).not.toEqual(document.body);
	});

	it("should portal to the target if passed as a prop", async () => {
		await open({
			portalProps: {
				to: "#portalTarget",
			},
		});
		const portalTarget = page.getByTestId("portalTarget").element();
		const content = page.getByTestId("content").element();
		expect(content.parentElement).toEqual(portalTarget);
	});
});

it("should not close when content is clicked", async () => {
	await open();
	await page.getByTestId("content").click();
	await expectExists(page.getByTestId("content"));
});

it("should respect binding to the `open` prop", async () => {
	await setup();
	const trigger = page.getByTestId("trigger");
	const binding = page.getByTestId("binding");
	await expect.element(binding).toMatchTextContent("false");
	await trigger.click();
	await expect.element(page.getByTestId("binding")).toMatchTextContent("true");
	await userEvent.keyboard(kbd.ESCAPE);
	await expect.element(page.getByTestId("binding")).toMatchTextContent("false");

	const toggle = page.getByTestId("toggle");
	await expectNotExists(page.getByTestId("content"));
	await toggle.click();
	await expectExists(page.getByTestId("content"));
});

it("should close on outside click", async () => {
	const mockFn = vi.fn();
	await open({
		contentProps: {
			onInteractOutside: mockFn,
		},
	});
	await page.getByTestId("overlay").click();
	await vi.waitFor(() => expect(mockFn).toHaveBeenCalled());
});

it("should not close when clicking within bounds", async () => {
	const mockFn = vi.fn();
	await open({
		contentProps: { onInteractOutside: mockFn },
	});

	await page.getByTestId("content").click();
	await expectExists(page.getByTestId("content"));
});

it("should respect the `interactOutsideBehavior: 'ignore'` prop", async () => {
	await open({
		contentProps: {
			interactOutsideBehavior: "ignore",
		},
	});
	const overlay = page.getByTestId("overlay");
	await expectExists(overlay);

	await overlay.click();
	await expectExists(page.getByTestId("content"));
});

it("should respect the the `escapeKeydownBehavior: 'ignore'` prop", async () => {
	await open({
		contentProps: {
			escapeKeydownBehavior: "ignore",
		},
	});

	await userEvent.keyboard(kbd.ESCAPE);
	await expectExists(page.getByTestId("content"));
	await expect.element(page.getByTestId("trigger")).not.toHaveFocus();
});

describe("Escape handled inside the content", () => {
	// https://github.com/huntabyte/bits-ui/issues/2396
	it.each([
		{ escapeKeydownBehavior: "close", closes: true },
		{ escapeKeydownBehavior: "defer-otherwise-close", closes: true },
		{ escapeKeydownBehavior: "defer-otherwise-ignore", closes: false },
		{ escapeKeydownBehavior: "ignore", closes: false },
	] as const)(
		"should not handle a prevented `Escape` with `escapeKeydownBehavior: '$escapeKeydownBehavior'`",
		async ({ escapeKeydownBehavior, closes }) => {
			const onEscapeKeydown = vi.fn();
			await open(
				{ contentProps: { escapeKeydownBehavior, onEscapeKeydown } },
				DialogEscapeTest
			);
			await page.getByTestId("autocomplete").click();

			await userEvent.keyboard(kbd.ESCAPE);
			await expectNotExists(page.getByTestId("suggestions"));
			await expectExists(page.getByTestId("content"));
			expect(onEscapeKeydown).not.toHaveBeenCalled();

			await userEvent.keyboard(kbd.ESCAPE);
			if (closes) await expectNotExists(page.getByTestId("content"));
			else await expectExists(page.getByTestId("content"));
			expect(onEscapeKeydown).toHaveBeenCalledTimes(closes ? 1 : 0);
		}
	);

	it.each([
		"date-month",
		"date-year",
		"date-hour",
		"date-dayPeriod",
		"date-timeZoneName",
		"time-hour",
		"time-dayPeriod",
		"time-timeZoneName",
	])("should close when `Escape` is pressed in the %s segment", async (segment) => {
		await open({}, DialogEscapeTest);
		const el = page.getByTestId(segment);
		(el.element() as HTMLElement).focus();
		await expect.element(el).toHaveFocus();
		await userEvent.keyboard(kbd.ESCAPE);
		await expectNotExists(page.getByTestId("content"));
	});

	it.each(["select", "popover"])(
		"should close only a nested %s, then the dialog",
		async (nested) => {
			await open({}, DialogEscapeTest);
			await page.getByTestId(`${nested}-trigger`).click();
			await expectExists(page.getByTestId(`${nested}-content`));
			await userEvent.keyboard(kbd.ESCAPE);
			await expectNotExists(page.getByTestId(`${nested}-content`));
			await expectExists(page.getByTestId("content"));
			await userEvent.keyboard(kbd.ESCAPE);
			await expectNotExists(page.getByTestId("content"));
		}
	);

	it.each([
		{ inner: "ignore", outer: "close", innerOpen: true, outerOpen: true },
		{ inner: "defer-otherwise-close", outer: "close", innerOpen: false, outerOpen: false },
		{ inner: "defer-otherwise-ignore", outer: "close", innerOpen: false, outerOpen: false },
		{
			inner: "defer-otherwise-close",
			outer: "defer-otherwise-close",
			innerOpen: false,
			outerOpen: false,
		},
	] as const)(
		"should respect a nested `$inner` layer inside a `$outer` layer",
		async ({ inner, outer, innerOpen, outerOpen }) => {
			await open(
				{
					contentProps: { escapeKeydownBehavior: outer },
					popoverContentProps: { escapeKeydownBehavior: inner },
				} as DialogTestProps,
				DialogEscapeTest
			);
			await page.getByTestId("popover-trigger").click();
			await expectExists(page.getByTestId("popover-content"));
			await userEvent.keyboard(kbd.ESCAPE);
			for (const [id, isOpen] of [
				["popover-content", innerOpen],
				["content", outerOpen],
			] as const) {
				if (isOpen) await expectExists(page.getByTestId(id));
				else await expectNotExists(page.getByTestId(id));
			}
		}
	);
});

describe("ARIA Attributes", () => {
	it("should apply the correct `aria-describedby` attribute to the `Dialog.Content` element", async () => {
		await open();

		const content = page.getByTestId("content");
		const description = page.getByTestId("description").element() as HTMLElement;
		await expect.element(content).toHaveAttribute("aria-describedby", description.id);
	});

	it("should have role='heading'", async () => {
		await open();

		const title = page.getByTestId("title");
		await expect.element(title).toHaveAttribute("role", "heading");
	});

	it("should apply a default `aria-level` attribute to the `Dialog.Title` element", async () => {
		await open();

		const title = page.getByTestId("title");
		await expect.element(title).toHaveAttribute("aria-level", "2");
	});

	it("should allow setting a custom level for the `Dialog.Title` element", async () => {
		await open({
			titleProps: {
				level: 3,
			},
		});

		const title = page.getByTestId("title");
		await expect.element(title).toHaveAttribute("aria-level", "3");
	});

	it("should keep the `aria-describedby` attribute in sync with the `Dialog.Description` id", async () => {
		await open({
			descriptionProps: {
				id: "description-id",
			},
		});

		const content = page.getByTestId("content");
		const description = page.getByTestId("description").element() as HTMLElement;
		await expect.element(description).toHaveAttribute("id", "description-id");
		await expect.element(content).toHaveAttribute("aria-describedby", description.id);

		const updateIdButton = page.getByTestId("update-id");
		await updateIdButton.click();

		await expect.element(description).not.toHaveAttribute("id", "description-id");
		await expect.element(description).toHaveAttribute("id", "new-id");
		await expect.element(content).toHaveAttribute("aria-describedby", description.id);
	});
});

describe("Nested Dialogs", () => {
	it("should handle focus scoping correctly", async () => {
		await render(DialogNestedTest);
		const trigger = page.getByTestId("first-open");
		await trigger.click();
		await expectExists(page.getByTestId("first-close"));
		await expect.element(page.getByTestId("first-close")).toHaveFocus();
		await userEvent.keyboard(kbd.TAB);
		await expect.element(page.getByTestId("second-open")).toHaveFocus();
		await userEvent.keyboard(kbd.TAB);
		await expect.element(page.getByTestId("first-close")).toHaveFocus();
		await userEvent.keyboard(kbd.TAB);
		await expect.element(page.getByTestId("second-open")).toHaveFocus();
		await userEvent.keyboard(kbd.ENTER);
		await expectExists(page.getByTestId("second-close"));
		await expect.element(page.getByTestId("second-close")).toHaveFocus();
		await userEvent.keyboard(kbd.ENTER);
		await expectNotExists(page.getByTestId("second-close"));
		await expectExists(page.getByTestId("second-open"));
		await expect.element(page.getByTestId("second-open")).toHaveFocus();
	});

	it("should track dialog depth correctly", async () => {
		await render(DialogNestedTest);

		// open first dialog
		await page.getByTestId("first-open").click();
		await expectExists(page.getByTestId("first-content"));

		const firstContent = page.getByTestId("first-content").element() as HTMLElement;
		expect(firstContent.style.getPropertyValue("--bits-dialog-depth")).toBe("0");
		expect(firstContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("0");
		await expect
			.element(page.getByTestId("first-content"))
			.not.toHaveAttribute("data-nested-open");
		await expect
			.element(page.getByTestId("first-overlay"))
			.not.toHaveAttribute("data-nested-open");

		// open second dialog
		await page.getByTestId("second-open").click();
		await expectExists(page.getByTestId("second-content"));

		const secondContent = page.getByTestId("second-content").element() as HTMLElement;
		expect(firstContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("1");
		expect(secondContent.style.getPropertyValue("--bits-dialog-depth")).toBe("1");
		expect(secondContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("0");
		await expect
			.element(page.getByTestId("first-content"))
			.toHaveAttribute("data-nested-open", "");
		await expect
			.element(page.getByTestId("first-overlay"))
			.toHaveAttribute("data-nested-open", "");
		await expect
			.element(page.getByTestId("second-content"))
			.not.toHaveAttribute("data-nested-open");
		await expect.element(page.getByTestId("second-content")).toHaveAttribute("data-nested", "");
		await expect
			.element(page.getByTestId("second-overlay"))
			.not.toHaveAttribute("data-nested-open");
		await expect.element(page.getByTestId("second-content")).toHaveAttribute("data-nested", "");

		// open third dialog
		await page.getByTestId("third-open").click();
		await expectExists(page.getByTestId("third-content"));

		const thirdContent = page.getByTestId("third-content").element() as HTMLElement;
		expect(firstContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("2");
		expect(secondContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("1");
		expect(thirdContent.style.getPropertyValue("--bits-dialog-depth")).toBe("2");
		expect(thirdContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("0");
		await expect
			.element(page.getByTestId("first-content"))
			.toHaveAttribute("data-nested-open", "");
		await expect
			.element(page.getByTestId("first-overlay"))
			.toHaveAttribute("data-nested-open", "");
		await expect
			.element(page.getByTestId("second-content"))
			.toHaveAttribute("data-nested-open", "");
		await expect
			.element(page.getByTestId("second-overlay"))
			.toHaveAttribute("data-nested-open", "");
		await expect
			.element(page.getByTestId("third-content"))
			.not.toHaveAttribute("data-nested-open");
		await expect
			.element(page.getByTestId("third-overlay"))
			.not.toHaveAttribute("data-nested-open");

		// close third dialog
		await page.getByTestId("third-close").click();
		await expectNotExists(page.getByTestId("third-content"));

		expect(firstContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("1");
		expect(secondContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("0");
		await expect
			.element(page.getByTestId("first-content"))
			.toHaveAttribute("data-nested-open", "");
		await expect
			.element(page.getByTestId("first-overlay"))
			.toHaveAttribute("data-nested-open", "");
		await expect
			.element(page.getByTestId("second-content"))
			.not.toHaveAttribute("data-nested-open");
		await expect
			.element(page.getByTestId("second-overlay"))
			.not.toHaveAttribute("data-nested-open");

		// close second dialog
		await page.getByTestId("second-close").click();
		await expectNotExists(page.getByTestId("second-content"));

		expect(firstContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("0");
		await expect
			.element(page.getByTestId("first-content"))
			.not.toHaveAttribute("data-nested-open");
		await expect
			.element(page.getByTestId("first-overlay"))
			.not.toHaveAttribute("data-nested-open");
	});
});

describe("Nested Alert Dialogs and Dialogs", () => {
	it("should handle Alert Dialog nested inside Dialog with correct depth tracking", async () => {
		await render(DialogAlertDialogNestedTest);

		// open dialog
		await page.getByTestId("dialog-open").click();
		await expectExists(page.getByTestId("dialog-content"));

		const dialogContent = page.getByTestId("dialog-content").element() as HTMLElement;
		expect(dialogContent.style.getPropertyValue("--bits-dialog-depth")).toBe("0");
		expect(dialogContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("0");
		await expect
			.element(page.getByTestId("dialog-content"))
			.not.toHaveAttribute("data-nested-open");

		// open alert dialog inside
		await page.getByTestId("alert-open").click();
		await expectExists(page.getByTestId("alert-content"));

		const alertContent = page.getByTestId("alert-content").element() as HTMLElement;
		expect(dialogContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("1");
		expect(alertContent.style.getPropertyValue("--bits-dialog-depth")).toBe("1");
		expect(alertContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("0");
		await expect
			.element(page.getByTestId("dialog-content"))
			.toHaveAttribute("data-nested-open", "");
		await expect
			.element(page.getByTestId("dialog-overlay"))
			.toHaveAttribute("data-nested-open", "");
		await expect
			.element(page.getByTestId("alert-content"))
			.not.toHaveAttribute("data-nested-open");
		await expect.element(page.getByTestId("alert-content")).toHaveAttribute("data-nested", "");

		// close alert dialog
		await page.getByTestId("alert-cancel").click();
		await expectNotExists(page.getByTestId("alert-content"));

		expect(dialogContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("0");
		await expect
			.element(page.getByTestId("dialog-content"))
			.not.toHaveAttribute("data-nested-open");
		await expect
			.element(page.getByTestId("dialog-overlay"))
			.not.toHaveAttribute("data-nested-open");
	});

	it("should handle Dialog nested inside Alert Dialog with correct depth tracking", async () => {
		await render(DialogAlertDialogNestedTest);

		// open alert dialog
		await page.getByTestId("alert-first-open").click();
		await expectExists(page.getByTestId("alert-first-content"));

		const alertContent = page.getByTestId("alert-first-content").element() as HTMLElement;
		expect(alertContent.style.getPropertyValue("--bits-dialog-depth")).toBe("0");
		expect(alertContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("0");
		await expect
			.element(page.getByTestId("alert-first-content"))
			.not.toHaveAttribute("data-nested-open");

		// open dialog inside
		await page.getByTestId("dialog-nested-open").click();
		await expectExists(page.getByTestId("dialog-nested-content"));

		const dialogContent = page.getByTestId("dialog-nested-content").element() as HTMLElement;
		expect(alertContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("1");
		expect(dialogContent.style.getPropertyValue("--bits-dialog-depth")).toBe("1");
		expect(dialogContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("0");
		await expect
			.element(page.getByTestId("alert-first-content"))
			.toHaveAttribute("data-nested-open", "");
		await expect
			.element(page.getByTestId("alert-first-overlay"))
			.toHaveAttribute("data-nested-open", "");
		await expect
			.element(page.getByTestId("dialog-nested-content"))
			.not.toHaveAttribute("data-nested-open");
		await expect
			.element(page.getByTestId("dialog-nested-content"))
			.toHaveAttribute("data-nested", "");

		// close dialog
		await page.getByTestId("dialog-nested-close").click();
		await expectNotExists(page.getByTestId("dialog-nested-content"));

		expect(alertContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("0");
		await expect
			.element(page.getByTestId("alert-first-content"))
			.not.toHaveAttribute("data-nested-open");
		await expect
			.element(page.getByTestId("alert-first-overlay"))
			.not.toHaveAttribute("data-nested-open");
	});

	it("should handle three-level nesting: Dialog -> Alert Dialog -> Dialog", async () => {
		await render(DialogAlertDialogNestedTest);

		// open first dialog
		await page.getByTestId("dialog-open").click();
		await expectExists(page.getByTestId("dialog-content"));

		const dialogContent = page.getByTestId("dialog-content").element() as HTMLElement;
		expect(dialogContent.style.getPropertyValue("--bits-dialog-depth")).toBe("0");

		// open alert dialog
		await page.getByTestId("alert-open").click();
		await expectExists(page.getByTestId("alert-content"));

		const alertContent = page.getByTestId("alert-content").element() as HTMLElement;
		expect(dialogContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("1");
		expect(alertContent.style.getPropertyValue("--bits-dialog-depth")).toBe("1");

		// open nested dialog
		await page.getByTestId("nested-dialog-open").click();
		await expectExists(page.getByTestId("nested-dialog-content"));

		const nestedDialogContent = page
			.getByTestId("nested-dialog-content")
			.element() as HTMLElement;
		expect(dialogContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("2");
		expect(alertContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("1");
		expect(nestedDialogContent.style.getPropertyValue("--bits-dialog-depth")).toBe("2");
		expect(nestedDialogContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("0");

		// verify data attributes
		await expect
			.element(page.getByTestId("dialog-content"))
			.toHaveAttribute("data-nested-open", "");
		await expect
			.element(page.getByTestId("dialog-overlay"))
			.toHaveAttribute("data-nested-open", "");
		await expect
			.element(page.getByTestId("alert-content"))
			.toHaveAttribute("data-nested-open", "");
		await expect
			.element(page.getByTestId("alert-overlay"))
			.toHaveAttribute("data-nested-open", "");
		await expect
			.element(page.getByTestId("nested-dialog-content"))
			.not.toHaveAttribute("data-nested-open");
		await expect
			.element(page.getByTestId("nested-dialog-overlay"))
			.not.toHaveAttribute("data-nested-open");

		// close nested dialog
		await page.getByTestId("nested-dialog-close").click();
		await expectNotExists(page.getByTestId("nested-dialog-content"));

		expect(dialogContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("1");
		expect(alertContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("0");
		await expect
			.element(page.getByTestId("dialog-content"))
			.toHaveAttribute("data-nested-open", "");
		await expect
			.element(page.getByTestId("alert-content"))
			.not.toHaveAttribute("data-nested-open");

		// close alert dialog
		await page.getByTestId("alert-cancel").click();
		await expectNotExists(page.getByTestId("alert-content"));

		expect(dialogContent.style.getPropertyValue("--bits-dialog-nested-count")).toBe("0");
		await expect
			.element(page.getByTestId("dialog-content"))
			.not.toHaveAttribute("data-nested-open");
	});
});

describe("Integration with other components", () => {
	it("should allow opening nested floating components within the dialog", async () => {
		await render(DialogIntegrationTest);
		await page.getByTestId("dialog-trigger").click();
		await expectExists(page.getByTestId("dialog-content"));
		await page.getByTestId("dropdown-trigger").click();
		await expectExists(page.getByTestId("dropdown-content"));
		await userEvent.keyboard(kbd.ESCAPE);
		await expectNotExists(page.getByTestId("dropdown-content"));
		await expectExists(page.getByTestId("dialog-content"));
		await page.getByTestId("popover-trigger").click();
		await expectExists(page.getByTestId("popover-content"));
		await userEvent.keyboard(kbd.ESCAPE);
		await expectNotExists(page.getByTestId("popover-content"));
		await expectExists(page.getByTestId("dialog-content"));
		await userEvent.keyboard(kbd.ESCAPE);
		await expectNotExists(page.getByTestId("dialog-content"));
	});

	it("should not break tooltip when opened from tooltip trigger and disableCloseOnTriggerClick is true", async () => {
		// https://github.com/huntabyte/bits-ui/issues/1666
		await render(DialogTooltipTest);
		const trigger = page.getByTestId("trigger");
		await trigger.hover();
		await expectExists(page.getByTestId("tooltip-content"));
		await trigger.click();
		await expectExists(page.getByTestId("dialog-content"));
		await expectNotExists(page.getByTestId("tooltip-content"));
		await page.getByTestId("dialog-close").click();

		await expectNotExists(page.getByTestId("dialog-content"));
		await trigger.hover();
		await expectExists(page.getByTestId("tooltip-content"));
	});
});

describe("Scroll Lock", () => {
	it("should not add padding when scrollbar-gutter: stable is applied", async () => {
		await render(DialogScrollbarGutterTest);

		const initialPadding = document.body.style.paddingRight;

		await page.getByTestId("trigger").click();
		await expectExists(page.getByTestId("content"));

		// with scrollbar-gutter: stable, no padding compensation should be added
		expect(document.body.style.paddingRight).toBe(initialPadding);
	});

	it("should restore body pointer-events as soon as the dialog closes", async () => {
		// https://github.com/huntabyte/bits-ui/issues/2202
		await open();
		await vi.waitFor(() => expect(document.body.style.pointerEvents).toBe("none"));
		const restored = bodyPointerEventsOnRemoval(page.getByTestId("content").element());
		await userEvent.keyboard(kbd.ESCAPE);
		expect(await restored).toBe("");
	});

	describe("preventBodyPointerEvents={false}", () => {
		async function openPointerTest(overlay: boolean) {
			await expect.poll(() => document.body.style.pointerEvents).toBe("");
			await render(DialogBodyPointerTest, { overlay });
			await page.getByTestId("trigger").click();
			await expectExists(page.getByTestId("content"));
			await waitForDismissibleLayer(page.getByTestId("content"));
			await expect.poll(() => document.body.style.overflow).toBe("hidden");
		}

		it("should leave body pointer-events alone when an overlay is rendered", async () => {
			await openPointerTest(true);
			await tick();
			await new Promise((r) => setTimeout(r, 50));
			expect(document.body.style.pointerEvents).toBe("");

			// the overlay still catches outside interaction
			await page.getByTestId("overlay").click();
			await expectNotExists(page.getByTestId("content"));
		});

		it("should still block body pointer-events without an overlay", async () => {
			await openPointerTest(false);
			await expect.poll(() => document.body.style.pointerEvents).toBe("none");
			await userEvent.keyboard(kbd.ESCAPE);
			await expectNotExists(page.getByTestId("content"));
			await expect.poll(() => document.body.style.pointerEvents).toBe("");
		});

		it("should block body pointer-events while a menu inside the dialog is open", async () => {
			await openPointerTest(true);
			await page.getByTestId("menu-trigger").click();
			await expectExists(page.getByTestId("menu-content"));
			await expect.poll(() => document.body.style.pointerEvents).toBe("none");

			await userEvent.keyboard(kbd.ESCAPE);
			await expectNotExists(page.getByTestId("menu-content"));
			await expectExists(page.getByTestId("content"));
			await expect.poll(() => document.body.style.pointerEvents).toBe("");
			expect(document.body.style.overflow).toBe("hidden");
		});
	});

	it("should restore a single inline overflow axis on body after closing", async () => {
		// a lock left by the previous test releases on a delay and would reuse its stale snapshot
		await expect.poll(() => document.body.style.overflow).toBe("");
		document.body.style.overflowY = "scroll";
		try {
			await open();
			expect(document.body.style.overflowY).toBe("hidden");

			await userEvent.keyboard(kbd.ESCAPE);
			await expectNotExists(page.getByTestId("content"));

			await expect.poll(() => document.body.style.overflowY).toBe("scroll");
			expect(document.body.style.overflowX).toBe("");
			expect(document.body.style.pointerEvents).toBe("");
		} finally {
			document.body.removeAttribute("style");
		}
	});
});

/**
 * Regression for https://github.com/huntabyte/bits-ui/issues/2080
 *
 * DismissibleLayer used to schedule afterSleep(1) without cancelling on destroy.
 * Unmounting (or remounting) within that window left a timer that read a destroyed
 * $derived and could re-attach document pointerdown listeners to a dead instance.
 */
describe("DismissibleLayer teardown (derived_inert / #2080)", () => {
	function installDerivedInertCounter() {
		const counts = { inert: 0 };
		const orig = console.warn.bind(console);
		console.warn = (...args: unknown[]) => {
			const text = args.map(String).join(" ");
			if (text.includes("derived_inert")) counts.inert += 1;
			orig(...args);
		};
		return {
			counts,
			restore: () => {
				console.warn = orig;
			},
		};
	}

	/** A blur out of the layer is what lets it report the focus outside. */
	function moveFocusOutside() {
		page.getByTestId("content").element().dispatchEvent(new FocusEvent("blur"));
		document.body.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
	}

	it("should report focus moving outside", async () => {
		const onFocusOutside = vi.fn((event: FocusEvent) => event.preventDefault());
		await open({ contentProps: { onFocusOutside } });

		moveFocusOutside();
		await tick();

		expect(onFocusOutside).toHaveBeenCalledTimes(1);
	});

	it("should not run pending focus work after unmount", async () => {
		const onFocusOutside = vi.fn();
		const t = await open({ contentProps: { onFocusOutside } });

		moveFocusOutside();
		// Unmount synchronously before the focus handler's afterTick callback runs.
		t.unmount();
		await tick();

		expect(onFocusOutside).not.toHaveBeenCalled();
	});

	it("should not emit derived_inert when unmounted while open", async () => {
		const counter = installDerivedInertCounter();
		try {
			const t = await render(DialogTest, { open: true });
			await expectExists(page.getByTestId("content"));
			// Unmount while the layer is live — races the afterSleep(1) attach window.
			await t.unmount();
			await new Promise((r) => setTimeout(r, 50));
			expect(counter.counts.inert).toBe(0);
		} finally {
			counter.restore();
		}
	});

	it("should not auto-dismiss on sequential open after close via trigger-cycle", async () => {
		const counter = installDerivedInertCounter();
		try {
			await open();
			await page.getByTestId("close").click();
			await expectNotExists(page.getByTestId("content"));

			// Immediate pointer reopen — stale document listeners used to fire
			// onInteractOutside on the new layer (~10ms debounce) and close it.
			await page.getByTestId("trigger").click();
			await expectExists(page.getByTestId("content"));
			await new Promise((r) => setTimeout(r, 50));
			await expectExists(page.getByTestId("content"));
			expect(counter.counts.inert).toBe(0);
		} finally {
			counter.restore();
		}
	});
});

/**
 * TextSelectionLayer leaks a document `pointerdown` listener when a layer is
 * rapidly toggled open/closed. `#pointerdown` read `this.opts.ref.current` — a
 * writable `box` backed by a `$derived` owned by the (now destroyed) Content
 * component — as its first statement, before any enabled/target check. Every
 * document pointerdown then re-executed a destroyed derived and warned, for any
 * click target anywhere in the app, forever.
 *
 * NB: `derived_inert` was added after the svelte version this repo pins, so this
 * assertion only bites once the pinned svelte is new enough to emit it.
 */
describe("TextSelectionLayer teardown (derived_inert)", () => {
	function installCounter() {
		const counts = { inert: 0 };
		const orig = console.warn.bind(console);
		console.warn = (...args: unknown[]) => {
			if (args.map(String).join(" ").includes("derived_inert")) counts.inert += 1;
			orig(...args);
		};
		return {
			counts,
			restore: () => {
				console.warn = orig;
			},
		};
	}

	it("should not emit derived_inert on document pointerdown after teardown", async () => {
		const counter = installCounter();
		try {
			const t = await render(DialogTest, { open: false });
			for (let i = 0; i < 6; i++) {
				await t.rerender({ open: i % 2 === 0 });
				await new Promise((r) => setTimeout(r, 3));
			}
			await t.unmount();
			await new Promise((r) => setTimeout(r, 100));

			counter.counts.inert = 0;
			document.body.dispatchEvent(
				new PointerEvent("pointerdown", { bubbles: true, cancelable: true, button: 0 })
			);
			await new Promise((r) => setTimeout(r, 50));
			expect(counter.counts.inert).toBe(0);
		} finally {
			counter.restore();
		}
	});
});

describe("Text Selection", () => {
	function pointer(type: "pointerdown" | "pointerup") {
		page.getByTestId("content")
			.element()
			.dispatchEvent(
				new PointerEvent(type, {
					bubbles: true,
					cancelable: true,
					pointerType: "mouse",
					button: 0,
				})
			);
	}

	function bodyUserSelect() {
		return document.body.style.userSelect || document.body.style.webkitUserSelect;
	}

	it("should lock text selection overflow while pointing down inside the content", async () => {
		await open();
		await expect
			.element(page.getByTestId("content"))
			.not.toHaveAttribute("preventoverflowtextselection");
		pointer("pointerdown");
		expect(bodyUserSelect()).toBe("none");
		pointer("pointerup");
		expect(bodyUserSelect()).toBe("");
	});

	it("should pass preventOverflowTextSelection to the layer instead of rendering it as an attribute", async () => {
		await open({ contentProps: { preventOverflowTextSelection: false } });
		await expect
			.element(page.getByTestId("content"))
			.not.toHaveAttribute("preventoverflowtextselection");
		pointer("pointerdown");
		expect(bodyUserSelect()).toBe("");
		pointer("pointerup");
	});
});

it("should render content when opened by a descendant's onMount", async () => {
	await render(DialogOpenOnMountTest);
	await expectExists(page.getByTestId("content"));
});
