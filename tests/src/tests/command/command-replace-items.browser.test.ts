import { expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { page, userEvent } from "vitest/browser";
import CommandReplaceItemsTest from "./command-replace-items-test.svelte";

it("selects a live replacement when the selected item is removed", async () => {
	await render(CommandReplaceItemsTest);
	const input = page.getByTestId("input");
	await expect.element(page.getByTestId("previous")).toHaveAttribute("data-selected");
	await userEvent.click(page.getByRole("button", { name: "Replace items" }));
	await expect.element(page.getByTestId("next")).toHaveAttribute("data-selected");
	await expect.element(page.getByTestId("selected-value")).toHaveTextContent("next");
	await expect
		.element(input)
		.toHaveAttribute("aria-activedescendant", page.getByTestId("next").element().id);
});

it("clears the active descendant when only disabled replacements remain", async () => {
	await render(CommandReplaceItemsTest, { disabledReplacement: true });
	const input = page.getByTestId("input");
	await expect.element(page.getByTestId("previous")).toHaveAttribute("data-selected");
	await userEvent.click(page.getByRole("button", { name: "Replace items" }));
	await expect.element(page.getByTestId("next")).toHaveAttribute("aria-disabled", "true");
	await expect.element(input).not.toHaveAttribute("aria-activedescendant");
	await expect.element(page.getByTestId("selected-value")).toHaveTextContent("");
});
