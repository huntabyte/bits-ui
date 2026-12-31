import type { DateValue } from "@internationalized/date";
import { styleToString } from "svelte-toolbelt";
import type { Formatter } from "../formatter.js";
import { getPlaceholder } from "../placeholders.js";
import { getDaysInMonth, hasTime, isZonedDateTime } from "../utils.js";
import type {
	DateAndTimeSegmentObj,
	DateSegmentPart,
	EditableSegmentPart,
	SegmentContentObj,
	SegmentPart,
	SegmentStateMap,
	SegmentValueObj,
	TimeSegmentPart,
} from "./types.js";
import {
	ALL_SEGMENT_PARTS,
	DATE_SEGMENT_PARTS,
	EDITABLE_SEGMENT_PARTS,
	EDITABLE_TIME_SEGMENT_PARTS,
} from "./parts.js";
import { getSegments } from "./segments.js";
import { isBrowser, isNull, isNumberString } from "#lib/internal/is.js";
import { useId } from "#lib/internal/use-id.js";
import { kbd } from "#lib/internal/kbd.js";
import type { Granularity, HourCycle } from "#lib/shared/date/types.js";

export function initializeSegmentValues(granularity: Granularity) {
	const calendarDateTimeGranularities = ["hour", "minute", "second"];
	const initialParts = EDITABLE_SEGMENT_PARTS.map((part) => {
		if (part === "dayPeriod") {
			return [part, "AM"];
		}
		return [part, null];
	}).filter(([key]) => {
		if (key === "literal" || key === null) return false;
		if (granularity === "day") {
			return !calendarDateTimeGranularities.includes(key!);
		} else {
			return true;
		}
	});
	return Object.fromEntries(initialParts) as SegmentValueObj;
}

type SharedContentProps = {
	granularity: Granularity;
	dateRef: DateValue;
	formatter: Formatter;
	hideTimeZone: boolean;
	hourCycle: HourCycle | undefined;
};

type CreateContentObjProps = SharedContentProps & {
	segmentValues: SegmentValueObj;
	locale: string;
};

type CreateContentArrProps = SharedContentProps & {
	contentObj: SegmentContentObj;
	segmentValues: SegmentValueObj;
};

function createContentObj(props: CreateContentObjProps) {
	const { segmentValues, formatter, locale, dateRef } = props;

	const content = Object.keys(segmentValues).reduce((obj, part) => {
		if (!isSegmentPart(part)) return obj;
		if ("hour" in segmentValues && part === "dayPeriod") {
			const value = segmentValues[part];
			if (!isNull(value)) {
				obj[part] = value;
			} else {
				obj[part] = getPlaceholder(part, "AM", locale);
			}
		} else {
			obj[part] = getPartContent(part);
		}

		return obj;
	}, {} as SegmentContentObj);

	function getPartContent(part: DateSegmentPart | TimeSegmentPart) {
		// While the month segment is still empty, the day is rendered exactly as typed.
		// `dateRef` falls back to the placeholder, so formatting through it would clamp
		// `31` to the placeholder month's last day even though `segmentValues.day` still
		// holds `31` — the user would see the value being swallowed.
		if (part === "day" && isNull(segmentValues.month) && !isNull(segmentValues.day)) {
			const intValue = Number.parseInt(segmentValues.day);
			if (intValue >= 1 && intValue <= MAX_DAYS_IN_MONTH) {
				return segmentValues.day.startsWith("0") && `${intValue}`.length === 1
					? `0${intValue}`
					: `${intValue}`;
			}
		}

		if ("hour" in segmentValues) {
			const value = segmentValues[part];
			const leadingZero = typeof value === "string" && value?.startsWith("0");
			const intValue = value !== null ? Number.parseInt(value) : null;

			if (value === "0" && part !== "year") {
				return "0";
			} else if (!isNull(value) && !isNull(intValue)) {
				const formatted = formatter.part(
					getDateRefForPart(part, dateRef, segmentValues).set({ [part]: value }),
					part,
					{
						hourCycle: props.hourCycle === 24 ? "h23" : undefined,
					}
				);

				/**
				 * If we're operating in a 12 hour clock and the part is an hour, we handle
				 * the conversion to 12 hour format with 2 digit hours and leading zeros here.
				 */
				const is12HourMode =
					props.hourCycle === 12 ||
					(props.hourCycle === undefined && getDefaultHourCycle(locale) === 12);
				if (part === "hour" && is12HourMode) {
					/**
					 * If the value is over 12, we convert to 12 hour format and add leading
					 * zeroes if the value is less than 10.
					 */
					if (intValue > 12) {
						const hour = intValue - 12;
						if (hour === 0) {
							return "12";
						} else if (hour < 10) {
							return `0${hour}`;
						} else {
							return `${hour}`;
						}
					}

					/**
					 * If the value is 0, we convert to 12, since 0 is not a valid 12 hour time.
					 */
					if (intValue === 0) {
						return "12";
					}

					/**
					 * If the value is less than 10, we add a leading zero to the value.
					 */
					if (intValue < 10) {
						return `0${intValue}`;
					}

					/**
					 * Otherwise, we don't need to do anything to the value.
					 */
					return `${intValue}`;
				}

				if (part === "year") {
					return `${value}`;
				}

				if (leadingZero && formatted.length === 1) {
					return `0${formatted}`;
				}
				return formatted;
			} else {
				return getPlaceholder(part, "", locale);
			}
		} else {
			if (isDateSegmentPart(part)) {
				const value = segmentValues[part];
				const leadingZero = typeof value === "string" && value?.startsWith("0");
				if (value === "0") {
					return "0";
				} else if (!isNull(value)) {
					const formatted = formatter.part(
						getDateRefForPart(part, dateRef, segmentValues).set({ [part]: value }),
						part
					);
					if (part === "year") {
						return `${value}`;
					}
					if (leadingZero && formatted.length === 1) {
						return `0${formatted}`;
					}
					return formatted;
				} else {
					return getPlaceholder(part, "", locale);
				}
			}
			return "";
		}
	}

	return content;
}

function createContentArr(props: CreateContentArrProps) {
	const { granularity, dateRef, formatter, contentObj, segmentValues, hideTimeZone, hourCycle } =
		props;
	const opts = getOptsByGranularity(granularity, hourCycle);
	const parts = formatter.toParts(dateRef, opts);

	// `dateRef` is the placeholder until every segment is filled, so the day period has
	// to be formatted from the segments instead. The typed hour comes first because the
	// `dayPeriod` segment is synced as "AM" in locales that don't write it as "AM"/"PM".
	let dayPeriodParts = parts;
	if ("hour" in segmentValues && segmentValues.dayPeriod && "hour" in dateRef) {
		const hour =
			segmentValues.hour ?? setDayPeriodOfHour(`${dateRef.hour}`, segmentValues.dayPeriod);
		dayPeriodParts = formatter.toParts(dateRef.set({ hour: Number.parseInt(hour) }), opts);
	}
	const dayPeriod = dayPeriodParts.find((part) => part.type === "dayPeriod")?.value;

	const segmentContentArr = parts
		.map((part) => {
			if (part.type === "dayPeriod") {
				return { part: part.type, value: dayPeriod };
			}

			const defaultParts = ["literal", "timeZoneName", null];

			if (defaultParts.includes(part.type) || !isSegmentPart(part.type)) {
				return {
					part: part.type,
					value: part.value,
				};
			}
			return {
				part: part.type,
				value: contentObj[part.type],
			};
		})
		.filter((segment): segment is { part: SegmentPart; value: string } => {
			if (isNull(segment.part) || isNull(segment.value)) return false;
			if (segment.part === "timeZoneName" && (!isZonedDateTime(dateRef) || hideTimeZone)) {
				return false;
			}
			return true;
		});
	return segmentContentArr;
}

type CreateContentProps = CreateContentObjProps;

export function createContent(props: CreateContentProps) {
	const contentObj = createContentObj(props);
	const contentArr = createContentArr({
		contentObj,
		...props,
	});
	return {
		obj: contentObj,
		arr: contentArr,
	};
}

function getOptsByGranularity(granularity: Granularity, hourCycle: HourCycle | undefined) {
	const opts: Intl.DateTimeFormatOptions = {
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit",
		timeZoneName: "short",
		hourCycle: hourCycle === 24 ? "h23" : undefined,
		hour12: hourCycle === 24 ? false : undefined,
	};

	if (granularity === "day") {
		delete opts.second;
		delete opts.hour;
		delete opts.minute;
		delete opts.timeZoneName;
	}
	if (granularity === "hour") {
		delete opts.minute;
	}
	if (granularity === "minute") {
		delete opts.second;
	}

	return opts;
}

export function initSegmentStates() {
	return EDITABLE_SEGMENT_PARTS.reduce((acc, key) => {
		acc[key] = {
			lastKeyZero: false,
			hasLeftFocus: true,
			updating: null,
		};
		return acc;
	}, {} as SegmentStateMap);
}

export function initSegmentIds() {
	return Object.fromEntries(
		ALL_SEGMENT_PARTS.map((part) => {
			return [part, useId()];
		}).filter(([key]) => key !== "literal")
	);
}

export function isDateSegmentPart(part: unknown): part is DateSegmentPart {
	return DATE_SEGMENT_PARTS.includes(part as DateSegmentPart);
}

export function isSegmentPart(part: string): part is EditableSegmentPart {
	return EDITABLE_SEGMENT_PARTS.includes(part as EditableSegmentPart);
}

export function isAnySegmentPart(part: unknown): part is SegmentPart {
	return ALL_SEGMENT_PARTS.includes(part as EditableSegmentPart);
}

/**
 * Get the segments being used/ are rendered in the DOM.
 * We're using this to determine when to set the value of
 * the date picker, which is when all the segments have
 * been filled.
 */
function getUsedSegments(fieldNode: HTMLElement | null) {
	if (!isBrowser || !fieldNode) return [];
	const usedSegments = getSegments(fieldNode)
		.map((el) => el.dataset.segment)
		.filter((part): part is EditableSegmentPart => {
			return EDITABLE_SEGMENT_PARTS.includes(part as EditableSegmentPart);
		});
	return usedSegments;
}

type GetValueFromSegments = {
	segmentObj: SegmentValueObj;
	fieldNode: HTMLElement | null;
	dateRef: DateValue;
};

/**
 * The order the segments are applied in when building a date from them.
 *
 * Setting a part on a `DateValue` constrains the result immediately, so the day
 * has to be applied after the year and month it belongs to. Applying it in the
 * order the segments are displayed clamps the day to the number of days in the
 * `dateRef`'s month in day-first locales (e.g. `31/08` entered in `en-GB` with a
 * `dateRef` in November would resolve to the 30th).
 */
const SEGMENT_APPLY_ORDER = ["year", "month", "day", "hour", "minute", "second", "dayPeriod"];

function getSegmentApplyOrder(part: EditableSegmentPart) {
	const index = SEGMENT_APPLY_ORDER.indexOf(part);
	return index === -1 ? SEGMENT_APPLY_ORDER.length : index;
}

export function getValueFromSegments(props: GetValueFromSegments) {
	const { segmentObj, fieldNode, dateRef } = props;
	const usedSegments = getUsedSegments(fieldNode).sort(
		(a, b) => getSegmentApplyOrder(a) - getSegmentApplyOrder(b)
	);
	let date = dateRef;

	for (const part of usedSegments) {
		if ("hour" in segmentObj) {
			const value = segmentObj[part];
			if (isNull(value)) continue;
			date = date.set({ [part]: segmentObj[part] });
		} else if (isDateSegmentPart(part)) {
			const value = segmentObj[part];
			if (isNull(value)) continue;
			date = date.set({ [part]: segmentObj[part] });
		}
	}

	return date;
}

/**
 * Check if all the segments being used have been filled.
 * We use this to determine when we should set the value
 * store of the date field(s).
 *
 * @param segmentValues - The current `SegmentValueObj`
 * @param fieldNode  - The id of the date field
 */
export function areAllSegmentsFilled(
	segmentValues: SegmentValueObj,
	fieldNode: HTMLElement | null
) {
	const usedSegments = getUsedSegments(fieldNode);
	for (const part of usedSegments) {
		if ("hour" in segmentValues) {
			if (segmentValues[part] === null) {
				return false;
			}
		} else if (isDateSegmentPart(part)) {
			if (segmentValues[part] === null) {
				return false;
			}
		}
	}
	return true;
}

/**
 * Determines if the provided object is a valid `DateAndTimeSegmentObj`
 * by checking if it has the correct keys and values for each key.
 */
export function isDateAndTimeSegmentObj(obj: unknown): obj is DateAndTimeSegmentObj {
	if (typeof obj !== "object" || obj === null) {
		return false;
	}
	return Object.entries(obj).every(([key, value]) => {
		const validKey =
			EDITABLE_TIME_SEGMENT_PARTS.includes(key as TimeSegmentPart) ||
			DATE_SEGMENT_PARTS.includes(key as DateSegmentPart);

		const validValue =
			key === "dayPeriod"
				? value === "AM" || value === "PM" || value === null
				: typeof value === "string" || typeof value === "number" || value === null;

		return validKey && validValue;
	});
}

/**
 * Infer the granularity to use based on the
 * value and granularity props.
 */
export function inferGranularity(
	value: DateValue,
	granularity: Granularity | undefined
): Granularity {
	if (granularity) return granularity;
	if (hasTime(value)) return "minute";
	return "day";
}

export function isAcceptableSegmentKey(key: string) {
	const acceptableSegmentKeys = [
		kbd.ENTER,
		kbd.ARROW_UP,
		kbd.ARROW_DOWN,
		kbd.ARROW_LEFT,
		kbd.ARROW_RIGHT,
		kbd.BACKSPACE,
		kbd.SPACE,
	];
	if (acceptableSegmentKeys.includes(key)) return true;
	if (isNumberString(key)) return true;
	return false;
}

/**
 * Determines if the element with the provided id is the first focusable
 * segment in the date field with the provided fieldId.
 *
 * @param id - The id of the element to check if it's the first segment
 * @param fieldNode - The id of the date field associated with the segment
 */
export function isFirstSegment(id: string, fieldNode: HTMLElement | null) {
	if (!isBrowser) return false;
	const segments = getSegments(fieldNode);
	return segments.length ? segments[0]!.id === id : false;
}

type SetDescriptionProps = {
	id: string;
	formatter: Formatter;
	value: DateValue;
	doc: Document;
};
/**
 * Creates or updates a description element for a date field
 * which enables screen readers to read the date field's value.
 *
 * This element is hidden from view, and is portalled to the body
 * so it can be associated via `aria-describedby` and read by
 * screen readers as the user interacts with the date field.
 */
export function setDescription(props: SetDescriptionProps) {
	const { id, formatter, value, doc } = props;
	if (!isBrowser) return;
	const valueString = formatter.selectedDate(value);
	const el = doc.getElementById(id);
	if (!el) {
		const div = doc.createElement("div");
		div.style.cssText = styleToString({
			display: "none",
		});
		div.id = id;
		div.innerText = `Selected Date: ${valueString}`;
		doc.body.appendChild(div);
	} else {
		el.innerText = `Selected Date: ${valueString}`;
	}
}

/**
 * Removes the description element for the date field with
 * the provided ID. This function should be called when the
 * date field is unmounted.
 */
export function removeDescriptionElement(id: string, doc: Document) {
	if (!isBrowser) return;
	const el = doc.getElementById(id);
	if (!el) return;
	doc.body.removeChild(el);
}

/**
 * The maximum number of days a month can have. Used while the month is still
 * unknown, so the day is not constrained by an unrelated placeholder month.
 */
export const MAX_DAYS_IN_MONTH = 31;

/**
 * Returns the maximum value for the day segment.
 *
 * The day is only constrained by the month when the month segment actually has a value.
 * While the user is still typing, the month segment is empty, and falling back to the
 * placeholder's month silently rejects days that are valid for the month being entered —
 * typing `31102026` in November is rejected at `31` because November only has 30 days,
 * which also pushes the remaining digits into the wrong segments.
 */
export function getDaySegmentMaxValue(
	segmentMonthValue: string | null | undefined,
	placeholder: DateValue
): number {
	if (!segmentMonthValue) return MAX_DAYS_IN_MONTH;
	return getDaysInMonth(placeholder.set({ month: Number.parseInt(segmentMonthValue) }));
}

/**
 * The reference date used to render a single segment's value.
 *
 * `dateRef.set({ day })` constrains the day to the number of days in `dateRef`'s
 * month. While the month segment is still empty, `dateRef` falls back to the
 * placeholder, so typing `31` in en-GB would render the placeholder month's clamped
 * `30` even though the typed value is kept in `segmentValues` — the user sees the
 * value being swallowed.
 *
 * Apply the already-typed year and month first, so the day is constrained by the
 * month the user is entering rather than by the placeholder.
 */
export function getDateRefForPart(
	part: DateSegmentPart | TimeSegmentPart,
	dateRef: DateValue,
	segmentValues: SegmentValueObj
): DateValue {
	if (part !== "day") return dateRef;

	let next = dateRef;
	if (!isNull(segmentValues.year)) {
		next = next.set({ year: Number.parseInt(segmentValues.year) });
	}
	if (!isNull(segmentValues.month)) {
		next = next.set({ month: Number.parseInt(segmentValues.month) });
	}
	return next;
}

export function getDefaultHourCycle(locale: string): 12 | 24 {
	const formatter = new Intl.DateTimeFormat(locale, { hour: "numeric" });
	const { hourCycle } = formatter.resolvedOptions();
	if (hourCycle) return hourCycle === "h11" || hourCycle === "h12" ? 12 : 24;

	// The formatted hour may use localized digits (e.g. ar-EG renders 1 PM as
	// "\u0661"), so fall back to the presence of a day period, not the digits.
	const parts = formatter.formatToParts(new Date("2023-01-01T13:00:00"));
	return parts.some((part) => part.type === "dayPeriod") ? 12 : 24;
}

export function get24HourValueFromTypedHour(hour: string, dayPeriod: "AM" | "PM"): string {
	const parsedHour = Number.parseInt(hour);
	if (Number.isNaN(parsedHour)) return hour;
	if (dayPeriod === "AM") {
		return parsedHour === 12 ? "0" : `${parsedHour}`;
	}
	return parsedHour < 12 ? `${parsedHour + 12}` : `${parsedHour}`;
}

/**
 * Moves a 24-hour hour segment value into the given day period. The result is zero
 * padded, like the values synced from a complete date or time.
 */
export function setDayPeriodOfHour(hour: string, dayPeriod: "AM" | "PM"): string {
	const hourInPeriod = (Number.parseInt(hour) % 12) + (dayPeriod === "PM" ? 12 : 0);
	return `${hourInPeriod}`.padStart(2, "0");
}

export function getTypedHourFrom24HourValue(hour: string | null): string | null {
	if (hour === null) return hour;
	const parsedHour = Number.parseInt(hour);
	if (Number.isNaN(parsedHour)) return hour;
	if (parsedHour === 0) return "12";
	return parsedHour > 12 ? `${parsedHour - 12}` : hour;
}
