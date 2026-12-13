import { expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { getTestKbd } from "../utils.js";
import DisabledOptionTest from "./disabled-option-test.svelte";

const kbd = getTestKbd();

it.each([
	{ component: "Combobox", multiple: false, key: kbd.ENTER },
	{ component: "Combobox", multiple: true, key: kbd.ENTER },
	{ component: "Select", multiple: false, key: kbd.ENTER },
	{ component: "Select", multiple: true, key: kbd.ENTER },
	{ component: "Select", multiple: false, key: kbd.SPACE },
	{ component: "Select", multiple: true, key: kbd.SPACE },
])(
	"$component ignores $key on a newly disabled option (multiple: $multiple)",
	async ({ component, multiple, key }) => {
		const onValueChange = vi.fn();
		await render(DisabledOptionTest, {
			combobox: component === "Combobox",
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
