import { page, userEvent } from "vitest/browser";
import { expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import CommandExternalFilterTest from "./command-external-filter-test.svelte";

async function setup() {
	await render(CommandExternalFilterTest);
	const input = page.getByRole("combobox");
	const showResults = () => page.getByRole("button", { name: "Show external results" }).click();
	await expect.element(input).toHaveAttribute("aria-activedescendant", "colombo");
	return { input, showResults };
}

it("highlights the first external result after the list is reordered", async () => {
	const { input, showResults } = await setup();
	await input.click();
	await userEvent.keyboard("in");
	await showResults();
	await expect.element(input).toHaveAttribute("aria-activedescendant", "indianapolis");

	await input.click();
	await userEvent.keyboard("{Backspace}{Backspace}");
	await expect.element(input).toHaveAttribute("aria-activedescendant", "indianapolis");
	await showResults();

	await expect.element(input).toHaveAttribute("aria-activedescendant", "colombo");
	await input.click();
	await userEvent.keyboard("{Enter}");
	await expect.element(page.getByTestId("chosen-city")).toHaveTextContent("Colombo");
});

it("does not override keyboard navigation when external results arrive", async () => {
	const { input, showResults } = await setup();
	await input.click();
	await userEvent.keyboard("in");
	await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
	await expect.element(input).toHaveAttribute("aria-activedescendant", "indiana-knox");

	await showResults();
	await expect.element(page.getByRole("option").first()).toHaveTextContent("Indianapolis");
	await expect.element(input).toHaveAttribute("aria-activedescendant", "indiana-knox");
	await input.click();
	await userEvent.keyboard("{Enter}");
	await expect.element(page.getByTestId("chosen-city")).toHaveTextContent("Indiana Knox");
});

it("clears the active descendant after the external results become empty", async () => {
	const { input, showResults } = await setup();
	await input.click();
	await userEvent.keyboard("z");
	await showResults();

	await expect.element(input).not.toHaveAttribute("aria-activedescendant");
	await input.click();
	await userEvent.keyboard("{Backspace}");
	await showResults();
	await expect.element(input).toHaveAttribute("aria-activedescendant", "colombo");
});

it("does not override a controlled value when external results arrive", async () => {
	const { input, showResults } = await setup();
	await input.click();
	await userEvent.keyboard("in");
	await page.getByRole("button", { name: "Set controlled value" }).click();
	await expect.element(input).toHaveAttribute("aria-activedescendant", "indiana-knox");

	await showResults();
	await expect.element(page.getByRole("option").first()).toHaveTextContent("Indianapolis");
	await expect.element(input).toHaveAttribute("aria-activedescendant", "indiana-knox");
});

it("does not resume a previous external search after switching filter modes", async () => {
	const { input, showResults } = await setup();
	await input.click();
	await userEvent.keyboard("in");
	await showResults();
	await expect.element(input).toHaveAttribute("aria-activedescendant", "indianapolis");

	await input.click();
	await userEvent.keyboard("{Backspace}{Backspace}");
	const toggle = page.getByRole("button", { name: "Toggle internal filter" });
	await toggle.click();
	await toggle.click();
	await showResults();

	await expect.element(page.getByRole("option").first()).toHaveTextContent("Colombo");
	await expect.element(input).toHaveAttribute("aria-activedescendant", "indianapolis");
});
