import { expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import PaginationTest, { type PaginationTestProps } from "./pagination-test.svelte";
import { page, server, userEvent } from "vitest/browser";
import { getTestKbd } from "../utils.js";

const kbd = getTestKbd();

async function setup(props: PaginationTestProps = { count: 100 }) {
	await render(PaginationTest, { ...props });

	const root = page.getByTestId("root");
	const range = page.getByTestId("range");
	const prev = page.getByTestId("prev-button");
	const next = page.getByTestId("next-button");

	return {
		root,
		range,
		prev,
		next,
	};
}

it("should navigate previous and Next button accordingly", async () => {
	const t = await setup();

	await expect.element(page.getByTestId("current-page")).toMatchTextContent("1");
	await t.prev.click({ force: true });
	await expect.element(page.getByTestId("current-page")).toMatchTextContent("1");
	await t.next.click();
	await expect.element(page.getByTestId("current-page")).toMatchTextContent("2");
	await t.next.click();
	await expect.element(page.getByTestId("current-page")).toMatchTextContent("3");
	await t.prev.click();
	await expect.element(page.getByTestId("current-page")).toMatchTextContent("2");
});

it("should change on clicked button", async () => {
	await setup();
	const page2 = page.getByTestId("page-2");
	await expect.element(page.getByTestId("current-page")).toMatchTextContent("1");
	await page2.click();
	await expect.element(page.getByTestId("current-page")).toMatchTextContent("2");

	const page10 = page.getByTestId("page-10");
	await page10.click();
	await expect.element(page.getByTestId("current-page")).toMatchTextContent("10");
});

it("should use the provided page label and keep the default for unlabeled pages", async () => {
	await setup({ count: 20, pageLabel: (value) => (value === 2 ? "Sida 2" : undefined) });

	await expect.element(page.getByTestId("page-1")).toHaveAccessibleName("Page 1");
	await expect.element(page.getByTestId("page-2")).toHaveAccessibleName("Sida 2");
});

it("should display the correct range of items being displayed", async () => {
	const t = await setup();
	await expect.element(page.getByTestId("range-start")).toMatchTextContent("1");
	await expect.element(page.getByTestId("range-end")).toMatchTextContent("10");
	await t.next.click();
	await expect.element(page.getByTestId("range-start")).toMatchTextContent("11");
	await expect.element(page.getByTestId("range-end")).toMatchTextContent("20");
});

it("should expose an empty item range when there are no items", async () => {
	await setup({ count: 0 });

	await expect.element(page.getByTestId("range-start")).toHaveTextContent("0");
	await expect.element(page.getByTestId("range-end")).toHaveTextContent("0");
});

it.each([
	[kbd.ARROW_RIGHT, 1, "next-button"],
	[kbd.HOME, 1, "next-button"],
	[kbd.ARROW_LEFT, 2, "prev-button"],
	[kbd.END, 2, "prev-button"],
])("should skip disabled buttons with %s on page %i", async (key, currentPage, trigger) => {
	await setup({ count: 20, page: currentPage, loop: true });

	(page.getByTestId(trigger).element() as HTMLElement).focus();
	await userEvent.keyboard(key);

	await expect.element(page.getByTestId(`page-${currentPage}`)).toHaveFocus();
});

// WebKit keeps focus on a button that becomes disabled (Chromium blurs it), so these only apply there.
it.runIf(server.browser === "webkit")(
	"should move to the last page with ArrowLeft when the focused Next button becomes disabled",
	async () => {
		await setup({ count: 20, page: 1 });
		(page.getByTestId("next-button").element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ENTER);
		await expect.element(page.getByTestId("current-page")).toHaveTextContent("2");
		await expect.element(page.getByTestId("next-button")).toBeDisabled();
		await userEvent.keyboard(kbd.ARROW_LEFT);
		await expect.element(page.getByTestId("page-2")).toHaveFocus();
	}
);

it.runIf(server.browser === "webkit")(
	"should not wrap to Prev with ArrowRight when the focused Next button becomes disabled and loop is off",
	async () => {
		await setup({ count: 20, page: 1 });
		(page.getByTestId("next-button").element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ENTER);
		await expect.element(page.getByTestId("next-button")).toBeDisabled();
		await userEvent.keyboard(kbd.ARROW_RIGHT);
		await expect.element(page.getByTestId("prev-button")).not.toHaveFocus();
	}
);

it("should apply the `disabled` attribute to a disabled page", async () => {
	await setup({ count: 100, disabledPage: 2 });
	await expect.element(page.getByTestId("page-2")).toBeDisabled();
	await expect.element(page.getByTestId("page-3")).not.toBeDisabled();
});

it.each([kbd.ENTER, kbd.SPACE])("should not change to a disabled page with %s", async (key) => {
	await setup({ count: 100, disabledPage: 2 });
	(page.getByTestId("page-2").element() as HTMLElement).focus();
	await userEvent.keyboard(key);
	await expect.element(page.getByTestId("current-page")).toHaveTextContent("1");
});

it("should skip a disabled page with arrow keys", async () => {
	await setup({ count: 100, disabledPage: 2 });
	(page.getByTestId("page-1").element() as HTMLElement).focus();
	await userEvent.keyboard(kbd.ARROW_RIGHT);
	await expect.element(page.getByTestId("page-3")).toHaveFocus();
	await userEvent.keyboard(kbd.ARROW_LEFT);
	await expect.element(page.getByTestId("page-1")).toHaveFocus();
});
