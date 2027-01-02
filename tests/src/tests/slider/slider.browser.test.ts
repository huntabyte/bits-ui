// Credit to @paoloricciuti for this code via melt :)
import { expect, it, vi, describe } from "vitest";
import { render } from "vitest-browser-svelte";
import { getTestKbd } from "../utils.js";
import SliderMultiTest, { type SliderMultiTestProps } from "./slider-test-multi.svelte";
import SliderRangeTest, { type SliderMultiRangeTestProps } from "./slider-range-test.svelte";
import SliderWithLabelsTest, {
	type SliderWithLabelsTestProps,
} from "./slider-test-with-labels.svelte";
import SliderInAccordionTest from "./slider-in-accordion-test.svelte";
import SliderManyStepsTest, {
	type SliderManyStepsTestProps,
} from "./slider-many-steps-test.svelte";
import { page, userEvent, type Locator } from "vitest/browser";
import { SliderRootState } from "../../../../packages/bits-ui/dist/bits/slider/slider.svelte.js";

const kbd = getTestKbd();

async function renderSlider(props: SliderMultiTestProps = {}) {
	return await render(SliderMultiTest, { ...props });
}
async function renderSliderRange(props: SliderMultiRangeTestProps = {}) {
	return await render(SliderRangeTest, { ...props });
}
async function renderSliderWithLabels(props: SliderWithLabelsTestProps = {}) {
	return await render(SliderWithLabelsTest, { ...props });
}

async function setup(
	props: SliderMultiTestProps | SliderWithLabelsTestProps = {},
	kind: "default" | "range" | "labels" = "default"
) {
	let t: Awaited<ReturnType<typeof render>>;
	if (kind === "default") {
		t = await renderSlider(props as SliderMultiTestProps);
	} else if (kind === "range") {
		t = await renderSliderRange(props as SliderMultiRangeTestProps);
	} else {
		t = await renderSliderWithLabels(props as SliderWithLabelsTestProps);
	}

	const root = page.getByTestId("root");

	function getAllByTestId(testId: Parameters<typeof page.getByTestId>[0]) {
		return page.getByTestId(testId).all();
	}
	return { root, getAllByTestId, rerender: t.rerender };
}

it("should have a thumb positioned at 30% of the container", async () => {
	await setup();

	const thumb = page.getByTestId("thumb");
	await expect.element(thumb).toBeInTheDocument();

	expect(isCloseEnough(30, (thumb.element() as HTMLElement).style.left)).toBeTruthy();
});
it("should have a range that covers from 0 to 30%", async () => {
	await setup();

	const range = page.getByTestId("range");
	await expect.element(range).toBeInTheDocument();

	expect(isCloseEnough(0, (range.element() as HTMLElement).style.left)).toBeTruthy();
	expect(isCloseEnough(70, (range.element() as HTMLElement).style.right)).toBeTruthy();
});

it.each([kbd.ARROW_RIGHT, kbd.ARROW_UP])("should change by 1% when pressing %s", async (key) => {
	await setup();

	const thumb = page.getByTestId("thumb");
	await expect.element(thumb).toBeInTheDocument();
	const range = page.getByTestId("range");
	await expect.element(range).toBeInTheDocument();

	(thumb.element() as HTMLElement).focus();
	await userEvent.keyboard(key);

	expectPercentage({
		percentage: 31,
		thumb: thumb.element() as HTMLElement,
		range: range.element() as HTMLElement,
	});
});

it.each([kbd.ARROW_LEFT, kbd.ARROW_DOWN])("should change by 1% when pressing %s", async (key) => {
	await setup();

	const thumb = page.getByTestId("thumb").element() as HTMLElement;
	const range = page.getByTestId("range").element() as HTMLElement;
	thumb.focus();

	await userEvent.keyboard(key);

	expectPercentage({ percentage: 29, thumb, range });
});

it("should go to minimum when pressing Home", async () => {
	await setup();

	const thumb = page.getByTestId("thumb").element() as HTMLElement;
	const range = page.getByTestId("range").element() as HTMLElement;

	thumb.focus();
	await userEvent.keyboard(kbd.HOME);

	expectPercentage({ percentage: 0, thumb, range });
});

it("should go to maximum when pressing End", async () => {
	await setup();
	const thumb = page.getByTestId("thumb").element() as HTMLElement;
	const range = page.getByTestId("range").element() as HTMLElement;

	thumb.focus();
	await userEvent.keyboard(kbd.END);

	expectPercentage({ percentage: 100, thumb, range });
});

it("should call onValueChange when the value changes", async () => {
	const mock = vi.fn();
	await setup({
		onValueChange: mock,
	});

	const thumb = page.getByTestId("thumb").element() as HTMLElement;
	thumb.focus();

	await userEvent.keyboard(kbd.ARROW_RIGHT);
	expect(mock).toHaveBeenCalledWith([31]);
});

it("should not allow the value to change when the `disabled` prop is set to true", async () => {
	await setup({ disabled: true });

	const thumb = page.getByTestId("thumb").element() as HTMLElement;
	const range = page.getByTestId("range").element() as HTMLElement;

	thumb.focus();
	await userEvent.keyboard(kbd.HOME);
	expectPercentage({ percentage: 30, thumb, range });
});

it("should recalculate thumb position when a hidden slider becomes visible", async () => {
	await render(SliderInAccordionTest);

	const secondThumb = page.getByTestId("thumb-2");
	await expect.element(secondThumb).toBeInTheDocument();

	await userEvent.click(page.getByTestId("2-trigger"));

	await vi.waitFor(() => {
		expect(isCloseEnough(10, (secondThumb.element() as HTMLElement).style.left)).toBeTruthy();
	});
});

describe("range", () => {
	it("should have a thumb positioned at 20% of the container and one at 80%", async () => {
		await setup({}, "range");

		const thumb0 = page.getByTestId("thumb-0").element() as HTMLElement;
		expect(thumb0).toBeInTheDocument();
		const thumb1 = page.getByTestId("thumb-1").element() as HTMLElement;
		expect(thumb1).toBeInTheDocument();

		expect(isCloseEnough(20, thumb0.style.left)).toBeTruthy();
		expect(isCloseEnough(80, thumb1.style.left)).toBeTruthy();
	});

	it("should have a range that covers from 20% to 80%", async () => {
		await setup({}, "range");

		const range = page.getByTestId("range").element() as HTMLElement;
		expect(range).toBeInTheDocument();

		expect(isCloseEnough(20, range.style.left)).toBeTruthy();
		expect(isCloseEnough(20, range.style.right)).toBeTruthy();
	});

	it.each([kbd.ARROW_RIGHT, kbd.ARROW_UP])(
		"should change by 1% when pressing %s (pressing on the first thumb)",
		async (key) => {
			await setup({}, "range");

			const thumb0 = page.getByTestId("thumb-0").element() as HTMLElement;
			const thumb1 = page.getByTestId("thumb-1").element() as HTMLElement;
			const range = page.getByTestId("range").element() as HTMLElement;

			thumb0.focus();
			await userEvent.keyboard(key);

			expectPercentages({ percentages: [21, 80], thumbs: [thumb0, thumb1], range });
		}
	);

	it.each([kbd.ARROW_RIGHT, kbd.ARROW_UP])(
		"should change by 1% when pressing %s (pressing on the last thumb)",
		async (key) => {
			await setup({}, "range");

			const thumb0 = page.getByTestId("thumb-0").element() as HTMLElement;
			const thumb1 = page.getByTestId("thumb-1").element() as HTMLElement;
			const range = page.getByTestId("range").element() as HTMLElement;

			thumb1.focus();
			await userEvent.keyboard(key);

			expectPercentages({ percentages: [20, 81], thumbs: [thumb0, thumb1], range });
		}
	);

	it.each([kbd.ARROW_LEFT, kbd.ARROW_DOWN])(
		"should change by 1% when pressing %s (pressing on the first thumb)",
		async (key) => {
			await setup({}, "range");

			const thumb0 = page.getByTestId("thumb-0").element() as HTMLElement;
			const thumb1 = page.getByTestId("thumb-1").element() as HTMLElement;
			const range = page.getByTestId("range").element() as HTMLElement;

			thumb0.focus();
			await userEvent.keyboard(key);

			expectPercentages({ percentages: [19, 80], thumbs: [thumb0, thumb1], range });
		}
	);

	it.each([kbd.ARROW_LEFT, kbd.ARROW_DOWN])(
		"should change by 1% when pressing %s (pressing on the last thumb)",
		async (key) => {
			await setup({}, "range");

			const thumb0 = page.getByTestId("thumb-0").element() as HTMLElement;
			const thumb1 = page.getByTestId("thumb-1").element() as HTMLElement;
			const range = page.getByTestId("range").element() as HTMLElement;

			thumb1.focus();
			await userEvent.keyboard(key);

			expectPercentages({ percentages: [20, 79], thumbs: [thumb0, thumb1], range });
		}
	);

	it.each([kbd.ARROW_RIGHT, kbd.ARROW_UP])(
		"should swap handler places when they overlap pressing %s (going up)",
		async (key) => {
			await setup(
				{
					value: [49, 51],
				},
				"range"
			);

			const thumb0 = page.getByTestId("thumb-0").element() as HTMLElement;
			const thumb1 = page.getByTestId("thumb-1").element() as HTMLElement;
			const range = page.getByTestId("range").element() as HTMLElement;

			thumb0.focus();
			await userEvent.keyboard(key);
			await userEvent.keyboard(key);
			await userEvent.keyboard(key);

			expectPercentages({ percentages: [51, 52], thumbs: [thumb0, thumb1], range });
			expect(thumb1).toHaveFocus();
		}
	);

	it.each([kbd.ARROW_RIGHT, kbd.ARROW_UP])(
		"should call onValueChange when handlers swap places when they overlap pressing %s (going up)",
		async (key) => {
			const mock = vi.fn();
			await setup(
				{
					value: [49, 51],
					onValueChange: mock,
				},
				"range"
			);

			const thumb0 = page.getByTestId("thumb-0").element() as HTMLElement;
			const thumb1 = page.getByTestId("thumb-1").element() as HTMLElement;
			const range = page.getByTestId("range").element() as HTMLElement;

			thumb0.focus();
			await userEvent.keyboard(key);
			expect(mock).toHaveBeenCalledWith([50, 51]);
			await userEvent.keyboard(key);
			expect(mock).toHaveBeenCalledWith([51, 51]);
			await userEvent.keyboard(key);
			expect(mock).toHaveBeenCalledWith([51, 52]);

			expectPercentages({ percentages: [51, 52], thumbs: [thumb0, thumb1], range });
			expect(thumb1).toHaveFocus();
		}
	);

	it.each([kbd.ARROW_LEFT, kbd.ARROW_DOWN])(
		"should swap handler places when they overlap pressing %s (going down)",
		async (key) => {
			await setup(
				{
					value: [49, 51],
				},
				"range"
			);

			const thumb0 = page.getByTestId("thumb-0").element() as HTMLElement;
			const thumb1 = page.getByTestId("thumb-1").element() as HTMLElement;
			const range = page.getByTestId("range").element() as HTMLElement;

			thumb1.focus();
			await userEvent.keyboard(key);
			await userEvent.keyboard(key);
			await userEvent.keyboard(key);

			expectPercentages({ percentages: [48, 49], thumbs: [thumb0, thumb1], range });
			expect(thumb0).toHaveFocus();
		}
	);

	it("should bring thumb to 0  to minimum when pressing Home", async () => {
		await setup({}, "range");

		const thumb0 = page.getByTestId("thumb-0").element() as HTMLElement;
		const thumb1 = page.getByTestId("thumb-1").element() as HTMLElement;
		const range = page.getByTestId("range").element() as HTMLElement;

		thumb0.focus();
		await userEvent.keyboard(kbd.HOME);

		expectPercentages({ percentages: [0, 80], thumbs: [thumb0, thumb1], range });
	});

	it("should bring thumb 1  to maximum when pressing End", async () => {
		await setup({}, "range");

		const thumb0 = page.getByTestId("thumb-0").element() as HTMLElement;
		const thumb1 = page.getByTestId("thumb-1").element() as HTMLElement;
		const range = page.getByTestId("range").element() as HTMLElement;

		thumb1.focus();
		await userEvent.keyboard(kbd.END);

		expectPercentages({ percentages: [20, 100], thumbs: [thumb0, thumb1], range });
	});

	it("should bring thumb 1  to minimum when pressing Home (thumbs swap places)", async () => {
		await setup({}, "range");

		const thumb0 = page.getByTestId("thumb-0").element() as HTMLElement;
		const thumb1 = page.getByTestId("thumb-1").element() as HTMLElement;
		const range = page.getByTestId("range").element() as HTMLElement;

		thumb1.focus();
		await userEvent.keyboard(kbd.HOME);

		expectPercentages({ percentages: [0, 20], thumbs: [thumb0, thumb1], range });
		expect(thumb0).toHaveFocus();
	});

	it("should bring thumb 0 to maximum when pressing End (thumbs swap places)", async () => {
		await setup({}, "range");

		const thumb0 = page.getByTestId("thumb-0").element() as HTMLElement;
		const thumb1 = page.getByTestId("thumb-1").element() as HTMLElement;
		const range = page.getByTestId("range").element() as HTMLElement;

		thumb0.focus();
		await userEvent.keyboard(kbd.END);

		expectPercentages({ percentages: [80, 100], thumbs: [thumb0, thumb1], range });
		expect(thumb1).toHaveFocus();
	});

	it.each([
		{ key: kbd.END, from: 0, to: 2, expected: [20, 30, 100] },
		{ key: kbd.HOME, from: 2, to: 0, expected: [0, 10, 20] },
	])(
		"should keep the values sorted when $key moves a thumb past two others",
		async ({ key, from, to, expected }) => {
			const onValueChange = vi.fn();
			const onValueCommit = vi.fn();
			await setup({ value: [10, 20, 30], onValueChange, onValueCommit }, "range");

			(page.getByTestId(`thumb-${from}`).element() as HTMLElement).focus();
			await userEvent.keyboard(key);

			expect(onValueChange).toHaveBeenLastCalledWith(expected);
			expect(onValueCommit).toHaveBeenLastCalledWith(expected);
			await expect.element(page.getByTestId(`thumb-${to}`)).toHaveFocus();
		}
	);

	it("should keep the values sorted when a fast drag moves a thumb past two others", async () => {
		const onValueCommit = vi.fn();
		await setup({ value: [10, 20, 30], onValueCommit }, "range");

		const root = page.getByTestId("root").element() as HTMLElement;
		const thumb = page.getByTestId("thumb-0").element() as HTMLElement;
		// the test slider has no size of its own
		Object.assign(root.style, { display: "flex", width: "200px" });
		const { left, width, top } = root.getBoundingClientRect();
		const at = (percent: number): PointerEventInit => ({
			bubbles: true,
			cancelable: true,
			clientX: left + (width * percent) / 100,
			clientY: top,
		});

		thumb.dispatchEvent(new PointerEvent("pointerdown", at(10)));
		document.dispatchEvent(new PointerEvent("pointermove", at(50)));
		await expect.element(page.getByTestId("thumb-2")).toHaveFocus();
		// the drag goes on with the same value
		document.dispatchEvent(new PointerEvent("pointermove", at(25)));
		document.dispatchEvent(new PointerEvent("pointerup", at(25)));

		expect(onValueCommit).toHaveBeenLastCalledWith([20, 25, 30]);
		await expect.element(page.getByTestId("thumb-1")).toHaveFocus();
	});
});

describe("small min, max, step", () => {
	it("should have a thumb positioned at 50% of the container", async () => {
		await setup({
			value: [0.5],
			min: 0,
			max: 1,
			step: 0.01,
		});

		const thumb = page.getByTestId("thumb").element() as HTMLElement;
		expect(thumb).toBeInTheDocument();

		expect(isCloseEnough(50, thumb.style.left)).toBeTruthy();
	});

	it.each([kbd.ARROW_RIGHT, kbd.ARROW_UP])(
		"should change by 1% when pressing %s",
		async (key) => {
			await setup({
				value: [0.5],
				min: 0,
				max: 1,
				step: 0.01,
			});

			const thumb = page.getByTestId("thumb").element() as HTMLElement;
			const range = page.getByTestId("range").element() as HTMLElement;

			thumb.focus();
			await userEvent.keyboard(key);

			expectPercentage({ percentage: 51, thumb, range });
		}
	);

	it.each([kbd.ARROW_LEFT, kbd.ARROW_DOWN])(
		"should change by 10% when pressing %s",
		async (key) => {
			await setup({
				value: [0.5],
				min: 0,
				max: 1,
				step: 0.01,
			});

			const thumb = page.getByTestId("thumb").element() as HTMLElement;
			const range = page.getByTestId("range").element() as HTMLElement;

			thumb.focus();
			await userEvent.keyboard(key);

			expectPercentage({ percentage: 49, thumb, range });
		}
	);
});

describe("slider (negative min)", () => {
	it("should have a thumb positioned at 50% of the container", async () => {
		await setup({
			value: [0],
			min: -50,
			max: 50,
			step: 1,
		});

		const thumb = page.getByTestId("thumb").element() as HTMLElement;
		expect(thumb).toBeInTheDocument();

		expect(isCloseEnough(50, thumb.style.left)).toBeTruthy();
	});

	it.each([kbd.ARROW_RIGHT, kbd.ARROW_UP])(
		"should change by 1% when pressing %s",
		async (key) => {
			await setup({
				value: [0],
				min: -50,
				max: 50,
				step: 1,
			});

			const thumb = page.getByTestId("thumb").element() as HTMLElement;
			const range = page.getByTestId("range").element() as HTMLElement;

			thumb.focus();
			await userEvent.keyboard(key);

			expectPercentage({ percentage: 51, thumb, range });
		}
	);

	it.each([kbd.ARROW_LEFT, kbd.ARROW_DOWN])(
		"should change by 10% when pressing %s",
		async (key) => {
			await setup({
				value: [0],
				min: -50,
				max: 50,
				step: 1,
			});

			const thumb = page.getByTestId("thumb").element() as HTMLElement;
			const range = page.getByTestId("range").element() as HTMLElement;

			thumb.focus();
			await userEvent.keyboard(key);

			expectPercentage({ percentage: 49, thumb, range });
		}
	);
});

describe("slider (value=[5], min=0, max=10, step=1)", () => {
	const props = {
		value: [5],
		min: 0,
		max: 10,
		step: 1,
	};

	it("should render 11 ticks", async () => {
		const t = await setup(props);

		expect(t.getAllByTestId("tick")).toHaveLength(11);
	});

	it("should have a data-bounded attribute on ticks 0-5", async () => {
		const t = await setup(props);

		const ticks = t.getAllByTestId("tick");
		for (let i = 0; i <= 5; ++i) {
			expect(ticks[i]).toHaveAttribute("data-bounded");
		}
	});

	it("should not have a data-bounded attribute on ticks 6-10", async () => {
		const t = await setup(props);

		const ticks = t.getAllByTestId("tick");
		for (let i = 6; i <= 10; ++i) {
			expect(ticks[i]).not.toHaveAttribute("data-bounded");
		}
	});
});

describe("slider (min=0, max=8, step=3)", () => {
	it("should render 3 ticks", async () => {
		const t = await setup({
			min: 0,
			max: 8,
			step: 3,
		});

		expect(t.getAllByTestId("tick")).toHaveLength(3);
	});
});

describe("slider (min=0, max=9, step=3)", () => {
	it("should render 4 ticks", async () => {
		const t = await setup({
			min: 0,
			max: 9,
			step: 3,
		});

		expect(t.getAllByTestId("tick")).toHaveLength(4);
	});
});

describe("slider (value=[3,6], min=0, max=10, step=3)", () => {
	const props = {
		value: [3, 6],
		min: 0,
		max: 10,
		step: 3,
	};

	it("should render 4 ticks", async () => {
		const t = await setup(props);

		expect(t.getAllByTestId("tick")).toHaveLength(4);
	});

	it("should have a data-bounded attribute on ticks 1,2", async () => {
		const t = await setup(props);

		const ticks = t.getAllByTestId("tick");
		for (const i of [1, 2]) {
			expect(ticks[i]).toHaveAttribute("data-bounded");
		}
	});

	it("should not have a data-bounded attribute on ticks 0,3", async () => {
		const t = await setup(props);

		const ticks = t.getAllByTestId("tick");
		for (const i of [0, 3]) {
			expect(ticks[i]).not.toHaveAttribute("data-bounded");
		}
	});

	it("should have a data-selected attribute only on the ticks with a thumb", async () => {
		const t = await setup(props, "range");

		const isSelected = () =>
			t.getAllByTestId("tick").map((tick) => tick.element().hasAttribute("data-selected"));

		expect(isSelected()).toEqual([false, true, true, false]);

		(page.getByTestId("thumb-1").element() as HTMLElement).focus();
		await userEvent.keyboard(kbd.ARROW_RIGHT);

		await vi.waitFor(() => expect(isSelected()).toEqual([false, true, false, true]));
	});
});

describe("slider changing options after building", () => {
	const props = {
		value: [5],
		min: 0,
		max: 10,
		step: 1,
	};

	it("should change the min", async () => {
		const t = await setup(props);

		expect(t.getAllByTestId("tick")).toHaveLength(11);

		await t.rerender({ ...props, resetMin: 2 });

		expect(t.getAllByTestId("tick")).toHaveLength(9);
	});

	it("should change the max", async () => {
		const t = await setup(props);

		expect(t.getAllByTestId("tick")).toHaveLength(11);

		await t.rerender({ ...props, resetMax: 8 });

		expect(t.getAllByTestId("tick")).toHaveLength(9);
	});

	it("should change the  step", async () => {
		const t = await setup(props);

		expect(t.getAllByTestId("tick")).toHaveLength(11);

		await t.rerender({ ...props, resetStep: 2 });

		expect(t.getAllByTestId("tick")).toHaveLength(6);
	});
});

describe("floating point precision", () => {
	it("should handle decimal steps without floating point precision errors", async () => {
		const mock = vi.fn();
		await setup({
			value: [1.1],
			min: 0,
			max: 2,
			step: 0.1,
			onValueChange: mock,
		});

		const thumb = page.getByTestId("thumb").element() as HTMLElement;
		thumb.focus();

		// move right by one step (from 1.1 to 1.2)
		await userEvent.keyboard(kbd.ARROW_RIGHT);

		// check that the value is exactly 1.2, not 1.2000000000000002
		expect(mock).toHaveBeenCalledWith([1.2]);

		// check the aria-valuenow attribute for precision
		expect(thumb).toHaveAttribute("aria-valuenow", "1.2");
		expect(thumb).toHaveAttribute("data-value", "1.2");
	});

	it("should handle smaller decimal steps (0.01) without precision errors", async () => {
		const mock = vi.fn();
		await setup({
			value: [0.11],
			min: 0,
			max: 1,
			step: 0.01,
			onValueChange: mock,
		});

		const thumb = page.getByTestId("thumb").element() as HTMLElement;
		thumb.focus();

		// move right by one step (from 0.11 to 0.12)
		await userEvent.keyboard(kbd.ARROW_RIGHT);

		// check that the value is exactly 0.12
		expect(mock).toHaveBeenCalledWith([0.12]);
		expect(thumb).toHaveAttribute("aria-valuenow", "0.12");
		expect(thumb).toHaveAttribute("data-value", "0.12");
	});

	it("should generate correct step values for decimal steps", async () => {
		const t = await setup({
			value: [1.2],
			min: 1,
			max: 1.5,
			step: 0.1,
		});

		const ticks = t.getAllByTestId("tick");
		expect(ticks).toHaveLength(6); // 1.0, 1.1, 1.2, 1.3, 1.4, 1.5

		// check that tick values are precise
		expect(ticks[0]).toHaveAttribute("data-value", "1");
		expect(ticks[1]).toHaveAttribute("data-value", "1.1");
		expect(ticks[2]).toHaveAttribute("data-value", "1.2");
		expect(ticks[3]).toHaveAttribute("data-value", "1.3");
		expect(ticks[4]).toHaveAttribute("data-value", "1.4");
		expect(ticks[5]).toHaveAttribute("data-value", "1.5");
	});

	it("should step from `min` when `min` has more decimal places than `step`", async () => {
		const t = await setup({
			value: [0.5],
			min: 0.5,
			max: 5.5,
			step: 1,
		});

		const ticks = t.getAllByTestId("tick");
		expect(ticks).toHaveLength(6);
		expect(ticks[0]).toHaveAttribute("data-value", "0.5");
		expect(ticks[5]).toHaveAttribute("data-value", "5.5");

		const thumb = page.getByTestId("thumb").element() as HTMLElement;
		expect(thumb).toHaveAttribute("aria-valuenow", "0.5");

		thumb.focus();
		await userEvent.keyboard(kbd.ARROW_RIGHT);
		expect(thumb).toHaveAttribute("aria-valuenow", "1.5");

		await userEvent.keyboard(kbd.END);
		expect(thumb).toHaveAttribute("aria-valuenow", "5.5");
	});

	it("should not step past `max` when `max` has more decimal places than `step`", async () => {
		const t = await setup({
			value: [1],
			min: 0,
			max: 1.5,
			step: 1,
		});

		expect(t.getAllByTestId("tick")).toHaveLength(2);

		const thumb = page.getByTestId("thumb").element() as HTMLElement;
		thumb.focus();
		await userEvent.keyboard(kbd.ARROW_RIGHT);
		expect(thumb).toHaveAttribute("aria-valuenow", "1");
	});

	it("should not step past `max` when `max / step` has a floating point error", async () => {
		const t = await setup({
			value: [0.07],
			min: 0,
			max: 0.07,
			step: 0.01,
		});

		expect(t.getAllByTestId("tick")).toHaveLength(8);

		const thumb = page.getByTestId("thumb").element() as HTMLElement;
		thumb.focus();
		await userEvent.keyboard(kbd.ARROW_RIGHT);
		expect(thumb).toHaveAttribute("aria-valuenow", "0.07");
	});

	it("should step from `min` when `min` is written in exponent notation", async () => {
		const t = await setup({
			value: [1.5e-7],
			min: 1.5e-7,
			max: 1e-6,
			step: 1e-7,
		});

		const ticks = t.getAllByTestId("tick");
		expect(ticks).toHaveLength(9);
		expect(ticks[0]).toHaveAttribute("data-value", "1.5e-7");
		expect(ticks[8]).toHaveAttribute("data-value", "9.5e-7");
	});

	it("should round a `min` from floating point arithmetic to the decimal places of `step`", async () => {
		const t = await setup({
			value: [0.3],
			min: 0.1 + 0.2,
			max: 1,
			step: 0.1,
		});

		expect(t.getAllByTestId("tick")[0]).toHaveAttribute("data-value", "0.3");
	});

	it("should reach `max` when `step` divides it but needs 17 significant digits", async () => {
		const t = await setup({
			value: [0],
			min: 0,
			max: Math.PI,
			step: Math.PI / 2,
		});

		const ticks = t.getAllByTestId("tick");
		expect(ticks).toHaveLength(3);
		expect(ticks[2]).toHaveAttribute("data-value", String(Math.PI));

		const thumb = page.getByTestId("thumb").element() as HTMLElement;
		thumb.focus();
		await userEvent.keyboard(kbd.END);
		expect(thumb).toHaveAttribute("aria-valuenow", String(Math.PI));
	});
});

const IS_ENOUGH_CLOSE = 0.0001;

/**
 * Unfortunately sometimes floating point arithmetic still strikes
 * so we need to check that we are close enough rather than precisely
 */
function isCloseEnough(value: number, style: string) {
	const numStyle = Number.parseFloat(style.replace("%", ""));
	return Math.abs(numStyle - value) < IS_ENOUGH_CLOSE;
}

function expectPercentage({
	percentage,
	thumb,
	range,
}: {
	percentage: number;
	thumb: HTMLElement;
	range: HTMLElement;
}) {
	expect(isCloseEnough(percentage, thumb.style.left)).toBeTruthy();
	expect(isCloseEnough(0, range.style.left)).toBeTruthy();
	expect(isCloseEnough(100 - percentage, range.style.right)).toBeTruthy();
}

function expectPercentages({
	percentages,
	thumbs,
	range,
}: {
	percentages: number[];
	thumbs: HTMLElement[];
	range: HTMLElement;
}) {
	let lesserPercentage = Number.POSITIVE_INFINITY;
	let higherPercentage = Number.NEGATIVE_INFINITY;
	for (let i = 0; i < percentages.length; i++) {
		const thumb = thumbs[i] as HTMLElement;
		const percentage = percentages[i] as number;
		if (percentage > higherPercentage) {
			higherPercentage = percentage;
		}
		if (percentage < lesserPercentage) {
			lesserPercentage = percentage;
		}
		expect(isCloseEnough(percentage, thumb.style.left)).toBeTruthy();
	}
	expect(isCloseEnough(lesserPercentage, range.style.left)).toBeTruthy();
	expect(isCloseEnough(100 - higherPercentage, range.style.right)).toBeTruthy();
}

describe("labels", () => {
	describe("tick labels", () => {
		it("should render tick labels with correct data attributes", async () => {
			const t = await setup({ value: [50], min: 0, max: 100, step: 25 }, "labels");

			const tickLabels = t.getAllByTestId(/^tick-label-/);
			expect(tickLabels).toHaveLength(5);

			const firstTickLabel = t.getAllByTestId("tick-label-0")[0];
			expect(firstTickLabel).toHaveAttribute("data-value", "0");
			expect(firstTickLabel).toHaveAttribute("data-orientation", "horizontal");
			expect(firstTickLabel).toHaveAttribute("data-bounded");
			expect(firstTickLabel).toHaveAttribute("data-slider-tick-label");
			expect(firstTickLabel).toHaveAttribute("data-position", "top");

			const selectedTickLabel = t.getAllByTestId("tick-label-2")[0];
			expect(selectedTickLabel).toHaveAttribute("data-value", "50");
			expect(selectedTickLabel).toHaveAttribute("data-selected");
			expect(selectedTickLabel).toHaveAttribute("data-bounded");

			const unboundedTickLabel = t.getAllByTestId("tick-label-3")[0];
			expect(unboundedTickLabel).toHaveAttribute("data-value", "75");
			expect(unboundedTickLabel).not.toHaveAttribute("data-bounded");
			expect(unboundedTickLabel).not.toHaveAttribute("data-selected");
		});

		it("should render tick labels with correct content", async () => {
			const t = await setup({ value: [50], min: 0, max: 100, step: 25 }, "labels");

			const tickLabels = t.getAllByTestId(/^tick-label-/);
			const expectedValues = ["0", "25", "50", "75", "100"];

			tickLabels.forEach((label: Locator, index: number) => {
				expect(label.element().textContent).toBe(expectedValues[index]);
			});
		});

		it("should position tick labels correctly with different positions", async () => {
			const t = await setup(
				{
					value: [50],
					min: 0,
					max: 100,
					step: 50,
					tickLabelPosition: "bottom",
				},
				"labels"
			);

			const tickLabels = t.getAllByTestId(/^tick-label-/);
			tickLabels.forEach((label: Locator) => {
				expect(label).toHaveAttribute("data-position", "bottom");
				expect((label.element() as HTMLElement).style.top).toBe("100%");
			});
		});

		it("should handle disabled state correctly", async () => {
			const t = await setup(
				{
					value: [50],
					min: 0,
					max: 100,
					step: 50,
					disabled: true,
				},
				"labels"
			);

			const tickLabels = t.getAllByTestId(/^tick-label-/);
			tickLabels.forEach((label: Locator) => {
				expect(label.element()).toHaveAttribute("data-disabled");
			});
		});

		it("should handle vertical orientation correctly", async () => {
			const t = await setup(
				{
					value: [50],
					min: 0,
					max: 100,
					step: 50,
					orientation: "vertical",
				},
				"labels"
			);

			const tickLabels = t.getAllByTestId(/^tick-label-/);
			tickLabels.forEach((label: Locator) => {
				expect(label.element()).toHaveAttribute("data-orientation", "vertical");
				expect(label.element()).toHaveAttribute("data-position", "left");
			});
		});

		it("should update bounded state when value changes", async () => {
			const t = await setup(
				{
					value: [25],
					min: 0,
					max: 100,
					step: 25,
				},
				"labels"
			);

			// initially, ticks 0 and 1 should be bounded
			let tickLabels = t.getAllByTestId(/^tick-label-/);
			expect(tickLabels[0]).toHaveAttribute("data-bounded");
			expect(tickLabels[1]).toHaveAttribute("data-bounded");
			expect(tickLabels[2]).not.toHaveAttribute("data-bounded");

			// change value to 75
			await t.rerender({ value: [75], min: 0, max: 100, step: 25 });

			tickLabels = t.getAllByTestId(/^tick-label-/);
			expect(tickLabels[0]).toHaveAttribute("data-bounded");
			expect(tickLabels[1]).toHaveAttribute("data-bounded");
			expect(tickLabels[2]).toHaveAttribute("data-bounded");
			expect(tickLabels[3]).toHaveAttribute("data-bounded");
			expect(tickLabels[4]).not.toHaveAttribute("data-bounded");
		});
	});

	describe("thumb labels", () => {
		it("should render thumb labels with correct data attributes", async () => {
			await setup({ value: [50] }, "labels");

			const thumbLabel = page.getByTestId("thumb-label-0");
			expect(thumbLabel).toHaveAttribute("data-value", "50");
			expect(thumbLabel).toHaveAttribute("data-orientation", "horizontal");
			expect(thumbLabel).toHaveAttribute("data-slider-thumb-label");
			expect(thumbLabel).toHaveAttribute("data-position", "top");
			expect(thumbLabel).not.toHaveAttribute("data-disabled");
			expect(thumbLabel).not.toHaveAttribute("data-active");
		});

		it("should render thumb labels with correct content", async () => {
			await setup({ value: [75] }, "labels");

			const thumbLabel = page.getByTestId("thumb-label-0");
			expect(thumbLabel.element().textContent).toBe("75");
		});

		it("should handle disabled state correctly", async () => {
			await setup(
				{
					value: [50],
					disabled: true,
				},
				"labels"
			);

			const thumbLabel = page.getByTestId("thumb-label-0");
			expect(thumbLabel).toHaveAttribute("data-disabled");
		});

		it("should position thumb labels correctly with different positions", async () => {
			await setup(
				{
					value: [50],
					thumbLabelPosition: "bottom",
				},
				"labels"
			);

			const thumbLabel = page.getByTestId("thumb-label-0");
			expect(thumbLabel).toHaveAttribute("data-position", "bottom");
			expect((thumbLabel.element() as HTMLElement).style.top).toBe("100%");
		});

		it("should handle vertical orientation correctly", async () => {
			await setup(
				{
					value: [50],
					orientation: "vertical",
				},
				"labels"
			);

			const thumbLabel = page.getByTestId("thumb-label-0");
			expect(thumbLabel).toHaveAttribute("data-orientation", "vertical");
			expect(thumbLabel).toHaveAttribute("data-position", "left");
		});

		it("should update value when thumb moves", async () => {
			await setup({ value: [50] }, "labels");

			const thumb = page.getByTestId("thumb-0").element() as HTMLElement;
			const thumbLabel = page.getByTestId("thumb-label-0").element() as HTMLElement;

			thumb.focus();
			await userEvent.keyboard(kbd.ARROW_RIGHT);

			expect(thumbLabel).toHaveAttribute("data-value", "51");
			expect(thumbLabel.textContent).toBe("51");
		});

		it("should handle multiple thumb labels correctly", async () => {
			const t = await setup(
				{
					value: [20, 80],
				},
				"labels"
			);

			const thumbLabels = t.getAllByTestId(/^thumb-label-/);
			expect(thumbLabels).toHaveLength(2);

			const thumbLabel0 = page.getByTestId("thumb-label-0").element() as HTMLElement;
			const thumbLabel1 = page.getByTestId("thumb-label-1").element() as HTMLElement;

			expect(thumbLabel0).toHaveAttribute("data-value", "20");
			expect(thumbLabel0.textContent).toBe("20");

			expect(thumbLabel1).toHaveAttribute("data-value", "80");
			expect(thumbLabel1.textContent).toBe("80");
		});

		it("should maintain correct labels when thumbs swap positions (autoSort=true)", async () => {
			await setup(
				{
					value: [49, 51],
				},
				"labels"
			);

			const thumb0 = page.getByTestId("thumb-0").element() as HTMLElement;
			const thumbLabel0 = page.getByTestId("thumb-label-0").element() as HTMLElement;
			const thumbLabel1 = page.getByTestId("thumb-label-1").element() as HTMLElement;

			thumb0.focus();
			await userEvent.keyboard(kbd.ARROW_RIGHT);
			await userEvent.keyboard(kbd.ARROW_RIGHT);
			await userEvent.keyboard(kbd.ARROW_RIGHT);

			expect(thumbLabel0).toHaveAttribute("data-value", "51");
			expect(thumbLabel1).toHaveAttribute("data-value", "52");
		});

		it("should maintain correct labels when thumbs swap positions (autoSort=false)", async () => {
			await setup(
				{
					value: [49, 51],
					autoSort: false,
				},
				"labels"
			);

			const thumb0 = page.getByTestId("thumb-0").element() as HTMLElement;
			const thumbLabel0 = page.getByTestId("thumb-label-0").element() as HTMLElement;
			const thumbLabel1 = page.getByTestId("thumb-label-1").element() as HTMLElement;

			thumb0.focus();
			await userEvent.keyboard(kbd.ARROW_RIGHT);
			await userEvent.keyboard(kbd.ARROW_RIGHT);
			await userEvent.keyboard(kbd.ARROW_RIGHT);

			expect(thumbLabel0).toHaveAttribute("data-value", "52");
			expect(thumbLabel1).toHaveAttribute("data-value", "51");
		});
	});

	describe("label alignment", () => {
		it.each([
			["horizontal", "ltr"],
			["horizontal", "rtl"],
			["vertical", "ltr"],
			["vertical", "rtl"],
		] as const)("should center labels on the thumb (%s, %s)", async (orientation, dir) => {
			await setup(
				{
					value: [25],
					step: 25,
					orientation,
					dir,
					style: "display: block; position: relative; width: 200px; height: 200px;",
				},
				"labels"
			);

			const getCenter = (testId: string) => {
				const rect = page.getByTestId(testId).element().getBoundingClientRect();
				return orientation === "horizontal"
					? rect.left + rect.width / 2
					: rect.top + rect.height / 2;
			};

			await expect.element(page.getByTestId("thumb-0")).toBeInTheDocument();
			const thumbCenter = getCenter("thumb-0");
			expect(getCenter("thumb-label-0")).toBeCloseTo(thumbCenter, 0);
			expect(getCenter("tick-label-1")).toBeCloseTo(thumbCenter, 0);
		});
	});

	describe("labels with custom steps", () => {
		it("should render correct tick labels for custom step values", async () => {
			const t = await setup(
				{
					value: [6],
					min: 0,
					max: 9,
					step: 3,
				},
				"labels"
			);

			const tickLabels = t.getAllByTestId(/^tick-label-/);
			expect(tickLabels).toHaveLength(4); // 0, 3, 6, 9

			const expectedValues = ["0", "3", "6", "9"];
			tickLabels.forEach((label: Locator, index: number) => {
				expect(label.element().textContent).toBe(expectedValues[index]);
			});

			// Check bounded state
			expect(tickLabels[0]).toHaveAttribute("data-bounded");
			expect(tickLabels[1]).toHaveAttribute("data-bounded");
			expect(tickLabels[2]).toHaveAttribute("data-bounded");
			expect(tickLabels[2]).toHaveAttribute("data-selected");
			expect(tickLabels[3]).not.toHaveAttribute("data-bounded");
		});

		it("should handle fractional step values correctly", async () => {
			const t = await setup(
				{
					value: [0.5],
					min: 0,
					max: 1,
					step: 0.25,
				},
				"labels"
			);

			const tickLabels = t.getAllByTestId(/^tick-label-/);
			expect(tickLabels).toHaveLength(5); // 0, 0.25, 0.5, 0.75, 1

			const expectedValues = ["0", "0.25", "0.5", "0.75", "1"];
			tickLabels.forEach((label: Locator, index: number) => {
				expect(label.element().textContent).toBe(expectedValues[index]);
			});
		});
	});

	describe("labels visibility", () => {
		it("should render both types of labels when both are enabled", async () => {
			const t = await setup(
				{
					value: [50],
					min: 0,
					max: 100,
					step: 50,
					showTickLabels: true,
					showThumbLabels: true,
				},
				"labels"
			);

			const tickLabels = t.getAllByTestId(/^tick-label-/);
			const thumbLabels = t.getAllByTestId(/^thumb-label-/);

			expect(tickLabels.length).toBeGreaterThan(0);
			expect(thumbLabels.length).toBeGreaterThan(0);
		});
	});
});

describe("non-finite bounds (#1663)", () => {
	it.each([
		{ max: Infinity },
		{ min: -Infinity },
		{ max: Number.NaN },
		{ step: Number.POSITIVE_INFINITY },
		{ step: 0 },
	])("should throw a descriptive error for %o", async (props) => {
		await expect(setup(props)).rejects.toThrow(/finite/);
	});
});

describe("many steps", () => {
	it("should not measure the DOM per step when the value changes and no ticks are rendered", async () => {
		await render(SliderManyStepsTest);
		const thumb = page.getByTestId("thumb");
		await expect.element(thumb).toBeInTheDocument();
		(thumb.element() as HTMLElement).focus();

		const querySelectorAll = vi.spyOn(Element.prototype, "querySelectorAll");
		try {
			for (let i = 0; i < 5; i++) await userEvent.keyboard(kbd.ARROW_RIGHT);
			await expect.element(thumb).toHaveAttribute("aria-valuenow", "5");
			// 10,001 steps: measuring once per step would query the thumbs tens of thousands of times
			expect(querySelectorAll.mock.calls.length).toBeLessThan(100);
		} finally {
			querySelectorAll.mockRestore();
		}
	});

	it("should still position every rendered tick", async () => {
		const t = await setup({ value: [5], min: 0, max: 10, step: 1 });
		const ticks = await t.getAllByTestId("tick");
		expect(ticks).toHaveLength(11);
		expect(isCloseEnough(50, (ticks[5]!.element() as HTMLElement).style.left)).toBeTruthy();
	});
});

describe("layout changes", () => {
	const nextFrame = () => new Promise((r) => requestAnimationFrame(r));
	const halveWidth = (el: HTMLElement) => {
		el.style.width = `${el.offsetWidth / 2}px`;
	};
	const unmeasured = [
		{ name: "trackPadding is set", props: { trackPadding: 5 } },
		{ name: "thumbPositioning is exact", props: { thumbPositioning: "exact" } },
	] as const;

	async function renderTracked(props: Partial<SliderManyStepsTestProps> = {}) {
		const create = vi.spyOn(SliderRootState, "create");
		// value 0 so a contained thumb's position depends on the track width
		const view = await render(SliderManyStepsTest, { max: 10, value: 0, ...props });
		const root = create.mock.results[0]!.value;
		create.mockRestore();
		const el = root.opts.ref.current as HTMLElement;
		const thumb = el.querySelector<HTMLElement>("[data-testid=thumb]")!;
		// let the initial resize observation settle
		await nextFrame();
		await nextFrame();
		return { view, root, el, thumb };
	}

	it.each(unmeasured)("does not recompute positions on resize when $name", async ({ props }) => {
		const subject = await renderTracked(props);
		const control = await renderTracked();
		const getThumbScale = vi.spyOn(subject.root, "getThumbScale");
		const controlLeft = control.thumb.style.left;

		halveWidth(subject.el);
		halveWidth(control.el);
		// both resizes go through the same observer, so once the measured control has moved,
		// the unmeasured subject would have recomputed too if it tracked layout changes
		await vi.waitFor(() => expect(control.thumb.style.left).not.toBe(controlLeft));
		await nextFrame();
		expect(getThumbScale).not.toHaveBeenCalled();
	});

	it.each(unmeasured)(
		"repositions on resize after switching from $name to contained",
		async ({ props }) => {
			const t = await renderTracked(props);
			await t.view.rerender({ trackPadding: undefined, thumbPositioning: "contain" });
			await nextFrame();
			const left = t.thumb.style.left;

			halveWidth(t.el);
			await vi.waitFor(() => expect(t.thumb.style.left).not.toBe(left));
		}
	);
});

describe("pointer release", () => {
	type OnValueCommit = (value: number | number[]) => void;
	const sliders = [
		{
			type: "single",
			setup: (onValueCommit: OnValueCommit) =>
				render(SliderManyStepsTest, { max: 100, value: 50, onValueCommit }),
		},
		{
			type: "multiple",
			setup: (onValueCommit: OnValueCommit) =>
				render(SliderMultiTest, { value: [50], onValueCommit }),
		},
	];

	it.each(sliders)("ends the $type drag on a stopped pointerup (#2377)", async ({ setup }) => {
		const onValueCommit = vi.fn<OnValueCommit>();
		await setup(onValueCommit);
		const root = page.getByTestId("root").element() as HTMLElement;
		// the multiple test slider has no size of its own
		Object.assign(root.style, { display: "flex", width: "200px" });
		const thumb = page.getByTestId("thumb");
		const { left, width } = root.getBoundingClientRect();
		const at = (ratio: number) => ({ bubbles: true, clientX: left + width * ratio });

		const panel = document.createElement("div");
		panel.addEventListener("pointerup", (e) => e.stopPropagation());
		document.body.appendChild(panel);
		try {
			const down = new PointerEvent("pointerdown", { ...at(0.5), buttons: 1 });
			thumb.element().dispatchEvent(down);
			document.dispatchEvent(new PointerEvent("pointermove", { ...at(0.7), buttons: 1 }));
			panel.dispatchEvent(new PointerEvent("pointerup", at(0.7)));
			document.dispatchEvent(new PointerEvent("pointermove", at(0.2)));

			await expect.element(thumb).toHaveAttribute("aria-valuenow", "70");
			expect(onValueCommit).toHaveBeenCalledTimes(1);
		} finally {
			panel.remove();
		}
	});

	it.each(sliders)("ends the $type drag when released while disabled", async ({ setup }) => {
		const onValueCommit = vi.fn<OnValueCommit>();
		const view = await setup(onValueCommit);
		const root = page.getByTestId("root").element() as HTMLElement;
		Object.assign(root.style, { display: "flex", width: "200px" });
		const { left, width } = root.getBoundingClientRect();
		const thumb = page.getByTestId("thumb");
		root.dispatchEvent(
			new PointerEvent("pointerdown", {
				bubbles: true,
				clientX: left + width / 2,
				buttons: 1,
			})
		);
		await expect.element(thumb).toHaveAttribute("data-active");

		await view.rerender({ disabled: true });
		document.dispatchEvent(new PointerEvent("pointerup"));
		await view.rerender({ disabled: false });
		document.dispatchEvent(new PointerEvent("pointermove", { clientX: left }));

		await expect.element(thumb).toHaveAttribute("aria-valuenow", "50");
		expect(thumb.element()).not.toHaveAttribute("data-active");
		expect(onValueCommit).not.toHaveBeenCalled();
	});
});
