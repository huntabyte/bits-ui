import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import {
	Time,
	CalendarDateTime,
	type TimeFields,
	parseAbsoluteToLocal,
	toZoned,
	ZonedDateTime,
} from "@internationalized/date";
import { getTestKbd } from "../utils.js";
import TimeFieldTest, { type TimeFieldTestProps } from "./time-field-test.svelte";
import type { TimeValue } from "bits-ui";
import { tick } from "svelte";
import { collectErrors, expectNotExists } from "../browser-utils";
import { page, userEvent } from "vitest/browser";
import TimeFieldSpreadPropsTest from "./time-field-spread-props-test.svelte";

const kbd = getTestKbd();

const TIME_PLACEHOLDER = "––";

const time = new Time(12, 30, 0, 0);
const calendarDateTime = new CalendarDateTime(1980, 1, 20, 12, 30, 0, 0);
const zonedDateTime = toZoned(calendarDateTime, "America/New_York");

async function setup<T extends TimeValue = Time>(props: TimeFieldTestProps<T> = {}) {
	// oxlint-disable-next-line no-explicit-any
	const returned = await render(TimeFieldTest, { ...(props as any) });

	const getHour = () => page.getByTestId("hour");
	const getMinute = () => page.getByTestId("minute");
	const getSecond = () => page.getByTestId("second");
	const getDayPeriod = () => page.getByTestId("dayPeriod");
	const getTimeZoneName = () => page.getByTestId("timeZoneName");

	const value = page.getByTestId("value");
	const input = page.getByTestId("input");
	const label = page.getByTestId("label");

	const getHiddenInput = () =>
		returned.container.querySelector("input[aria-hidden]") as HTMLInputElement;

	return {
		value,
		input,
		label,
		getHour,
		getMinute,
		getSecond,
		getDayPeriod,
		getTimeZoneName,
		getHiddenInput,
	};
}

it("should populate segment with value - `Time`", async () => {
	const t = await setup({
		value: time,
	});

	await expect.element(t.getHour()).toMatchTextContent(String(time.hour));
	await expect.element(t.getMinute()).toMatchTextContent(String(time.minute));
	await expect.element(t.value).toMatchTextContent(time.toString());
});

it("should populate segment with value - `CalendarDateTime`", async () => {
	const t = await setup({
		value: calendarDateTime,
	});

	await expect.element(t.getHour()).toMatchTextContent(String(calendarDateTime.hour));
	await expect.element(t.getMinute()).toMatchTextContent(String(calendarDateTime.minute));
	await expect.element(t.getDayPeriod()).toMatchTextContent("PM");
	await expect.element(t.value).toMatchTextContent(calendarDateTime.toString());
});

it("should populate segment with value - `ZonedDateTime`", async () => {
	const t = await setup({
		value: zonedDateTime,
	});

	await expect.element(t.getHour()).toMatchTextContent(String(zonedDateTime.hour));
	await expect.element(t.getMinute()).toMatchTextContent(String(zonedDateTime.minute));
	await expect.element(t.getDayPeriod()).toMatchTextContent("PM");
	await expect.element(t.getTimeZoneName()).toMatchTextContent("EST");
	await expect.element(t.value).toMatchTextContent(zonedDateTime.toString());
});

it("should use the value's time zone for the day period - `ZonedDateTime`", async () => {
	// 08:00 in Tokyo is 23:00 UTC / 18:00 New York the previous day (PM there)
	const tokyo = toZoned(new CalendarDateTime(1980, 1, 20, 8, 30), "Asia/Tokyo");
	const t = await setup({ value: tokyo });

	await expect.element(t.getHour()).toMatchTextContent("8");
	await expect.element(t.getDayPeriod()).toMatchTextContent("AM");
});

it("should not show the day period for locales that don't use them", async () => {
	if (navigator.userAgent.includes("WebKit")) {
		expect(true);
		return;
	}
	const t = await setup({
		locale: "en-UK",
		value: calendarDateTime,
	});
	await expectNotExists(t.getDayPeriod());
});

it("should show the day period for locales that do use them", async () => {
	const t = await setup({
		value: calendarDateTime,
	});
	await expect.element(t.getDayPeriod()).not.toBeNull();
});

it("should focus first segment on label click", async () => {
	const t = await setup();
	await t.label.click();
	await expect.element(t.getHour()).toHaveFocus();
});

it("should focus segments on click", async () => {
	const t = await setup({
		value: zonedDateTime,
	});

	const dayPeriod = t.getDayPeriod();
	const timeZoneName = t.getTimeZoneName();
	const segments = [t.getHour(), t.getMinute(), dayPeriod, timeZoneName];

	for (const segment of segments) {
		if (segment) {
			await segment.click();
		}
		await expect.element(segment).toHaveFocus();
	}
});

it("should increment segment on arrow up", async () => {
	const t = await setup({
		value: zonedDateTime,
		granularity: "second",
	});

	function cycle(segment: keyof TimeFields) {
		return String(zonedDateTime.cycle(segment, 1)[segment]);
	}

	await t.getHour().click();
	await userEvent.keyboard(kbd.ARROW_UP);
	await expect.element(t.getHour()).toMatchTextContent("1");
	await t.getMinute().click();
	await userEvent.keyboard(kbd.ARROW_UP);
	await expect.element(t.getMinute()).toMatchTextContent(cycle("minute"));
	await t.getSecond().click();
	await userEvent.keyboard(kbd.ARROW_UP);
	await expect.element(t.getSecond()).toMatchTextContent(cycle("second"));
});

it("should decrement segment on arrow down", async () => {
	const t = await setup({
		value: zonedDateTime,
		granularity: "second",
	});

	function cycle(segment: keyof TimeFields) {
		return String(zonedDateTime.cycle(segment, -1)[segment]);
	}

	await t.getHour().click();
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(t.getHour()).toMatchTextContent(cycle("hour"));
	await t.getMinute().click();
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(t.getMinute()).toMatchTextContent(cycle("minute"));
	await t.getSecond().click();
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(t.getSecond()).toMatchTextContent(cycle("second"));
});

it("should navigate segments using the arrow keys", async () => {
	const t = await setup({
		value: zonedDateTime,
		granularity: "second",
	});

	const segments = [
		t.getHour(),
		t.getMinute(),
		t.getSecond(),
		t.getDayPeriod(),
		t.getTimeZoneName(),
	];

	await t.getHour().click();

	for (const seg of segments) {
		await expect.element(seg).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_RIGHT);
	}
	await expect.element(t.getTimeZoneName()).toHaveFocus();

	for (const seg of segments.reverse()) {
		await expect.element(seg).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_LEFT);
	}
	await expect.element(t.getHour()).toHaveFocus();
});

it("should navigate the segments using tab", async () => {
	const t = await setup({
		value: zonedDateTime,
		granularity: "second",
	});

	const segments = [t.getHour(), t.getMinute(), t.getSecond(), t.getDayPeriod()];

	await t.getHour().click();

	for (const seg of segments) {
		await expect.element(seg).toHaveFocus();
		await userEvent.keyboard(kbd.TAB);
	}
	await expect.element(t.getTimeZoneName()).toHaveFocus();

	for (const seg of segments.reverse()) {
		await userEvent.keyboard(kbd.SHIFT_TAB);
		await expect.element(seg).toHaveFocus();
	}
});

it("should prevent interaction when `disabled`", async () => {
	const t = await setup({
		value: zonedDateTime,
		granularity: "second",
		disabled: true,
	});

	const segments = [
		t.getHour(),
		t.getMinute(),
		t.getSecond(),
		t.getDayPeriod(),
		t.getTimeZoneName(),
	];

	for (const seg of segments) {
		await seg.click({ force: true });
		await expect.element(seg).not.toHaveFocus();
	}
});

it("should prevent modification when `readonly`", async () => {
	const t = await setup({
		value: zonedDateTime,
		granularity: "second",
		readonly: true,
	});

	const segments = [t.getHour(), t.getMinute(), t.getSecond()];

	for (const segment of segments) {
		await segment.click();
		await expect.element(segment).toHaveFocus();
		await userEvent.keyboard(kbd.ARROW_UP);
		await expect
			.element(segment)
			.toMatchTextContent(
				String(
					zonedDateTime[
						(segment.element() as HTMLElement).dataset.segment as keyof TimeFields
					]
				)
			);
	}
});

it("should marks the field as invalid if the value is invalid", async () => {
	const t = await setup({
		granularity: "second",
		validate: (time) => (time.hour === 13 ? "Invalid time" : undefined),
		value: zonedDateTime,
	});

	await t.getHour().click();
	await userEvent.keyboard(`{1}`);
	await expect.element(t.getHour()).toMatchTextContent("1");
	await userEvent.keyboard(`{3}`);
	await expect.element(t.getHour()).toMatchTextContent("03");
});

it("should adjust the hour cycle with the `hourCycle` prop", async () => {
	const t = await setup({
		value: zonedDateTime,
		hourCycle: 24,
	});

	await expectNotExists(t.getDayPeriod());
	await expect.element(t.getHour()).toMatchTextContent("12");
	await t.getHour().click();
	await expect.element(t.getHour()).toHaveFocus();
	await userEvent.keyboard(kbd.ARROW_UP);
	await expect.element(t.getHour()).toMatchTextContent("13");
});

it("should override the default displayed segments with the `granularity` prop - `'hour'`", async () => {
	const t = await setup({
		value: calendarDateTime,
		granularity: "hour",
	});

	const nonDisplayedSegments = ["minute", "second"];
	const displayedSegments = [t.getHour()];
	for (const seg of nonDisplayedSegments) {
		await expectNotExists(page.getByTestId(seg));
	}

	for (const seg of displayedSegments) {
		await expect.element(seg).toBeVisible();
	}
});

it("should override the default displayed segments with the `granularity` prop - `'second'`", async () => {
	const t = await setup({
		value: calendarDateTime,
		granularity: "second",
	});

	const displayedSegments = [t.getHour(), t.getMinute(), t.getSecond(), t.getDayPeriod()];

	for (const seg of displayedSegments) {
		await expect.element(seg).toBeVisible();
	}
});

it("should change the value when the dayPeriod segment is changed", async () => {
	const t = await setup({
		value: calendarDateTime,
	});

	await expect.element(t.value).toMatchTextContent("1980-01-20T12:30");
	await expect.element(t.getDayPeriod()).toMatchTextContent("PM");

	await t.getDayPeriod().click();
	await expect.element(t.getDayPeriod()).toHaveFocus();
	await userEvent.keyboard(kbd.ARROW_UP);
	await expect.element(t.getDayPeriod()).toMatchTextContent("AM");
	await expect.element(t.value).toMatchTextContent("1980-01-20T00:30");
});

it("should preserve the PM day period when typing the hour in 12h mode", async () => {
	const t = await setup({
		value: new CalendarDateTime(2026, 3, 11, 14, 0, 0, 0),
	});

	await expect.element(t.getDayPeriod()).toMatchTextContent("PM");
	await expect.element(t.value).toMatchTextContent("2026-03-11T14:00");

	await t.getHour().click();
	await userEvent.keyboard(`{1}`);

	await expect.element(t.getDayPeriod()).toMatchTextContent("PM");
	await expect.element(t.value).toMatchTextContent("2026-03-11T13:00");
});

it("should preserve the AM day period when typing the hour in 12h mode", async () => {
	const t = await setup({
		value: new CalendarDateTime(2026, 3, 11, 2, 0, 0, 0),
	});

	await expect.element(t.getDayPeriod()).toMatchTextContent("AM");
	await expect.element(t.value).toMatchTextContent("2026-03-11T02:00");

	await t.getHour().click();
	await userEvent.keyboard(`{1}`);

	await expect.element(t.getDayPeriod()).toMatchTextContent("AM");
	await expect.element(t.value).toMatchTextContent("2026-03-11T01:00");
});

describe.each([
	{ locale: "en-AU" },
	{ locale: "hi" },
	{ locale: "ko" },
	{ locale: "zh-TW" },
	{ locale: "ar-AE" },
	{ locale: "ar-EG", hourCycle: 12 as const },
])("day period in a locale that doesn't write it as AM/PM - $locale", (props) => {
	it("should show PM for a PM value", async () => {
		const t = await setup({ ...props, value: new Time(13, 30) });

		await expect.element(t.getDayPeriod()).toHaveTextContent("PM");
		await expect.element(t.getDayPeriod()).toHaveAttribute("aria-valuetext", "PM");
		await expect.element(t.value).toHaveTextContent("13:30:00");
	});

	it("should move a PM value to AM and back with the arrow keys", async () => {
		const t = await setup({ ...props, value: new Time(13, 30) });

		await t.getDayPeriod().click();
		await userEvent.keyboard(kbd.ARROW_UP);
		await expect.element(t.getDayPeriod()).toHaveTextContent("AM");
		await expect.element(t.value).toHaveTextContent("01:30:00");
		await userEvent.keyboard(kbd.ARROW_DOWN);
		await expect.element(t.getDayPeriod()).toHaveTextContent("PM");
		await expect.element(t.value).toHaveTextContent("13:30:00");
	});

	it("should keep PM when typing the hour", async () => {
		const t = await setup({ ...props, value: new Time(13, 30) });

		await t.getHour().click();
		await userEvent.keyboard("{2}");
		await expect.element(t.getDayPeriod()).toHaveTextContent("PM");
		await expect.element(t.value).toHaveTextContent("14:30:00");
	});
});

it("should keep 24 hour semantics when typing the hour with hourCycle 24", async () => {
	const t = await setup({
		value: new CalendarDateTime(2026, 3, 11, 14, 0, 0, 0),
		hourCycle: 24,
	});

	await expectNotExists(t.getDayPeriod());
	await expect.element(t.value).toMatchTextContent("2026-03-11T14:00");

	await t.getHour().click();
	await userEvent.keyboard(`{1}`);

	await expect.element(t.getHour()).toMatchTextContent("01");
	await expect.element(t.value).toMatchTextContent("2026-03-11T01:00");
});

it("should preserve PM when typing minutes in 12h mode", async () => {
	const t = await setup({
		value: new CalendarDateTime(2026, 3, 11, 14, 0, 0, 0),
	});

	await expect.element(t.getDayPeriod()).toMatchTextContent("PM");
	await expect.element(t.value).toMatchTextContent("2026-03-11T14:00");

	await t.getMinute().click();
	await userEvent.keyboard(`{3}{0}`);

	await expect.element(t.getDayPeriod()).toMatchTextContent("PM");
	await expect.element(t.value).toMatchTextContent("2026-03-11T14:30");
});

it("should preserve PM when typing the hour and then the minutes in 12h mode", async () => {
	const t = await setup({
		value: new CalendarDateTime(2026, 3, 11, 21, 30, 0, 0),
	});

	await expect.element(t.getDayPeriod()).toMatchTextContent("PM");
	await expect.element(t.value).toMatchTextContent("2026-03-11T21:30:00");

	await t.getHour().click();
	await userEvent.keyboard(`{9}`);
	await userEvent.keyboard(`{3}{0}`);

	await expect.element(t.getHour()).toMatchTextContent("09");
	await expect.element(t.getDayPeriod()).toMatchTextContent("PM");
	await expect.element(t.value).toMatchTextContent("2026-03-11T21:30:00");
});

it("should preserve AM when typing 12 for the hour and then the minutes in 12h mode", async () => {
	const t = await setup({
		value: new CalendarDateTime(2026, 3, 11, 0, 30, 0, 0),
	});

	await expect.element(t.getDayPeriod()).toMatchTextContent("AM");
	await expect.element(t.value).toMatchTextContent("2026-03-11T00:30:00");

	await t.getHour().click();
	await userEvent.keyboard(`{1}{2}`);
	await userEvent.keyboard(`{3}{0}`);

	await expect.element(t.getHour()).toMatchTextContent("12");
	await expect.element(t.getDayPeriod()).toMatchTextContent("AM");
	await expect.element(t.value).toMatchTextContent("2026-03-11T00:30:00");
});

it("should go all the way through the segment with spamming 3", async () => {
	const t = await setup({
		value: zonedDateTime,
		granularity: "second",
	});

	await t.getHour().click();
	await userEvent.keyboard(`{3}`);
	await expect.element(t.getMinute()).toHaveFocus();
	await userEvent.keyboard(`{3}`);
	await userEvent.keyboard(`{3}`);
	await expect.element(t.getSecond()).toHaveFocus();
	await userEvent.keyboard(`{3}`);
	await userEvent.keyboard(`{3}`);
	await expect.element(t.getDayPeriod()).toHaveFocus();
});

it("should overwrite on first click and type - `hour`", async () => {
	const t = await setup({
		value: zonedDateTime,
		granularity: "second",
	});

	await t.getHour().click();
	await expect.element(t.getHour()).toHaveFocus();
	await expect.element(t.getHour()).toMatchTextContent(String(zonedDateTime.hour));
	await userEvent.keyboard(`{1}`);
	await expect.element(t.getHour()).toMatchTextContent("1");
});

it("should overwrite on first click and type - `minute`", async () => {
	const t = await setup({
		value: zonedDateTime,
		granularity: "second",
	});

	await t.getMinute().click();
	await expect.element(t.getMinute()).toHaveFocus();
	await expect.element(t.getMinute()).toMatchTextContent(String(zonedDateTime.minute));
	await userEvent.keyboard(`{1}`);
	await expect.element(t.getMinute()).toMatchTextContent("1");
});

it("should overwrite on first click and type - `second`", async () => {
	const t = await setup({
		value: zonedDateTime,
		granularity: "second",
	});

	await t.getSecond().click();
	await expect.element(t.getSecond()).toHaveFocus();
	await expect.element(t.getSecond()).toMatchTextContent(String(zonedDateTime.second));
	await userEvent.keyboard(`{1}`);
	await expect.element(t.getSecond()).toMatchTextContent("1");
});

it("should move to the previous segment when backspace is pressed while empty - `minute`", async () => {
	const t = await setup({
		value: zonedDateTime,
		granularity: "second",
	});

	await t.getMinute().click();
	await expect.element(t.getMinute()).toHaveFocus();
	await expect.element(t.getMinute()).toMatchTextContent(String(zonedDateTime.minute));
	await userEvent.keyboard(kbd.BACKSPACE);
	await expect.element(t.getMinute()).toMatchTextContent("3");
	await userEvent.keyboard(kbd.BACKSPACE);
	await expect.element(t.getMinute()).toMatchTextContent(TIME_PLACEHOLDER);
	await expect.element(t.getMinute()).toHaveFocus();
	await userEvent.keyboard(kbd.BACKSPACE);
	await expect.element(t.getHour()).toHaveFocus();
});

it("should to the previous segment when backspace is pressed while empty - `second`", async () => {
	const t = await setup({
		value: zonedDateTime,
		granularity: "second",
	});

	await t.getSecond().click();
	await expect.element(t.getSecond()).toHaveFocus();
	await userEvent.keyboard(kbd.BACKSPACE);
	await expect.element(t.getSecond()).toMatchTextContent(TIME_PLACEHOLDER);
	await expect.element(t.getSecond()).toHaveFocus();
	await userEvent.keyboard(kbd.BACKSPACE);
	await expect.element(t.getMinute()).toHaveFocus();
});

it("displays correct timezone with ZonedDateTime value - absolute -> local", async () => {
	const t = await setup({
		value: parseAbsoluteToLocal("2023-10-12T12:30:00Z"),
	});

	await expect
		.element(t.getTimeZoneName())
		.toMatchTextContent(thisTimeZone("2023-10-12T12:30:00Z"));
});

it("should not allow changing the dayPeriod without a value", async () => {
	const t = await setup({
		granularity: "second",
	});

	await expect.element(t.getHour()).toMatchTextContent(TIME_PLACEHOLDER);
	await t.getDayPeriod().click();
	await userEvent.keyboard(kbd.ARROW_UP);
	await expect.element(t.getHour()).toMatchTextContent(TIME_PLACEHOLDER);
});

it("should allow going from 12PM -> 12AM without changing the display hour to 0", async () => {
	const t = await setup({
		value: new CalendarDateTime(2023, 10, 12, 12, 30, 0, 0),
	});

	await expect.element(t.getHour()).toMatchTextContent("12");

	await t.getDayPeriod().click();
	await userEvent.keyboard(kbd.ARROW_UP);

	await expect.element(t.getHour()).toMatchTextContent("12");
	await expect.element(t.getDayPeriod()).toMatchTextContent("AM");
});

it("should never allow the hour to be 0 when in a 12 hour cycle", async () => {
	const t = await setup({
		value: new CalendarDateTime(2023, 10, 12, 12, 30, 0, 0),
	});

	await expect.element(t.getHour()).toMatchTextContent("12");

	await t.getDayPeriod().click();
	await userEvent.keyboard(kbd.ARROW_UP);

	await expect.element(t.getHour()).toMatchTextContent("12");
	await expect.element(t.getDayPeriod()).toMatchTextContent("AM");

	await t.getHour().click();
	await userEvent.keyboard(kbd.ARROW_UP);
	await expect.element(t.getHour()).toMatchTextContent("01");
	await expect.element(t.getHour()).not.toMatchTextContent("12");
	await expect.element(t.getDayPeriod()).toMatchTextContent("AM");
	await t.getDayPeriod().click();
	await userEvent.keyboard(kbd.ARROW_UP);
	await expect.element(t.getHour()).toMatchTextContent("01");
	await expect.element(t.getDayPeriod()).toMatchTextContent("PM");
	await t.getHour().click();
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(t.getHour()).toMatchTextContent("12");
	await expect.element(t.getDayPeriod()).toMatchTextContent("PM");
});

it("should add missing leading zeroes to the hour and minute segments on focusout", async () => {
	const t = await setup({
		value: new Time(12, 30, 0, 0),
	});

	await t.getHour().click();
	await userEvent.keyboard(`{1}`);
	await userEvent.keyboard(kbd.ARROW_RIGHT);
	await expect.element(t.getMinute()).toHaveFocus();
	await expect.element(t.getHour()).toMatchTextContent("01");

	await userEvent.keyboard(`{1}`);
	await userEvent.keyboard(kbd.ARROW_LEFT);
	await expect.element(t.getHour()).toHaveFocus();
	await expect.element(t.getHour()).toMatchTextContent("01");
});

it("should not intercept number keys when the ctrl or meta key is pressed, allowing default browser behavior", async () => {
	const t = await setup({
		value: new Time(12, 30, 0, 0),
	});

	await t.getHour().click();
	await userEvent.keyboard(`{1}`);
	await userEvent.keyboard(`{2}`);
	await expect.element(t.getHour()).toMatchTextContent("12");

	await userEvent.keyboard(`{Shift>}1{/Shift}`);
	await expect.element(t.getHour()).toMatchTextContent("12");

	await userEvent.keyboard(`{Ctrl>}2{/Ctrl}`);
	await expect.element(t.getHour()).toMatchTextContent("12");

	await userEvent.keyboard(`{Meta>}2{/Meta}`);
	await expect.element(t.getHour()).toMatchTextContent("12");
});

it("should not allow typing 24 hour cycle hours when the hourcycle is 12", async () => {
	const t = await setup({
		value: new CalendarDateTime(2023, 10, 12, 12, 30, 0, 0),
	});

	await expect.element(t.getHour()).toMatchTextContent("12");
	await t.getHour().click();
	await userEvent.keyboard(`{1}{4}`);
	await expect.element(t.getMinute()).toHaveFocus();
	await expect.element(t.getHour()).toMatchTextContent("04");
});

it("should not go to zero on arrow navigation with a 12 hour cycle", async () => {
	const t = await setup({
		value: new CalendarDateTime(2023, 10, 12, 12, 30, 0, 0),
	});

	await expect.element(t.getHour()).toMatchTextContent("12");
	await t.getHour().click();
	await userEvent.keyboard(`{1}{4}`);
	await expect.element(t.getMinute()).toHaveFocus();
	await expect.element(t.getHour()).toMatchTextContent("04");
	await t.getHour().click();
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(t.getHour()).toMatchTextContent("02");
});

it("should allow double zeroes to be set in the minute segment", async () => {
	const t = await setup({
		value: new CalendarDateTime(2023, 10, 12, 12, 30, 0, 0),
	});

	await expect.element(t.getHour()).toMatchTextContent("12");
	await t.getMinute().click();
	await userEvent.keyboard(`{0}{0}`);
	await expect.element(t.getMinute()).toMatchTextContent("00");
});

it("should advance to the next segment when typing two zeroes into the minute segment", async () => {
	const t = await setup({
		value: new CalendarDateTime(2023, 10, 12, 12, 30, 0, 0),
	});

	await expect.element(t.getHour()).toMatchTextContent("12");
	await t.getMinute().click();
	await userEvent.keyboard(`{0}{0}`);
	await expect.element(t.getDayPeriod()).toHaveFocus();
});

it("should allow double zeroes to be set in the second segment", async () => {
	const t = await setup({
		value: new CalendarDateTime(2023, 10, 12, 12, 30, 30, 0),
		granularity: "second",
	});

	await expect.element(t.getSecond()).toMatchTextContent("30");
	await t.getSecond().click();
	await userEvent.keyboard(`{0}{0}`);
	await expect.element(t.getSecond()).toMatchTextContent("00");
});

it("should advance to the next segment when typing two zeroes into the second segment", async () => {
	const t = await setup({
		value: new CalendarDateTime(2023, 10, 12, 12, 30, 30, 0),
		granularity: "second",
	});

	await expect.element(t.getSecond()).toMatchTextContent("30");
	await t.getSecond().click();
	await userEvent.keyboard(`{0}{0}`);
	await expect.element(t.getDayPeriod()).toHaveFocus();
});

it("should not allow typing characters that are not `a` or `p` into the dayPeriod segment", async () => {
	const t = await setup({
		value: new CalendarDateTime(2023, 10, 12, 12, 30, 30, 0),
		granularity: "second",
	});

	await expect.element(t.getDayPeriod()).toMatchTextContent("PM");
	await t.getDayPeriod().click();
	await userEvent.keyboard("{i}{d}{k}");
	await expect.element(t.getDayPeriod().element() as HTMLElement).toMatchTextContent("PM");
});

it("should not allow typing non-numeric characters into the time segments", async () => {
	const t = await setup({
		value: new CalendarDateTime(2023, 10, 12, 12, 30, 30, 0),
		granularity: "second",
	});

	const segments = [t.getHour(), t.getMinute(), t.getSecond()];

	for (const seg of segments) {
		await seg.click();
		await userEvent.keyboard("{i}{d}{k}");
		await expect.element(seg).not.toMatchTextContent("idk");
	}
});

it("should allow changing the day period with capital or lowercase `a` and `p`", async () => {
	const t = await setup({
		value: new CalendarDateTime(2023, 10, 12, 12, 30, 30, 0),
		granularity: "second",
	});

	await expect.element(t.getDayPeriod()).toMatchTextContent("PM");
	await t.getDayPeriod().click();
	await userEvent.keyboard("{Shift>}a{/Shift}");
	await expect.element(t.getDayPeriod()).toMatchTextContent("AM");
	await userEvent.keyboard("{Shift>}p{/Shift}");
	await expect.element(t.getDayPeriod()).toMatchTextContent("PM");
	await userEvent.keyboard("a");
	await expect.element(t.getDayPeriod()).toMatchTextContent("AM");
	await userEvent.keyboard("p");
	await expect.element(t.getDayPeriod()).toMatchTextContent("PM");
});

it("should render a hidden input if the `name` prop is passed", async () => {
	const t = await setup({
		name: "time-field",
	});
	await expect.element(t.getHiddenInput()).not.toBeNull();
	await expect.element(t.getHiddenInput()).toHaveAttribute("name", "time-field");
	await expect.element(t.getHiddenInput()).toHaveAttribute("aria-hidden", "true");
});

it("should disable the hidden input when the `disabled` prop is set to true", async () => {
	const t = await setup({
		name: "time-field",
		disabled: true,
	});
	await expect.element(t.getHiddenInput()).toBeDisabled();
});

it("should not render a hidden input if the name prop isn't passed", async () => {
	const t = await setup();
	await expect.element(t.getHiddenInput()).toBeNull();
});

it("should keep the value of the hidden input in sync with the fields value", async () => {
	const value = new CalendarDateTime(2023, 10, 12, 12, 30, 30, 0);
	const t = await setup({
		name: "hello",
		value,
	});

	await tick();

	await expect.element(t.getHiddenInput()).not.toBeNull();

	await expect.element(t.getHiddenInput()).toHaveValue(extractTime(value));

	await t.getHour().click();
	await userEvent.keyboard(kbd.ARROW_UP);
	await expect.element(t.getHiddenInput()).toHaveValue(extractTime(value.add({ hours: 1 })));
});

it("should handle 24 hour time appropriately", async () => {
	const value = new CalendarDateTime(2023, 10, 12, 12, 30, 30, 0);
	const t = await setup({
		name: "hello",
		value,
		hourCycle: 24,
	});

	await t.getHour().click();
	await userEvent.keyboard("22");
	await expect.element(t.getHour()).toMatchTextContent("22");
});

it("should allow 00 to be entered when hourCycle is 24", async () => {
	const value = new CalendarDateTime(2023, 10, 12, 12, 30, 30, 0);
	const t = await setup({
		name: "hello",
		value,
		hourCycle: 24,
	});

	await t.getHour().click();
	await userEvent.keyboard("00");
	await expect.element(t.getHour()).toMatchTextContent("00");
});

it("navigating to 00 with ArrowUp/Down when hourCycle is 24 should show 00 and not 0", async () => {
	const value = new CalendarDateTime(2023, 10, 12, 1, 30, 30, 0);
	const t = await setup({
		name: "hello",
		value,
		hourCycle: 24,
	});

	await t.getHour().click();
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(t.getHour()).toMatchTextContent("00");
	expect(t.getHour().element().textContent).not.toBe("0");
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(t.getHour()).toMatchTextContent("23");
	await userEvent.keyboard(kbd.ARROW_UP);
	await expect.element(t.getHour()).toMatchTextContent("00");
});

it("should display correct hour when prepopulated with value and hourCycle is 24", async () => {
	const value = new CalendarDateTime(2023, 10, 12, 0, 30, 30, 0);
	const t = await setup({
		name: "hello",
		value,
		hourCycle: 24,
	});

	await expect.element(t.getHour()).toMatchTextContent("00");
});

it("should reset the segment values when the value is reset", async () => {
	const t = await setup({
		value: new CalendarDateTime(2023, 10, 12, 12, 30, 30, 0),
		granularity: "second",
	});

	await page.getByTestId("reset").click();

	await expect.element(t.getHour()).toMatchTextContent(TIME_PLACEHOLDER);
	await expect.element(t.getMinute()).toMatchTextContent(TIME_PLACEHOLDER);
});

it("should clear the value but keep the other segments when a segment is cleared with backspace", async () => {
	const t = await setup({ value: time, hourCycle: 24 });
	await expect.element(t.value).toMatchTextContent("12:30:00");

	await t.getMinute().click();
	await userEvent.keyboard(kbd.BACKSPACE);
	await userEvent.keyboard(kbd.BACKSPACE);

	await expect.element(t.getMinute()).toMatchTextContent(TIME_PLACEHOLDER);
	await expect.element(t.value).toMatchTextContent("");
	await expect.element(t.getHour()).toMatchTextContent("12");
});

it("should hide timezone when hideTimeZone is true", async () => {
	await setup({
		value: zonedDateTime,
		hideTimeZone: true,
	});

	await expectNotExists(page.getByTestId("timeZoneName"));
});

it("should show timezone when hideTimeZone is false", async () => {
	const t = await setup({
		value: zonedDateTime,
		hideTimeZone: false,
	});

	await expect.element(t.getTimeZoneName()).not.toBeNull();
});

it("should type the onValueChange callback with the type of the provided value (CalendarDateTime)", async () => {
	// calendar date time
	let changedValue: CalendarDateTime | undefined;
	const t = await setup({
		value: calendarDateTime,
		// v should be CalendarDateTime | undefined,
		onValueChange: (v) => {
			changedValue = v;
		},
	});

	// change the value and then we will test/assert that the type is correct
	await t.getHour().click();
	await userEvent.keyboard(kbd.ARROW_UP);

	expect(changedValue).toBeDefined();
	if (changedValue) {
		// @ts-expect-error - this is expected to error since it's a `CalendarDateTime` type
		expect(changedValue.timeZone).toBeUndefined();
		expect(changedValue.day).toBeDefined();
		expect(changedValue).toBeInstanceOf(CalendarDateTime);
	}
});

it("should type the onValueChange callback with the type of the provided value (Time)", async () => {
	// time
	let changedValue: Time | undefined;
	const t = await setup({
		value: new Time(12, 30, 0),
		// v should be Time | undefined
		onValueChange: (v) => {
			changedValue = v;
		},
	});

	await t.getHour().click();
	await userEvent.keyboard(kbd.ARROW_UP);

	expect(changedValue).toBeDefined();
	if (changedValue) {
		expect(changedValue.hour).toBeDefined();
		// @ts-expect-error - this is expected to error since it's a `Time` type
		expect(changedValue.day).toBeUndefined();
		expect(changedValue).toBeInstanceOf(Time);
	}
});

it("should type the onValueChange callback with the type of the provided value (ZonedDateTime)", async () => {
	// Test another type error case
	let changedValue: ZonedDateTime | undefined;
	const t = await setup({
		value: toZoned(calendarDateTime, "America/New_York"),
		// v should be ZonedDateTime | undefined
		onValueChange: (v) => {
			changedValue = v;
		},
	});

	await t.getHour().click();
	await userEvent.keyboard(kbd.ARROW_UP);

	expect(changedValue).toBeDefined();
	if (changedValue) {
		expect(changedValue.hour).toBeDefined();
		expect(changedValue.timeZone).toBeDefined();
		expect(changedValue).toBeInstanceOf(ZonedDateTime);
	}
});

it("should respect the minValue prop", async () => {
	const mockOnInvalid = vi.fn();

	const t = await setup({
		minValue: new Time(12, 30, 0),
		value: new Time(12, 30, 0),
		onInvalid: mockOnInvalid,
	});

	await t.getHour().click();
	await userEvent.keyboard(kbd.ARROW_DOWN);
	await expect.element(t.getHour()).toMatchTextContent("11");
	expect(mockOnInvalid).toHaveBeenCalledWith("min", undefined);

	await expect.element(t.getHour()).toHaveAttribute("aria-invalid", "true");
	await expect.element(t.input).toHaveAttribute("data-invalid");
	await expect.element(t.label).toHaveAttribute("data-invalid");
});

it("should respect the maxValue prop", async () => {
	const mockOnInvalid = vi.fn();

	const t = await setup({
		maxValue: new Time(12, 30, 0),
		value: new Time(12, 30, 0),
		onInvalid: mockOnInvalid,
	});

	await t.getHour().click();
	await userEvent.keyboard(kbd.ARROW_UP);
	await expect.element(t.getHour()).toMatchTextContent("01");
	expect(mockOnInvalid).toHaveBeenCalledWith("max", undefined);

	await expect.element(t.getHour()).toHaveAttribute("aria-invalid", "true");
	await expect.element(t.input).toHaveAttribute("data-invalid");
	await expect.element(t.label).toHaveAttribute("data-invalid");
});

it("should respect readonlySegments prop", async () => {
	const t = await setup({
		value: new Time(12, 30, 0),
		readonlySegments: ["hour", "minute"],
		granularity: "second",
	});

	await t.getHour().click();
	await userEvent.keyboard(kbd.ARROW_UP);
	await expect.element(t.getHour()).toMatchTextContent("12");

	await t.getMinute().click();
	await userEvent.keyboard(kbd.ARROW_UP);
	await expect.element(t.getMinute()).toMatchTextContent("30");

	await t.getSecond().click();
	await userEvent.keyboard(kbd.ARROW_UP);
	await expect.element(t.getSecond()).toMatchTextContent("01");
});

it("should default to a 24 hour clock for locales that use it", async () => {
	// skip if webkit

	if (navigator.userAgent.includes("WebKit")) {
		expect(true);
		return;
	}

	const t = await setup({
		locale: "en-UK",
		value: new Time(13, 30, 0),
	});

	await vi.waitFor(() => expect.element(t.getHour()).toMatchTextContent("13"));
});

it("should allow changing the day period even if no value is populated yet", async () => {
	const t = await setup();

	await expect.element(t.getDayPeriod()).toMatchTextContent("AM");
	await t.getDayPeriod().click();

	await userEvent.keyboard(kbd.p);
	await expect.element(t.getDayPeriod()).toMatchTextContent("PM");
});

it("should not adjust the hour when the day period is changed", async () => {
	const t = await setup();

	await t.getDayPeriod().click();
	await userEvent.keyboard(kbd.ARROW_UP);
	await userEvent.keyboard(kbd.ARROW_UP);
	await expect.element(t.getDayPeriod()).toMatchTextContent("AM");
	await expect.element(t.getHour()).toMatchTextContent(TIME_PLACEHOLDER);
});

it("should keep a day period chosen before the minutes are typed", async () => {
	const t = await setup();

	await t.getHour().click();
	await userEvent.keyboard("{0}{2}");
	await t.getDayPeriod().click();
	await userEvent.keyboard(kbd.p);
	await t.getMinute().click();
	await userEvent.keyboard("{4}{5}");

	await expect.element(t.getHour()).toHaveTextContent("02");
	await expect.element(t.getDayPeriod()).toHaveTextContent("PM");
	await expect.element(t.value).toHaveTextContent("14:45:00");

	// a later edit must not fall back to the hour as it was before the day period changed
	await t.getMinute().click();
	await userEvent.keyboard("{1}{5}");
	await expect.element(t.value).toHaveTextContent("14:15:00");
});

it("should keep a day period toggled while the minutes of an existing value are empty", async () => {
	const t = await setup({ value: new Time(14, 45) });

	await t.getMinute().click();
	await userEvent.keyboard(kbd.BACKSPACE);
	await userEvent.keyboard(kbd.BACKSPACE);
	await expect.element(t.getMinute()).toHaveTextContent(TIME_PLACEHOLDER);
	await t.getDayPeriod().click();
	await userEvent.keyboard(kbd.ARROW_UP);
	await t.getMinute().click();
	await userEvent.keyboard("{3}{0}");

	await expect.element(t.getDayPeriod()).toHaveTextContent("AM");
	await expect.element(t.value).toHaveTextContent("02:30:00");
});

it("should switch 12 between noon and midnight while the minutes are empty", async () => {
	const t = await setup();

	await t.getHour().click();
	await userEvent.keyboard("{1}{2}");
	await t.getDayPeriod().click();
	await userEvent.keyboard(kbd.p);
	await userEvent.keyboard(kbd.a);
	await expect.element(t.getHour()).toHaveTextContent("12");
	await userEvent.keyboard(kbd.p);
	await t.getMinute().click();
	await userEvent.keyboard("{4}{5}");

	await expect.element(t.getHour()).toHaveTextContent("12");
	await expect.element(t.value).toHaveTextContent("12:45:00");
});

function thisTimeZone(date: string): string {
	const timezone =
		Intl.DateTimeFormat(undefined, { timeZoneName: "short" })
			.formatToParts(new Date(date))
			.find((p) => p.type === "timeZoneName")?.value ?? "";
	return timezone;
}

function extractTime(time: TimeValue): string {
	if (time instanceof Time) {
		return time.toString();
	}
	return new Time(time.hour, time.minute, time.second).toString();
}

it("should fall back to the default placeholder when spread props are reassigned during mount (#1950)", async () => {
	const errors = await collectErrors(() => render(TimeFieldSpreadPropsTest));
	expect(errors).toEqual([]);
	await expect.element(page.getByTestId("hour")).toMatchTextContent("––");
	await expect.element(page.getByTestId("minute")).toMatchTextContent("––");
});

describe("android keyboard input", () => {
	// Android keyboards send `keydown` with an "Unidentified" key and deliver the
	// character in `beforeinput`. Deletions and composition still edit the DOM even
	// when `beforeinput` is cancelled, followed by an `input` event.
	function androidInput(inputType: string, data: string | null, appliedText?: string) {
		const el = document.activeElement as HTMLElement;
		el.dispatchEvent(new KeyboardEvent("keydown", { key: "Unidentified", bubbles: true }));
		const beforeInput = new InputEvent("beforeinput", {
			inputType,
			data,
			bubbles: true,
			cancelable: inputType !== "insertCompositionText",
		});
		el.dispatchEvent(beforeInput);
		if (appliedText !== undefined) {
			const text = Array.from(el.childNodes).find((n) => n.nodeType === Node.TEXT_NODE);
			text!.nodeValue = appliedText;
			el.dispatchEvent(new InputEvent("input", { inputType, data, bubbles: true }));
		}
		return beforeInput;
	}

	it("should enter a time typed with `beforeinput` events", async () => {
		const t = await setup({ value: new CalendarDateTime(2024, 8, 2, 9, 30) });

		await t.getHour().click();
		for (const digit of "1145") {
			expect(androidInput("insertText", digit).defaultPrevented).toBe(true);
		}

		await expect.element(t.getHour()).toMatchTextContent("11");
		await expect.element(t.getMinute()).toMatchTextContent("45");
		await expect.element(t.value).toMatchTextContent("2024-08-02T11:45");
	});

	it("should keep the segment text in sync when a deletion edits the DOM", async () => {
		const t = await setup({ value: new CalendarDateTime(2024, 8, 2, 9, 30) });

		await t.getMinute().click();
		androidInput("deleteContentBackward", null, "");
		await expect.element(t.getMinute()).toHaveTextContent("03");

		androidInput("deleteContentBackward", null, "");
		await expect.element(t.getMinute()).toHaveTextContent(TIME_PLACEHOLDER);

		androidInput("deleteContentBackward", null, "–");
		await expect.element(t.getHour()).toHaveFocus();
		await expect.element(t.getMinute()).toHaveTextContent(TIME_PLACEHOLDER);
	});

	it("should set the day period from a composed letter", async () => {
		const t = await setup({ value: new CalendarDateTime(2024, 8, 2, 9, 30) });

		await t.getDayPeriod().click();
		androidInput("insertCompositionText", "P", "PAM");

		await expect.element(t.getDayPeriod()).toHaveTextContent("PM");
		await expect.element(t.value).toMatchTextContent("2024-08-02T21:30");
	});
});
