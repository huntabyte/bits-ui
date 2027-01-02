import { expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { CalendarDate, CalendarDateTime, toZoned } from "@internationalized/date";
import { getTestKbd } from "../utils.js";
import DateRangeFieldTest, { type DateRangeFieldTestProps } from "./date-range-field-test.svelte";
import { page, userEvent } from "vitest/browser";
import DateRangeFieldSpreadPropsTest from "./date-range-field-spread-props-test.svelte";
import { collectErrors } from "../browser-utils";

const kbd = getTestKbd();

const calendarDate = {
	start: new CalendarDate(2022, 1, 1),
	end: new CalendarDate(2022, 3, 1),
};

const calendarDateTime = {
	start: new CalendarDateTime(2022, 1, 1, 12, 30),
	end: new CalendarDateTime(2022, 3, 1, 12, 30),
};
const zonedDateTime = {
	start: toZoned(calendarDateTime.start, "America/New_York"),
	end: toZoned(calendarDateTime.end, "America/New_York"),
};

async function setup(props: DateRangeFieldTestProps = {}) {
	const t = await render(DateRangeFieldTest, { ...props });

	const start = {
		month: page.getByTestId("start-month"),
		day: page.getByTestId("start-day"),
		year: page.getByTestId("start-year"),
		value: page.getByTestId("start-value"),
	};

	const end = {
		month: page.getByTestId("end-month"),
		day: page.getByTestId("end-day"),
		year: page.getByTestId("end-year"),
		value: page.getByTestId("end-value"),
	};

	const root = page.getByTestId("root");
	const startInput = page.getByTestId("start-input");
	const endInput = page.getByTestId("end-input");

	const label = page.getByTestId("label");

	return { ...t, start, end, root, startInput, endInput, label };
}

it("should populate segment with value - `CalendarDate`", async () => {
	const t = await setup({ value: calendarDate });

	await expect.element(t.start.month).toMatchTextContent(String(calendarDate.start.month));
	await expect.element(t.start.day).toMatchTextContent(String(calendarDate.start.day));
	await expect.element(t.start.year).toMatchTextContent(String(calendarDate.start.year));
	await expect.element(t.start.value).toMatchTextContent(calendarDate.start.toString());

	await expect.element(t.end.month).toMatchTextContent(String(calendarDate.end.month));
	await expect.element(t.end.day).toMatchTextContent(String(calendarDate.end.day));
	await expect.element(t.end.year).toMatchTextContent(String(calendarDate.end.year));
	await expect.element(t.end.value).toMatchTextContent(calendarDate.end.toString());
});

it("should populate segment with value - `CalendarDateTime`", async () => {
	const t = await setup({
		value: calendarDateTime,
		granularity: "second",
	});

	await expect.element(t.start.month).toMatchTextContent(String(calendarDateTime.start.month));
	await expect.element(t.start.day).toMatchTextContent(String(calendarDateTime.start.day));
	await expect.element(t.start.year).toMatchTextContent(String(calendarDateTime.start.year));
	await expect
		.element(page.getByTestId("start-hour"))
		.toMatchTextContent(String(calendarDateTime.start.hour));
	await expect
		.element(page.getByTestId("start-minute"))
		.toMatchTextContent(String(calendarDateTime.start.minute));
	await expect
		.element(page.getByTestId("start-second"))
		.toMatchTextContent(String(calendarDateTime.start.second));
	await expect.element(t.start.value).toMatchTextContent(calendarDateTime.start.toString());

	await expect.element(t.end.month).toMatchTextContent(String(calendarDateTime.end.month));
	await expect.element(t.end.day).toMatchTextContent(String(calendarDateTime.end.day));
	await expect.element(t.end.year).toMatchTextContent(String(calendarDateTime.end.year));
	await expect
		.element(page.getByTestId("end-hour"))
		.toMatchTextContent(String(calendarDateTime.end.hour));
	await expect
		.element(page.getByTestId("end-minute"))
		.toMatchTextContent(String(calendarDateTime.end.minute));
	await expect
		.element(page.getByTestId("end-second"))
		.toMatchTextContent(String(calendarDateTime.end.second));
	await expect.element(t.end.value).toMatchTextContent(calendarDateTime.end.toString());
});

it("should populate segment with value - `ZonedDateTime`", async () => {
	const t = await setup({
		value: zonedDateTime,
		granularity: "second",
	});

	await expect.element(t.start.month).toMatchTextContent(String(calendarDateTime.start.month));
	await expect.element(t.start.day).toMatchTextContent(String(calendarDateTime.start.day));
	await expect.element(t.start.year).toMatchTextContent(String(calendarDateTime.start.year));
	await expect
		.element(page.getByTestId("start-hour"))
		.toMatchTextContent(String(calendarDateTime.start.hour));
	await expect
		.element(page.getByTestId("start-minute"))
		.toMatchTextContent(String(calendarDateTime.start.minute));
	await expect
		.element(page.getByTestId("start-second"))
		.toMatchTextContent(String(calendarDateTime.start.second));
	await expect.element(t.start.value).toMatchTextContent(calendarDateTime.start.toString());

	await expect.element(t.end.month).toMatchTextContent(String(calendarDateTime.end.month));
	await expect.element(t.end.day).toMatchTextContent(String(calendarDateTime.end.day));
	await expect.element(t.end.year).toMatchTextContent(String(calendarDateTime.end.year));
	await expect
		.element(page.getByTestId("end-hour"))
		.toMatchTextContent(String(calendarDateTime.end.hour));
	await expect
		.element(page.getByTestId("end-minute"))
		.toMatchTextContent(String(calendarDateTime.end.minute));
	await expect
		.element(page.getByTestId("end-second"))
		.toMatchTextContent(String(calendarDateTime.end.second));
	await expect.element(t.end.value).toMatchTextContent(calendarDateTime.end.toString());
});

it("should navigate between the fields", async () => {
	await setup({ value: calendarDate });

	const fields = ["start", "end"] as const;
	const segments = ["month", "day", "year"] as const;

	await page.getByTestId("start-month").click();

	for (const field of fields) {
		for (const segment of segments) {
			if (field === "start" && segment === "month") continue;
			const seg = page.getByTestId(`${field}-${segment}`);
			await userEvent.keyboard(kbd.ARROW_RIGHT);
			await expect.element(seg).toHaveFocus();
		}
	}

	await page.getByTestId("start-month").click();

	for (const field of fields) {
		for (const segment of segments) {
			if (field === "start" && segment === "month") continue;
			const seg = page.getByTestId(`${field}-${segment}`);
			await userEvent.keyboard(kbd.TAB);
			await expect.element(seg).toHaveFocus();
		}
	}
});

it("should navigate between the fields - right to left", async () => {
	const t = await setup({ value: calendarDate });

	const fields = ["end", "start"] as const;
	const segments = ["year", "day", "month"] as const;

	await page.getByTestId("end-year").click();

	for (const field of fields) {
		for (const segment of segments) {
			if (field === "end" && segment === "year") continue;
			const seg = page.getByTestId(`${field}-${segment}`);
			await userEvent.keyboard(kbd.ARROW_LEFT);
			await expect.element(seg).toHaveFocus();
		}
	}

	await page.getByTestId("end-year").click();
	await expect.element(t.end.year).toHaveFocus();

	for (const field of fields) {
		for (const segment of segments) {
			if (field === "end" && segment === "year") continue;
			const seg = page.getByTestId(`${field}-${segment}`);
			await userEvent.keyboard(kbd.SHIFT_TAB);
			await expect.element(seg).toHaveFocus();
		}
	}
});

it("should navigate between the fields on separate lines in RTL", async () => {
	const t = await setup({ value: calendarDate, locale: "ar-EG" });
	(t.root.element() as HTMLElement).style.direction = "rtl";

	const segments = [t.start.day, t.start.month, t.start.year, t.end.day, t.end.month, t.end.year];

	await t.start.day.click();
	for (const segment of segments) {
		await expect.element(segment).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_LEFT);
	}
	for (const segment of segments.reverse()) {
		await expect.element(segment).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_RIGHT);
	}
});

it("should respect `bind:value` to the value", async () => {
	const t = await setup({ value: calendarDate });
	await expect.element(t.start.value).toMatchTextContent(calendarDate.start.toString());
	await expect.element(t.end.value).toMatchTextContent(calendarDate.end.toString());

	await t.start.month.click();
	await userEvent.keyboard("2");
	await expect.element(t.start.value).toMatchTextContent("2022-02-01");
	await expect.element(t.end.value).toMatchTextContent(calendarDate.end.toString());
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
	await expect
		.element(t.container.querySelector<HTMLInputElement>('input[name="start-hidden-input"]'))
		.toBeInTheDocument();
	await expect
		.element(t.container.querySelector<HTMLInputElement>('input[name="end-hidden-input"]'))
		.toBeInTheDocument();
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
	await expect
		.element(t.container.querySelector<HTMLInputElement>('input[name="start-hidden-input"]'))
		.toBeDisabled();
	await expect
		.element(t.container.querySelector<HTMLInputElement>('input[name="end-hidden-input"]'))
		.toBeDisabled();
});

it("should populate calendar date with keyboard", async () => {
	const t = await setup({ value: calendarDate });

	await page.getByTestId("start-month").click();

	await userEvent.keyboard("2142020");
	await userEvent.keyboard("2152020");

	await expect.element(t.start.value).toMatchTextContent("2020-02-14");
	await expect.element(t.end.value).toMatchTextContent("2020-02-15");
});

it("should allow valid days in end month regardless of start month", async () => {
	const t = await setup();

	await t.start.month.click();
	await userEvent.keyboard("2");
	await userEvent.keyboard("02");
	await userEvent.keyboard("2025");
	await userEvent.keyboard("12");
	await userEvent.keyboard("31");
	await userEvent.keyboard("2025");

	const seg = page.getByTestId(`end-day`);
	await expect.element(seg).toMatchTextContent("31");

	await expect.element(t.start.value).toMatchTextContent("2025-02-02");
	await expect.element(t.end.value).toMatchTextContent("2025-12-31");
});

it("should allow valid days in end month when a value is prepopulated", async () => {
	await setup({
		value: {
			start: new CalendarDate(2025, 2, 1),
			end: new CalendarDate(2025, 5, 31),
		},
	});

	const seg = page.getByTestId("end-day");
	await expect.element(seg).toMatchTextContent("31");

	(seg.element() as HTMLElement).focus();
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(seg).toMatchTextContent("30");
});

it("should allow valid days in the end month with a day-first locale", async () => {
	const t = await setup({
		locale: "en-GB",
		value: {
			// start sits in a 30-day month, end in a 31-day one
			start: new CalendarDate(2024, 11, 1),
			end: new CalendarDate(2026, 8, 30),
		},
	});

	await t.end.day.click();
	await userEvent.keyboard("31");

	await expect.element(t.end.day).toMatchTextContent("31");
	await expect.element(t.end.value).toMatchTextContent("2026-08-31");
	await expect.element(t.start.value).toMatchTextContent("2024-11-01");
});

it("should update segment positioning when the `locale` changes", async () => {
	const rangeValue = { start: new CalendarDate(2022, 1, 31), end: new CalendarDate(2022, 3, 15) };
	const t = await setup({ value: rangeValue, locale: "en-US" });
	const input = (type: "start" | "end") =>
		t.container.querySelector(`[data-testid="${type}-input"]`)!;

	expect(input("start").textContent).toBe("01/31/2022");
	expect(input("end").textContent).toBe("03/15/2022");

	await t.rerender({ value: rangeValue, locale: "sv-SE" });

	expect(input("start").textContent).toBe("2022-01-31");
	expect(input("end").textContent).toBe("2022-03-15");
});

it("should fall back to the default placeholder when spread props are reassigned during mount (#1950)", async () => {
	const errors = await collectErrors(() => render(DateRangeFieldSpreadPropsTest));
	expect(errors).toEqual([]);
	await expect.element(page.getByTestId("root")).toHaveAttribute("data-updated");
	await expect.element(page.getByTestId("start-month")).toMatchTextContent("mm");
	await expect.element(page.getByTestId("end-year")).toMatchTextContent("yyyy");
});

function at(hour: number) {
	return new CalendarDateTime(2026, 3, 11, hour, 30, 0, 0);
}

async function setupDayPeriod(value: CalendarDateTime) {
	const t = await setup({
		value: { start: value, end: new CalendarDateTime(2026, 3, 11, 23, 59) },
	});
	return {
		...t,
		hour: page.getByTestId("start-hour"),
		minute: page.getByTestId("start-minute"),
		dayPeriod: page.getByTestId("start-dayPeriod"),
		value: t.start.value,
	};
}

it("should keep PM when typing the hour and then the minutes", async () => {
	const t = await setupDayPeriod(at(21));

	await t.hour.click();
	await userEvent.keyboard("{9}");
	await expect.element(t.minute).toHaveFocus();
	await userEvent.keyboard("{3}{0}");

	await expect.element(t.hour).toMatchTextContent("09");
	await expect.element(t.dayPeriod).toMatchTextContent("PM");
	await expect.element(t.value).toMatchTextContent("2026-03-11T21:30");
});

it("should keep PM when typing the hour and then pressing ArrowUp on it", async () => {
	const t = await setupDayPeriod(at(21));

	await t.hour.click();
	await userEvent.keyboard("{1}{0}");
	await expect.element(t.minute).toHaveFocus();
	await expect.element(t.value).toMatchTextContent("2026-03-11T22:30");

	await t.hour.click();
	await userEvent.keyboard(kbd.ARROW_UP);

	await expect.element(t.hour).toMatchTextContent("11");
	await expect.element(t.dayPeriod).toMatchTextContent("PM");
	await expect.element(t.value).toMatchTextContent("2026-03-11T23:30");
});

it("should keep 12 AM when typing 12 and then the minutes", async () => {
	const t = await setupDayPeriod(at(0));

	await t.hour.click();
	await userEvent.keyboard("{1}{2}");
	await expect.element(t.minute).toHaveFocus();
	await userEvent.keyboard("{3}{0}");

	await expect.element(t.hour).toMatchTextContent("12");
	await expect.element(t.dayPeriod).toMatchTextContent("AM");
	await expect.element(t.value).toMatchTextContent("2026-03-11T00:30");
});

it("should keep PM when typing the hour after switching to PM", async () => {
	const t = await setupDayPeriod(at(9));

	await t.dayPeriod.click();
	await userEvent.keyboard(kbd.ARROW_UP);
	await expect.element(t.dayPeriod).toMatchTextContent("PM");
	await expect.element(t.value).toMatchTextContent("2026-03-11T21:30");

	await t.hour.click();
	await userEvent.keyboard("{3}");

	await expect.element(t.hour).toMatchTextContent("03");
	await expect.element(t.dayPeriod).toMatchTextContent("PM");
	await expect.element(t.value).toMatchTextContent("2026-03-11T15:30");
});

it("should keep PM when typing one hour digit and then tabbing away", async () => {
	const t = await setupDayPeriod(at(21));

	await t.hour.click();
	await userEvent.keyboard("{1}");
	await expect.element(t.hour).toHaveFocus();
	await userEvent.keyboard(kbd.TAB);
	await expect.element(t.minute).toHaveFocus();

	await expect.element(t.hour).toMatchTextContent("01");
	await expect.element(t.dayPeriod).toMatchTextContent("PM");
	await expect.element(t.value).toMatchTextContent("2026-03-11T13:30");
});

it("should keep PM when typing one hour digit and then blurring", async () => {
	const t = await setupDayPeriod(at(21));

	await t.hour.click();
	await userEvent.keyboard("{1}");
	await t.value.click();
	await expect.element(t.hour).not.toHaveFocus();

	await expect.element(t.hour).toMatchTextContent("01");
	await expect.element(t.dayPeriod).toMatchTextContent("PM");
	await expect.element(t.value).toMatchTextContent("2026-03-11T13:30");
});

it("should keep PM when pressing Backspace on the hour", async () => {
	const t = await setupDayPeriod(at(22));

	await t.hour.click();
	await userEvent.keyboard(kbd.BACKSPACE);

	await expect.element(t.hour).toMatchTextContent("01");
	await expect.element(t.dayPeriod).toMatchTextContent("PM");
	await expect.element(t.value).toMatchTextContent("2026-03-11T13:30");
});

it("should reset partially entered segments when the value is reset externally", async () => {
	const { start, end } = await setup();

	await start.month.click();
	await userEvent.keyboard("10");
	await end.month.click();
	await userEvent.keyboard("11");
	await expect.element(start.month).toHaveTextContent("10");
	await expect.element(end.month).toHaveTextContent("11");

	await page.getByTestId("reset").click();
	await expect.element(start.month).toHaveTextContent("mm");
	await expect.element(end.month).toHaveTextContent("mm");
});

for (const side of ["start", "end"] as const) {
	it(`should call \`onValueChange\` with an empty range when a ${side} segment is cleared`, async () => {
		const calls: string[] = [];
		const t = await setup({
			value: { start: new CalendarDate(2026, 3, 10), end: new CalendarDate(2026, 3, 20) },
			onValueChange: (v) => calls.push(`${v?.start} - ${v?.end}`),
		});

		await t[side].day.click();
		await userEvent.keyboard(kbd.BACKSPACE);
		const partial = side === "start" ? "2026-03-01 - 2026-03-20" : "2026-03-10 - 2026-03-02";
		await expect.poll(() => calls).toEqual([partial]);
		await userEvent.keyboard(kbd.BACKSPACE);
		await expect.poll(() => calls).toEqual([partial, "undefined - undefined"]);

		// the other segments are kept
		await expect
			.element(t.startInput)
			.toHaveTextContent(side === "start" ? "03/dd/2026" : "03/10/2026");
		await expect
			.element(t.endInput)
			.toHaveTextContent(side === "end" ? "03/dd/2026" : "03/20/2026");

		// an external reset still clears them
		await page.getByTestId("reset").click();
		await expect.element(t.startInput).toHaveTextContent("mm/dd/yyyy");
		await expect.element(t.endInput).toHaveTextContent("mm/dd/yyyy");
	});
}

it("should keep working when the parent stores `undefined` after a segment is cleared", async () => {
	const errors = await collectErrors(async () => {
		const t = await setup({
			value: { start: new CalendarDate(2026, 3, 10), end: new CalendarDate(2026, 3, 20) },
			unsetIncomplete: true,
		});

		await t.end.day.click();
		await userEvent.keyboard(kbd.BACKSPACE);
		await userEvent.keyboard(kbd.BACKSPACE);
		await expect.element(t.end.value).toHaveTextContent("");
		await expect.element(t.endInput).toHaveTextContent("03/dd/2026");

		await userEvent.keyboard("15");
		await expect.element(t.end.value).toHaveTextContent("2026-03-15");

		// a reset right after a clear is still applied
		await t.end.day.click();
		await userEvent.keyboard(kbd.BACKSPACE);
		await userEvent.keyboard(kbd.BACKSPACE);
		await expect.element(t.endInput).toHaveTextContent("03/dd/2026");
		await page.getByTestId("reset").click();
		await expect.element(t.startInput).toHaveTextContent("mm/dd/yyyy");
		await expect.element(t.endInput).toHaveTextContent("mm/dd/yyyy");
	});
	expect(errors).toEqual([]);
});
