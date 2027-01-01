import { expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { CalendarDateTime, Time, toZoned } from "@internationalized/date";
import { getTestKbd } from "../utils.js";
import TimeRangeFieldTest, { type TimeRangeFieldTestProps } from "./time-range-field-test.svelte";
import type { TimeValue } from "bits-ui";
import { page, userEvent } from "vitest/browser";
import TimeRangeFieldSpreadPropsTest from "./time-range-field-spread-props-test.svelte";
import { collectErrors } from "../browser-utils";

const kbd = getTestKbd();

const time = {
	start: new Time(12, 30),
	end: new Time(17, 30),
};

const calendarDateTime = {
	start: new CalendarDateTime(2022, 1, 1, 12, 30),
	end: new CalendarDateTime(2022, 3, 1, 12, 30),
};

const zonedDateTime = {
	start: toZoned(calendarDateTime.start, "America/New_York"),
	end: toZoned(calendarDateTime.end, "America/New_York"),
};

async function setup<T extends TimeValue = Time>(props: TimeRangeFieldTestProps<T> = {}) {
	// oxlint-disable-next-line no-explicit-any
	const returned = await render(TimeRangeFieldTest, { ...props } as any);

	const start = {
		input: page.getByTestId("start-input"),
		getHour: () => page.getByTestId("start-hour"),
		getMinute: () => page.getByTestId("start-minute"),
		getSecond: () => page.getByTestId("start-second"),
		getDayPeriod: () => page.getByTestId("start-dayPeriod"),
		getTimeZoneName: () => page.getByTestId("start-timeZoneName"),
		getHiddenInput: () =>
			returned.container.querySelector(
				"input[name='start-hidden-input']"
			) as HTMLInputElement,
		value: page.getByTestId("start-value"),
	};

	const end = {
		input: page.getByTestId("end-input"),
		getHour: () => page.getByTestId("end-hour"),
		getMinute: () => page.getByTestId("end-minute"),
		getSecond: () => page.getByTestId("end-second"),
		getDayPeriod: () => page.getByTestId("end-dayPeriod"),
		getTimeZoneName: () => page.getByTestId("end-timeZoneName"),
		getHiddenInput: () =>
			returned.container.querySelector("input[name='end-hidden-input']") as HTMLInputElement,
		value: page.getByTestId("end-value"),
	};

	const root = page.getByTestId("root").element() as HTMLElement;

	const label = page.getByTestId("label").element() as HTMLElement;

	return { start, end, root, label };
}

it("should populate segment with value - `Time`", async () => {
	const t = await setup({
		value: time,
		granularity: "second",
	});

	expect(t.start.getHour()).toMatchTextContent(String(time.start.hour));
	expect(t.start.getMinute()).toMatchTextContent(String(time.start.minute));
	expect(t.start.getSecond()).toMatchTextContent(String(time.start.second));
	expect(t.start.getDayPeriod()).toMatchTextContent("PM");
	expect(t.start.value).toMatchTextContent("12");

	expect(t.end.getHour()).toMatchTextContent("05");
	expect(t.end.getMinute()).toMatchTextContent(String(time.end.minute));
	expect(t.end.getSecond()).toMatchTextContent(String(time.end.second));
	expect(t.end.getDayPeriod()).toMatchTextContent("PM");
	expect(t.end.value).toMatchTextContent("17:30:00");
});

it("should populate segment with value - `CalendarDateTime`", async () => {
	const t = await setup({
		value: calendarDateTime,
		granularity: "second",
	});

	expect(t.start.getHour()).toMatchTextContent(String(calendarDateTime.start.hour));
	expect(t.start.getMinute()).toMatchTextContent(String(calendarDateTime.start.minute));
	expect(t.start.getSecond()).toMatchTextContent(String(calendarDateTime.start.second));
	expect(t.start.getDayPeriod()).toMatchTextContent("PM");
	expect(t.start.value).toMatchTextContent(calendarDateTime.start.toString());

	expect(t.end.getHour()).toMatchTextContent(String(calendarDateTime.end.hour));
	expect(t.end.getMinute()).toMatchTextContent(String(calendarDateTime.end.minute));
	expect(t.end.getSecond()).toMatchTextContent(String(calendarDateTime.end.second));
	expect(t.end.getDayPeriod()).toMatchTextContent("PM");
	expect(t.end.value).toMatchTextContent(calendarDateTime.end.toString());
});

it("should populate segment with value - `ZonedDateTime`", async () => {
	const t = await setup({
		value: zonedDateTime,
		granularity: "second",
	});

	expect(t.start.getHour()).toMatchTextContent(String(calendarDateTime.start.hour));
	expect(t.start.getMinute()).toMatchTextContent(String(calendarDateTime.start.minute));
	expect(t.start.getSecond()).toMatchTextContent(String(calendarDateTime.start.second));
	expect(t.start.getDayPeriod()).toMatchTextContent("PM");
	expect(t.start.getTimeZoneName()).toMatchTextContent("EST");
	expect(t.start.value).toMatchTextContent(calendarDateTime.start.toString());

	expect(t.end.getHour()).toMatchTextContent(String(calendarDateTime.end.hour));
	expect(t.end.getMinute()).toMatchTextContent(String(calendarDateTime.end.minute));
	expect(t.end.getSecond()).toMatchTextContent(String(calendarDateTime.end.second));
	expect(t.end.getDayPeriod()).toMatchTextContent("PM");
	expect(t.end.getTimeZoneName()).toMatchTextContent("EST");
	expect(t.end.value).toMatchTextContent(calendarDateTime.end.toString());
});

it("should navigate between the fields", async () => {
	const t = await setup({
		value: time,
		granularity: "second",
		locale: "en-US",
	});

	const fields = ["start", "end"] as const;
	const segments = ["hour", "minute", "second", "dayPeriod"] as const;

	await t.start.getHour().click();

	for (const field of fields) {
		for (const segment of segments) {
			if (field === "start" && segment === "hour") continue;
			const seg = page.getByTestId(`${field}-${segment}`);
			await userEvent.keyboard(kbd.ARROW_RIGHT);
			await expect.element(seg).toHaveFocus();
		}
	}

	await t.start.getHour().click();

	for (const field of fields) {
		for (const segment of segments) {
			if (field === "start" && segment === "hour") continue;
			const seg = page.getByTestId(`${field}-${segment}`);
			await userEvent.keyboard(kbd.TAB);
			await expect.element(seg).toHaveFocus();
		}
	}
});

it("should navigate between the fields - right to left", async () => {
	const t = await setup({
		value: time,
		granularity: "second",
		locale: "en-US",
	});

	const fields = ["end", "start"] as const;
	const segments = ["dayPeriod", "second", "minute", "hour"] as const;

	await t.end.getDayPeriod().click();

	for (const field of fields) {
		for (const segment of segments) {
			if (field === "end" && segment === "dayPeriod") continue;
			const seg = page.getByTestId(`${field}-${segment}`);
			await userEvent.keyboard(kbd.ARROW_LEFT);
			await expect.element(seg).toHaveFocus();
		}
	}

	await t.end.getDayPeriod().click();

	for (const field of fields) {
		for (const segment of segments) {
			if (field === "end" && segment === "dayPeriod") continue;
			const seg = page.getByTestId(`${field}-${segment}`);
			await userEvent.keyboard(kbd.SHIFT_TAB);
			await expect.element(seg).toHaveFocus();
		}
	}
});

it("should respect `bind:value` to the value", async () => {
	const t = await setup({
		value: time,
		granularity: "second",
	});
	await expect.element(t.start.value).toMatchTextContent(time.start.toString());
	await expect.element(t.end.value).toMatchTextContent(time.end.toString());

	await t.start.getHour().click();
	await userEvent.keyboard("2");
	await expect.element(t.start.value).toMatchTextContent("14:30:00");
	await expect.element(t.end.value).toMatchTextContent(time.end.toString());
});

it("should keep 24 hour semantics when typing the start hour with hourCycle 24", async () => {
	const t = await setup({
		value: {
			start: new Time(14, 30, 0),
			end: new Time(17, 30, 0),
		},
		granularity: "second",
		hourCycle: 24,
	});

	await expect.element(t.start.value).toMatchTextContent("14:30:00");
	await expect.element(t.end.value).toMatchTextContent("17:30:00");

	await t.start.getHour().click();
	await userEvent.keyboard("2");

	await expect.element(t.start.value).toMatchTextContent("02:30:00");
	await expect.element(t.end.value).toMatchTextContent("17:30:00");
});

it("should render an input for the start and end", async () => {
	const t = await setup({
		startProps: {
			name: "start-hidden-input",
		},
		endProps: {
			name: "end-hidden-input",
		},
	});
	await expect.element(t.start.getHiddenInput()).toBeInTheDocument();
	await expect.element(t.end.getHiddenInput()).toBeInTheDocument();
});

it("should disable both hidden inputs when the `disabled` prop is set to true", async () => {
	const t = await setup({
		disabled: true,
		startProps: {
			name: "start-hidden-input",
		},
		endProps: {
			name: "end-hidden-input",
		},
	});
	await expect.element(t.start.getHiddenInput()).toBeDisabled();
	await expect.element(t.end.getHiddenInput()).toBeDisabled();
});

it("should populate calendar date with keyboard", async () => {
	const t = await setup({ value: time });

	await t.start.getHour().click();

	await userEvent.keyboard("{1}");
	await userEvent.keyboard("{2}");
	await expect.element(t.start.getMinute()).toHaveFocus();
	await userEvent.keyboard("{3}");
	await userEvent.keyboard("{4}");
	await expect.element(t.start.getDayPeriod()).toHaveFocus();
	await userEvent.keyboard("{P}");
	await userEvent.keyboard(kbd.ARROW_RIGHT);
	await expect.element(t.end.getHour()).toHaveFocus();
	await userEvent.keyboard("{1}");
	await userEvent.keyboard("{2}");
	await userEvent.keyboard("{3}");
	await userEvent.keyboard("{5}");
	await expect.element(t.end.getDayPeriod()).toHaveFocus();

	await expect.element(t.start.value).toMatchTextContent("12:34:00");
	await expect.element(t.end.value).toMatchTextContent("12:35:00");
});

it("should clear the start value when a start segment is cleared with backspace", async () => {
	const t = await setup({
		value: { start: new Time(12, 30), end: new Time(17, 30) },
		hourCycle: 24,
		startProps: { name: "start-hidden-input" },
	});
	await expect.element(t.start.getHiddenInput()).toHaveValue("12:30:00");

	await t.start.getMinute().click();
	await userEvent.keyboard(kbd.BACKSPACE);
	await userEvent.keyboard(kbd.BACKSPACE);

	await expect.element(t.start.getMinute()).toMatchTextContent("––");
	await expect.element(t.start.getHour()).toMatchTextContent("12");
	await expect.element(t.start.getHiddenInput()).toHaveValue("");
});

// function extractTime(time: TimeValue): string {
// 	if (time instanceof Time) {
// 		return time.toString();
// 	}
// 	return new Time(time.hour, time.minute, time.second).toString();
// }

it("should fall back to the default placeholder when spread props are reassigned during mount (#1950)", async () => {
	const errors = await collectErrors(() => render(TimeRangeFieldSpreadPropsTest));
	expect(errors).toEqual([]);
	await expect.element(page.getByTestId("root")).toHaveAttribute("data-updated");
	await expect.element(page.getByTestId("start-hour")).toMatchTextContent("––");
	await expect.element(page.getByTestId("end-minute")).toMatchTextContent("––");
});

it("should reset partially entered segments when the value is reset externally", async () => {
	const { start, end } = await setup({ hourCycle: 24 });

	await start.getHour().click();
	await userEvent.keyboard("12");
	await end.getHour().click();
	await userEvent.keyboard("08");
	await expect.element(start.getHour()).toHaveTextContent("12");
	await expect.element(end.getHour()).toHaveTextContent("08");

	await page.getByTestId("reset").click();
	await expect.element(start.getHour()).toHaveTextContent("––");
	await expect.element(end.getHour()).toHaveTextContent("––");
});

for (const side of ["start", "end"] as const) {
	it(`should call \`onValueChange\` with an empty range when a ${side} segment is cleared`, async () => {
		const calls: string[] = [];
		const t = await setup({
			value: { start: new Time(12, 30), end: new Time(17, 30) },
			hourCycle: 24,
			onValueChange: (v) => calls.push(`${v?.start} - ${v?.end}`),
		});

		await t[side].getMinute().click();
		await userEvent.keyboard(kbd.BACKSPACE);
		const partial = side === "start" ? "12:03:00 - 17:30:00" : "12:30:00 - 17:03:00";
		await expect.poll(() => calls).toEqual([partial]);
		await userEvent.keyboard(kbd.BACKSPACE);
		await expect.poll(() => calls).toEqual([partial, "undefined - undefined"]);

		// the other segments are kept
		await expect.element(t.start.input).toHaveTextContent(side === "start" ? "12:––" : "12:30");
		await expect.element(t.end.input).toHaveTextContent(side === "end" ? "17:––" : "17:30");

		// an external reset still clears them
		await page.getByTestId("reset").click();
		await expect.element(t.start.input).toHaveTextContent("––:––");
		await expect.element(t.end.input).toHaveTextContent("––:––");
	});
}

it("should keep working when the parent stores `undefined` after a segment is cleared", async () => {
	const errors = await collectErrors(async () => {
		const t = await setup({
			value: { start: new Time(12, 30), end: new Time(17, 30) },
			hourCycle: 24,
			unsetIncomplete: true,
		});

		await t.end.getMinute().click();
		await userEvent.keyboard(kbd.BACKSPACE);
		await userEvent.keyboard(kbd.BACKSPACE);
		await expect.element(t.end.value).toHaveTextContent("");
		await expect.element(t.end.input).toHaveTextContent("17:––");

		await userEvent.keyboard("15");
		await expect.element(t.end.value).toHaveTextContent("17:15:00");

		// a reset right after a clear is still applied
		await t.end.getMinute().click();
		await userEvent.keyboard(kbd.BACKSPACE);
		await userEvent.keyboard(kbd.BACKSPACE);
		await expect.element(t.end.input).toHaveTextContent("17:––");
		await page.getByTestId("reset").click();
		await expect.element(t.start.input).toHaveTextContent("––:––");
		await expect.element(t.end.input).toHaveTextContent("––:––");
	});
	expect(errors).toEqual([]);
});
