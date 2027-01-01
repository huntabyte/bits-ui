import { describe, expect, it } from "vitest";
import { CalendarDateTime, Time } from "@internationalized/date";
import { boxWith } from "svelte-toolbelt";
import { createFormatter, createTimeFormatter } from "./formatter.js";

/**
 * The day period from the date formatter and from the time formatter, which have
 * to agree.
 */
function getDayPeriods(locale: string, hour: number) {
	const formatter = createFormatter({
		initialLocale: locale,
		monthFormat: boxWith(() => "long"),
		yearFormat: boxWith(() => "numeric"),
	});
	return [
		formatter.dayPeriod(new CalendarDateTime(2026, 3, 11, hour)),
		createTimeFormatter(locale).dayPeriod(new Time(hour)),
	];
}

describe("dayPeriod", () => {
	it.each([
		["en-US", 11, "AM"],
		["en-US", 12, "PM"],
		["en-AU", 12, "PM"],
		["ko", 12, "PM"],
	])("should go by the hour - %s at %i:00", (locale, hour, expected) => {
		expect(getDayPeriods(locale, hour)).toEqual([expected, expected]);
	});

	it("should stay AM in a locale with a 24-hour clock", () => {
		expect(getDayPeriods("de", 15)).toEqual(["AM", "AM"]);
	});
});
