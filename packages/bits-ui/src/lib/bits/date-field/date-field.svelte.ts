import type { Updater } from "svelte/store";
import type { DateValue } from "@internationalized/date";
import {
	type WritableBox,
	boxWith,
	onDestroyEffect,
	attachRef,
	DOMContext,
	type ReadableBoxedValues,
	type WritableBoxedValues,
	simpleBox,
} from "svelte-toolbelt";
import { flushSync, onMount, untrack } from "svelte";
import { Context, watch } from "runed";
import type { DateRangeFieldRootState } from "../date-range-field/date-range-field.svelte.js";
import type {
	BitsFocusEvent,
	BitsKeyboardEvent,
	BitsMouseEvent,
	WithRefOpts,
	RefAttachment,
} from "#lib/internal/types.js";
import {
	createBitsAttrs,
	boolToStr,
	boolToStrTrueOrUndef,
	boolToEmptyStrOrUndef,
} from "#lib/internal/attrs.js";
import { isBrowser, isNull, isNumberString } from "#lib/internal/is.js";
import { kbd } from "#lib/internal/kbd.js";
import { useId } from "#lib/internal/use-id.js";
import type {
	DateAndTimeSegmentObj,
	DateOnInvalid,
	DateSegmentObj,
	DateSegmentPart,
	DateValidator,
	Granularity,
	HourCycle,
	SegmentPart,
	SegmentValueObj,
	TimeSegmentObj,
	EditableTimeSegmentPart,
} from "#lib/shared/date/types.js";
import { type Formatter, createFormatter } from "#lib/internal/date-time/formatter.js";
import { type Announcer, getAnnouncer } from "#lib/internal/date-time/announcer.js";
import {
	areAllSegmentsFilled,
	createContent,
	get24HourValueFromTypedHour,
	getDateRefForPart,
	getDaySegmentMaxValue,
	getDefaultHourCycle,
	getTypedHourFrom24HourValue,
	setDayPeriodOfHour,
	getValueFromSegments,
	inferGranularity,
	initSegmentStates,
	initializeSegmentValues,
	isAcceptableSegmentKey,
	isDateAndTimeSegmentObj,
	isDateSegmentPart,
	isFirstSegment,
	MAX_DAYS_IN_MONTH,
	removeDescriptionElement,
	setDescription,
} from "#lib/internal/date-time/field/helpers.js";
import {
	DATE_SEGMENT_PARTS,
	EDITABLE_TIME_SEGMENT_PARTS,
} from "#lib/internal/date-time/field/parts.js";
import { getDaysInMonth, isBefore, toDate } from "#lib/internal/date-time/utils.js";
import {
	getFirstSegment,
	handleSegmentNavigation,
	isSegmentNavigationKey,
	moveToNextSegment,
	moveToPrevSegment,
} from "#lib/internal/date-time/field/segments.js";

export const dateFieldAttrs = createBitsAttrs({
	component: "date-field",
	parts: ["input", "label", "segment"],
});

// Common segment configuration
interface SegmentConfig {
	min: number | ((root: DateFieldRootState) => number);
	max: number | ((root: DateFieldRootState) => number);
	cycle: number;
	canBeZero?: boolean;
	padZero?: boolean;
	getAnnouncement?: (value: number, root: DateFieldRootState) => string | number;
	updateLogic?: (props: {
		root: DateFieldRootState;
		prev: string | null;
		num: number;
		moveToNext: { value: boolean };
	}) => string | null;
}

const SEGMENT_CONFIGS: Record<
	"day" | "month" | "year" | "hour" | "minute" | "second",
	SegmentConfig
> = {
	day: {
		min: 1,
		max: (root) => {
			const placeholder = root.value.current ?? root.placeholder.current;
			const parts = root.segmentContents.map((segment) => segment.part);
			const monthBeforeDay = parts.indexOf("month") < parts.indexOf("day");
			return getDaySegmentMaxValue(
				monthBeforeDay ? root.segmentValues.month : null,
				placeholder
			);
		},
		cycle: 1,
		padZero: true,
	},
	month: {
		min: 1,
		max: 12,
		cycle: 1,
		padZero: true,
		getAnnouncement: (month, root) => {
			if (!root.placeholder.current) return "";
			return `${month} - ${root.formatter.fullMonth(toDate(root.placeholder.current.set({ month })))}`;
		},
	},
	year: {
		min: 1,
		max: 9999,
		cycle: 1,
		padZero: false,
	},
	hour: {
		min: (root) => (root.hourCycle.current === 12 ? 1 : 0),
		max: (root) => {
			if (root.hourCycle.current === 24) return 23;
			if (root.hourCycle.current === 12) return 12;
			// if hourCycle is undefined, infer from locale
			const inferredHourCycle = getDefaultHourCycle(root.locale.current);
			return inferredHourCycle === 12 ? 12 : 23;
		},
		cycle: 1,
		canBeZero: true,
		padZero: true,
	},
	minute: {
		min: 0,
		max: 59,
		cycle: 1,
		canBeZero: true,
		padZero: true,
	},
	second: {
		min: 0,
		max: 59,
		cycle: 1,
		canBeZero: true,
		padZero: true,
	},
};

const DateFieldRootContext = new Context<DateFieldRootState>("DateField.Root");

interface DateFieldRootStateOpts
	extends
		WritableBoxedValues<{
			value: DateValue | undefined;
			placeholder: DateValue;
		}>,
		ReadableBoxedValues<{
			readonlySegments: SegmentPart[];
			validate: DateValidator | undefined;
			onInvalid: DateOnInvalid | undefined;
			minValue: DateValue | undefined;
			maxValue: DateValue | undefined;
			disabled: boolean;
			readonly: boolean;
			granularity: Granularity | undefined;
			hourCycle: HourCycle | undefined;
			locale: string;
			hideTimeZone: boolean;
			required: boolean;
			errorMessageId: string | undefined;
			isInvalidProp: boolean | undefined;
		}> {}

export class DateFieldRootState {
	static create(opts: DateFieldRootStateOpts, rangeRoot?: DateRangeFieldRootState) {
		return DateFieldRootContext.set(new DateFieldRootState(opts, rangeRoot));
	}

	value: DateFieldRootStateOpts["value"];
	placeholder: WritableBox<DateValue>;
	validate: DateFieldRootStateOpts["validate"];
	minValue: DateFieldRootStateOpts["minValue"];
	maxValue: DateFieldRootStateOpts["maxValue"];
	disabled: DateFieldRootStateOpts["disabled"];
	readonly: DateFieldRootStateOpts["readonly"];
	granularity: DateFieldRootStateOpts["granularity"];
	readonlySegments: DateFieldRootStateOpts["readonlySegments"];
	hourCycle: DateFieldRootStateOpts["hourCycle"];
	locale: DateFieldRootStateOpts["locale"];
	hideTimeZone: DateFieldRootStateOpts["hideTimeZone"];
	required: DateFieldRootStateOpts["required"];
	onInvalid: DateFieldRootStateOpts["onInvalid"];
	errorMessageId: DateFieldRootStateOpts["errorMessageId"];
	isInvalidProp: DateFieldRootStateOpts["isInvalidProp"];
	descriptionId = useId();
	formatter: Formatter;
	initialSegments: SegmentValueObj;
	segmentValues = $state() as SegmentValueObj;
	announcer: Announcer;
	readonly readonlySegmentsSet = $derived.by(() => new Set(this.readonlySegments.current));
	segmentStates = initSegmentStates();
	#fieldNode = $state<HTMLElement | null>(null);
	#labelNode = $state<HTMLElement | null>(null);
	descriptionNode = $state<HTMLElement | null>(null);
	validationNode = $state<HTMLElement | null>(null);
	states = initSegmentStates();
	#segmentClearedValue = false;
	dayPeriodNode = $state<HTMLElement | null>(null);
	hourInputDayPeriodHint: DateAndTimeSegmentObj["dayPeriod"] = null;
	#segmentBeforeInput: { node: HTMLElement; children: [ChildNode, string | null][] } | null =
		null;
	rangeRoot: DateRangeFieldRootState | undefined = undefined;
	name = $state("");
	domContext: DOMContext = new DOMContext(() => null);

	constructor(props: DateFieldRootStateOpts, rangeRoot?: DateRangeFieldRootState) {
		this.rangeRoot = rangeRoot;
		/**
		 * Since the `DateFieldRootState` can be used in two contexts, as a standalone
		 * field or as a field within a `DateRangeField` component, we handle assigning
		 * the props based on that context.
		 */
		this.value = props.value;
		this.placeholder = rangeRoot ? rangeRoot.opts.placeholder : props.placeholder;
		this.validate = rangeRoot ? simpleBox(undefined) : props.validate;
		this.minValue = rangeRoot ? rangeRoot.opts.minValue : props.minValue;
		this.maxValue = rangeRoot ? rangeRoot.opts.maxValue : props.maxValue;
		this.disabled = rangeRoot ? rangeRoot.opts.disabled : props.disabled;
		this.readonly = rangeRoot ? rangeRoot.opts.readonly : props.readonly;
		this.granularity = rangeRoot ? rangeRoot.opts.granularity : props.granularity;
		this.readonlySegments = rangeRoot
			? rangeRoot.opts.readonlySegments
			: props.readonlySegments;
		this.hourCycle = rangeRoot ? rangeRoot.opts.hourCycle : props.hourCycle;
		this.locale = rangeRoot ? rangeRoot.opts.locale : props.locale;
		this.hideTimeZone = rangeRoot ? rangeRoot.opts.hideTimeZone : props.hideTimeZone;
		this.required = rangeRoot ? rangeRoot.opts.required : props.required;
		this.onInvalid = rangeRoot ? rangeRoot.opts.onInvalid : props.onInvalid;
		this.errorMessageId = rangeRoot ? rangeRoot.opts.errorMessageId : props.errorMessageId;
		this.isInvalidProp = props.isInvalidProp;
		this.formatter = createFormatter({
			initialLocale: this.locale.current,
			monthFormat: boxWith(() => "long"),
			yearFormat: boxWith(() => "numeric"),
		});
		this.initialSegments = initializeSegmentValues(this.inferredGranularity);
		this.segmentValues = this.initialSegments;
		this.announcer = getAnnouncer(null);
		this.getFieldNode = this.getFieldNode.bind(this);
		this.updateSegment = this.updateSegment.bind(this);
		this.handleSegmentClick = this.handleSegmentClick.bind(this);
		this.getBaseSegmentAttrs = this.getBaseSegmentAttrs.bind(this);

		$effect(() => {
			untrack(() => {
				this.initialSegments = initializeSegmentValues(this.inferredGranularity);
			});
		});

		onMount(() => {
			this.announcer = getAnnouncer(this.domContext.getDocument());
		});

		onDestroyEffect(() => {
			if (rangeRoot) return;
			removeDescriptionElement(this.descriptionId, this.domContext.getDocument());
		});

		$effect(() => {
			if (this.formatter.getLocale() === this.locale.current) return;
			this.formatter.setLocale(this.locale.current);
		});

		$effect(() => {
			if (rangeRoot) return;
			if (this.value.current) {
				const descriptionId = untrack(() => this.descriptionId);
				setDescription({
					id: descriptionId,
					formatter: this.formatter,
					value: this.value.current,
					doc: this.domContext.getDocument(),
				});
			}
			const placeholder = untrack(() => this.placeholder.current);
			if (this.value.current && placeholder !== this.value.current) {
				untrack(() => {
					if (this.value.current) {
						this.placeholder.current = this.value.current;
					}
				});
			}
		});

		if (this.value.current) {
			this.syncSegmentValues(this.value.current);
		}

		$effect(() => {
			this.locale.current;
			if (this.value.current) {
				this.syncSegmentValues(this.value.current);
			}

			this.#clearUpdating();
		});

		$effect(() => {
			if (this.value.current === undefined) {
				if (this.#segmentClearedValue) {
					this.#segmentClearedValue = false;
					return;
				}
				this.resetSegmentValues();
			}
		});

		watch(
			() => this.validationStatus,
			() => {
				if (this.validationStatus !== false) {
					this.onInvalid.current?.(
						this.validationStatus.reason,
						this.validationStatus.message
					);
				}
			}
		);
	}

	setName(name: string) {
		this.name = name;
	}

	resetSegmentValues() {
		this.segmentValues = initializeSegmentValues(this.inferredGranularity);
	}

	/**
	 * Sets the field node for the `DateFieldRootState` instance. We use this method so we can
	 * keep `#fieldNode` private to prevent accidental usage of the incorrect field node.
	 */
	setFieldNode(node: HTMLElement | null) {
		this.#fieldNode = node;
	}

	/**
	 * Gets the correct field node for the date field regardless of whether it's being
	 * used in a standalone context or within a `DateRangeField` component.
	 */
	getFieldNode() {
		/** If we're not within a DateRangeField, we return this field. */
		if (!this.rangeRoot) {
			return this.#fieldNode;
		} else {
			/**
			 * Otherwise, we return the rangeRoot's field node which
			 * contains both start and end fields.
			 */
			return this.rangeRoot.fieldNode;
		}
	}

	/**
	 * Sets the label node for the `DateFieldRootState` instance. We use this method so we can
	 * keep `#labelNode` private to prevent accidental usage of the incorrect label node.
	 */
	setLabelNode(node: HTMLElement | null) {
		this.#labelNode = node;
	}

	/**
	 * Gets the correct label node for the date field regardless of whether it's being used in
	 * a standalone context or within a `DateRangeField` component.
	 */
	getLabelNode() {
		/** If we're not within a DateRangeField, we return this field. */
		if (!this.rangeRoot) {
			return this.#labelNode;
		}
		/** Otherwise we return the rangeRoot's label node. */
		return this.rangeRoot.labelNode;
	}

	#clearUpdating() {
		this.states.day.updating = null;
		this.states.month.updating = null;
		this.states.year.updating = null;
		this.states.hour.updating = null;
		this.states.minute.updating = null;
		this.states.second.updating = null;
		this.states.dayPeriod.updating = null;
	}

	setValue(value: DateValue | undefined) {
		this.value.current = value;
	}

	syncSegmentValues(value: DateValue) {
		const dateValues = DATE_SEGMENT_PARTS.map((part) => {
			const partValue = value[part];

			if (part === "month") {
				if (this.states.month.updating) {
					return [part, this.states.month.updating];
				}
				if (partValue < 10) {
					return [part, `0${partValue}`];
				}
			}

			if (part === "day") {
				if (this.states.day.updating) {
					return [part, this.states.day.updating];
				}

				if (partValue < 10) {
					return [part, `0${partValue}`];
				}
			}

			if (part === "year") {
				if (this.states.year.updating) {
					return [part, this.states.year.updating];
				}
				const valueDigits = `${partValue}`.length;
				const diff = 4 - valueDigits;
				if (diff > 0) {
					return [part, `${"0".repeat(diff)}${partValue}`];
				}
			}

			return [part, `${partValue}`];
		});
		if ("hour" in value) {
			const timeValues = EDITABLE_TIME_SEGMENT_PARTS.map((part) => {
				if (part === "dayPeriod") {
					if (this.states.dayPeriod.updating) {
						return [part, this.states.dayPeriod.updating];
					} else {
						return [part, this.formatter.dayPeriod(value)];
					}
				} else if (part === "hour") {
					if (this.states.hour.updating) {
						return [part, this.states.hour.updating];
					}

					if (value[part] !== undefined && value[part] < 10) {
						return [part, `0${value[part]}`];
					}

					if (value[part] === 0) {
						/**
						 * If we're rendering a `dayPeriod` segment, we're operating in a
						 * 12-hour clock, so we never allow the displayed hour to be 0.
						 */
						if (this.dayPeriodNode) {
							return [part, "12"];
						}
					}
				} else if (part === "minute") {
					if (this.states.minute.updating) {
						return [part, this.states.minute.updating];
					}

					if (value[part] !== undefined && value[part] < 10) {
						return [part, `0${value[part]}`];
					}
				} else if (part === "second") {
					if (this.states.second.updating) {
						return [part, this.states.second.updating];
					}

					if (value[part] !== undefined && value[part] < 10) {
						return [part, `0${value[part]}`];
					}
				}
				return [part, `${value[part]}`];
			});

			const mergedSegmentValues = [...dateValues, ...timeValues];
			this.segmentValues = Object.fromEntries(mergedSegmentValues);
			this.#clearUpdating();
			return;
		}

		this.segmentValues = Object.fromEntries(dateValues);
	}

	readonly validationStatus = $derived.by(() => {
		const value = this.value.current;
		if (!value) return false as const;

		const msg = this.validate.current?.(value);

		if (msg) {
			return {
				reason: "custom",
				message: msg,
			} as const;
		}

		const minValue = this.minValue.current;
		if (minValue && isBefore(value, minValue)) {
			return {
				reason: "min",
			} as const;
		}
		const maxValue = this.maxValue.current;
		if (maxValue && isBefore(maxValue, value)) {
			return {
				reason: "max",
			} as const;
		}
		return false;
	});

	readonly isInvalid = $derived.by(() => {
		if (this.validationStatus === false) return false;
		if (this.isInvalidProp.current) return true;
		return true;
	});

	readonly inferredGranularity = $derived.by(() => {
		const granularity = this.granularity.current;
		if (granularity) return granularity;
		const inferred = inferGranularity(this.placeholder.current, this.granularity.current);
		return inferred;
	});

	readonly dateRef = $derived.by(() =>
		this.value.current !== undefined ? this.value.current : this.placeholder.current
	);

	readonly allSegmentContent = $derived.by(() => {
		return createContent({
			segmentValues: this.segmentValues,
			formatter: this.formatter,
			locale: this.locale.current,
			granularity: this.inferredGranularity,
			dateRef: this.dateRef,
			hideTimeZone: this.hideTimeZone.current,
			hourCycle: this.hourCycle.current,
		});
	});

	readonly segmentContents = $derived.by(() => this.allSegmentContent.arr);

	readonly sharedSegmentAttrs = {
		role: "spinbutton",
		contenteditable: "true",
		tabindex: 0,
		spellcheck: false,
		inputmode: "numeric",
		autocorrect: "off",
		enterkeyhint: "next",
		style: {
			caretColor: "transparent",
		},
		onbeforeinput: (e: InputEvent) => {
			e.preventDefault();
			const node = e.currentTarget as HTMLElement;
			// Android keyboards send `keydown` with an "Unidentified" key and deliver the
			// typed text here, so we replay it as keydowns for the segment to handle.
			const keys =
				e.inputType === "deleteContentBackward"
					? [kbd.BACKSPACE]
					: Array.from(e.data ?? "");
			for (const key of keys) {
				if (!this.domContext.isActiveElement(node)) break;
				node.dispatchEvent(
					new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })
				);
			}
			flushSync();
			this.#segmentBeforeInput = {
				node,
				children: Array.from(node.childNodes, (child) => [child, child.nodeValue]),
			};
		},
		oninput: (e: Event) => {
			// some edits (composition, Android deletions) can't be cancelled, so we put back
			// the segment's content as it was after the replayed keydown
			const prev = this.#segmentBeforeInput;
			this.#segmentBeforeInput = null;
			if (!prev || prev.node !== e.currentTarget) return;
			prev.node.replaceChildren(
				...prev.children.map(([child, value]) => {
					child.nodeValue = value;
					return child;
				})
			);
		},
	};

	#getLabelledBy(segmentId: string) {
		return `${segmentId} ${this.getLabelNode()?.id ?? ""}`;
	}

	updateSegment<T extends keyof DateAndTimeSegmentObj>(
		part: T,
		cb: T extends DateSegmentPart
			? Updater<DateSegmentObj[T]>
			: T extends EditableTimeSegmentPart
				? Updater<TimeSegmentObj[T]>
				: Updater<DateAndTimeSegmentObj[T]>
	) {
		const disabled = this.disabled.current;
		const readonly = this.readonly.current;
		const readonlySegmentsSet = this.readonlySegmentsSet;
		if (disabled || readonly || readonlySegmentsSet.has(part)) return;

		const prev = this.segmentValues;

		let newSegmentValues: SegmentValueObj = prev;

		const dateRef = this.placeholder.current;
		if (isDateAndTimeSegmentObj(prev)) {
			const pVal = prev[part];
			const castCb = cb as Updater<DateAndTimeSegmentObj[T]>;
			if (part === "month") {
				const next = castCb(pVal) as DateAndTimeSegmentObj["month"];
				this.states.month.updating = next;
				if (next !== null && prev.day !== null) {
					const date = dateRef.set({ month: Number.parseInt(next) });
					const daysInMonth = getDaysInMonth(toDate(date));
					const prevDay = Number.parseInt(prev.day);
					if (prevDay > daysInMonth) {
						prev.day = `${daysInMonth}`;
					}
				}
				newSegmentValues = { ...prev, [part]: next };
			} else if (part === "dayPeriod") {
				const next = castCb(pVal) as DateAndTimeSegmentObj["dayPeriod"];
				this.states.dayPeriod.updating = next;
				// move the hour with the day period even while other segments are still empty
				if (prev.hour !== null && next !== null) {
					prev.hour = setDayPeriodOfHour(prev.hour, next);
					this.states.hour.updating = prev.hour;
				}
				newSegmentValues = { ...prev, [part]: next };
			} else if (part === "hour") {
				const dayPeriodHint = this.hourInputDayPeriodHint;
				const typed = castCb(
					(dayPeriodHint !== null
						? getTypedHourFrom24HourValue(prev.hour)
						: pVal) as DateAndTimeSegmentObj[T]
				) as DateAndTimeSegmentObj["hour"];
				const next =
					typed !== null && dayPeriodHint !== null
						? get24HourValueFromTypedHour(typed, dayPeriodHint)
						: typed;
				this.states.hour.updating = next;
				if (next !== null && prev.dayPeriod !== null) {
					if (dayPeriodHint !== null) {
						prev.dayPeriod = dayPeriodHint;
					} else {
						const dayPeriod = this.formatter.dayPeriod(
							dateRef.set({ hour: Number.parseInt(next) }),
							this.hourCycle.current
						);
						if (dayPeriod === "AM" || dayPeriod === "PM") {
							prev.dayPeriod = dayPeriod;
						}
					}
				}
				newSegmentValues = { ...prev, [part]: next };
			} else if (part === "minute") {
				const next = castCb(pVal) as DateAndTimeSegmentObj["minute"];
				this.states.minute.updating = next;
				newSegmentValues = { ...prev, [part]: next };
			} else if (part === "second") {
				const next = castCb(pVal) as DateAndTimeSegmentObj["second"];
				this.states.second.updating = next;
				newSegmentValues = { ...prev, [part]: next };
			} else if (part === "year") {
				const next = castCb(pVal) as DateAndTimeSegmentObj["year"];
				this.states.year.updating = next;
				newSegmentValues = { ...prev, [part]: next };
			} else if (part === "day") {
				const next = castCb(pVal) as DateAndTimeSegmentObj["day"];
				this.states.day.updating = next;
				newSegmentValues = { ...prev, [part]: next };
			} else {
				const next = castCb(pVal);
				newSegmentValues = { ...prev, [part]: next };
			}
		} else if (isDateSegmentPart(part)) {
			const pVal = prev[part];
			const castCb = cb as Updater<DateSegmentObj[DateSegmentPart]>;
			const next = castCb(pVal);
			if (part === "month" && next !== null && prev.day !== null) {
				this.states.month.updating = next;
				const date = dateRef.set({ month: Number.parseInt(next) });
				const daysInMonth = getDaysInMonth(toDate(date));
				if (Number.parseInt(prev.day) > daysInMonth) {
					prev.day = `${daysInMonth}`;
				}
				newSegmentValues = { ...prev, [part]: next };
			} else if (part === "year") {
				const next = castCb(pVal) as DateAndTimeSegmentObj["year"];
				this.states.year.updating = next;
				newSegmentValues = { ...prev, [part]: next };
			} else if (part === "day") {
				const next = castCb(pVal) as DateAndTimeSegmentObj["day"];
				this.states.day.updating = next;
				newSegmentValues = { ...prev, [part]: next };
			} else {
				newSegmentValues = { ...prev, [part]: next };
			}
		}
		this.segmentValues = newSegmentValues;
		if (areAllSegmentsFilled(newSegmentValues, this.#fieldNode)) {
			this.setValue(
				getValueFromSegments({
					segmentObj: newSegmentValues,
					fieldNode: this.#fieldNode,
					dateRef: this.placeholder.current,
				})
			);
		} else {
			// only flag the clear when the value actually changes, otherwise the effect
			// that consumes the flag never runs and it would skip the next external reset
			if (this.value.current !== undefined) {
				this.#segmentClearedValue = true;
			}
			this.setValue(undefined);
			this.segmentValues = newSegmentValues;
		}
	}

	handleSegmentClick(e: BitsMouseEvent) {
		if (this.disabled.current) {
			e.preventDefault();
		}
	}

	getBaseSegmentAttrs(part: SegmentPart, segmentId: string) {
		const inReadonlySegments = this.readonlySegmentsSet.has(part);
		const defaultAttrs = {
			"aria-invalid": boolToStrTrueOrUndef(this.isInvalid),
			"aria-disabled": boolToStr(this.disabled.current),
			"aria-readonly": boolToStr(this.readonly.current || inReadonlySegments),
			"data-invalid": boolToEmptyStrOrUndef(this.isInvalid),
			"data-disabled": boolToEmptyStrOrUndef(this.disabled.current),
			"data-readonly": boolToEmptyStrOrUndef(this.readonly.current || inReadonlySegments),
			"data-segment": `${part}`,
			[dateFieldAttrs.segment]: "",
		};

		if (part === "literal") return defaultAttrs;

		const descriptionId = this.descriptionNode?.id;
		const hasDescription = isFirstSegment(segmentId, this.#fieldNode) && descriptionId;
		const errorMsgId = this.errorMessageId?.current;

		const describedBy = hasDescription
			? `${descriptionId} ${this.isInvalid && errorMsgId ? errorMsgId : ""}`
			: undefined;

		const contenteditable = !(
			this.readonly.current ||
			inReadonlySegments ||
			this.disabled.current
		);

		return {
			...defaultAttrs,
			"aria-labelledby": this.#getLabelledBy(segmentId),
			contenteditable: contenteditable ? "true" : undefined,
			"aria-describedby": describedBy,
			tabindex: this.disabled.current ? undefined : 0,
		};
	}
}

interface DateFieldInputStateOpts
	extends
		WithRefOpts,
		ReadableBoxedValues<{
			name: string;
		}> {}

export class DateFieldInputState {
	static create(opts: DateFieldInputStateOpts) {
		return new DateFieldInputState(opts, DateFieldRootContext.get());
	}

	readonly opts: DateFieldInputStateOpts;
	readonly root: DateFieldRootState;
	readonly domContext: DOMContext;
	readonly attachment: RefAttachment;

	constructor(opts: DateFieldInputStateOpts, root: DateFieldRootState) {
		this.opts = opts;
		this.root = root;
		this.domContext = new DOMContext(opts.ref);
		this.root.domContext = this.domContext;
		this.attachment = attachRef(opts.ref, (v) => this.root.setFieldNode(v));

		watch(
			() => this.opts.name.current,
			(v) => {
				this.root.setName(v);
			}
		);
	}

	readonly #ariaDescribedBy = $derived.by(() => {
		if (!isBrowser) return undefined;
		const doesDescriptionExist = this.domContext.getElementById(this.root.descriptionId);
		if (!doesDescriptionExist) return undefined;
		return this.root.descriptionId;
	});

	readonly props = $derived.by(
		() =>
			({
				id: this.opts.id.current,
				role: "group",
				"aria-labelledby": this.root.getLabelNode()?.id ?? undefined,
				"aria-describedby": this.#ariaDescribedBy,
				"aria-disabled": boolToStr(this.root.disabled.current),
				"data-invalid": this.root.isInvalid ? "" : undefined,
				"data-disabled": boolToEmptyStrOrUndef(this.root.disabled.current),
				[dateFieldAttrs.input]: "",
				...this.attachment,
			}) as const
	);
}
export class DateFieldHiddenInputState {
	static create() {
		return new DateFieldHiddenInputState(DateFieldRootContext.get());
	}

	readonly root: DateFieldRootState;
	readonly shouldRender = $derived.by(() => this.root.name !== "");
	readonly isoValue = $derived.by(() =>
		this.root.value.current ? this.root.value.current.toString() : ""
	);

	constructor(root: DateFieldRootState) {
		this.root = root;
	}

	readonly props = $derived.by(() => {
		return {
			name: this.root.name,
			value: this.isoValue,
			required: this.root.required.current,
			disabled: this.root.disabled.current,
		};
	});
}

interface DateFieldLabelStateOpts extends WithRefOpts {}

export class DateFieldLabelState {
	static create(opts: DateFieldLabelStateOpts) {
		return new DateFieldLabelState(opts, DateFieldRootContext.get());
	}

	readonly opts: DateFieldLabelStateOpts;
	readonly root: DateFieldRootState;
	readonly attachment: RefAttachment;

	constructor(opts: DateFieldLabelStateOpts, root: DateFieldRootState) {
		this.opts = opts;
		this.root = root;
		this.onclick = this.onclick.bind(this);
		this.attachment = attachRef(opts.ref, (v) => this.root.setLabelNode(v));
	}

	onclick(_: BitsMouseEvent) {
		if (this.root.disabled.current) return;
		const firstSegment = getFirstSegment(this.root.getFieldNode());
		if (!firstSegment) return;
		firstSegment.focus();
	}

	readonly props = $derived.by(
		() =>
			({
				id: this.opts.id.current,
				"data-invalid": boolToEmptyStrOrUndef(this.root.isInvalid),
				"data-disabled": boolToEmptyStrOrUndef(this.root.disabled.current),
				[dateFieldAttrs.label]: "",
				onclick: this.onclick,
				...this.attachment,
			}) as const
	);
}

// Base class for numeric segments
abstract class BaseNumericSegmentState {
	readonly opts: WithRefOpts;
	readonly root: DateFieldRootState;
	readonly announcer: Announcer;
	readonly part: string;
	readonly config: SegmentConfig;
	readonly attachment: RefAttachment;
	constructor(opts: WithRefOpts, root: DateFieldRootState, part: string, config: SegmentConfig) {
		this.opts = opts;
		this.root = root;
		this.part = part;
		this.config = config;
		this.announcer = root.announcer;
		this.onkeydown = this.onkeydown.bind(this);
		this.onfocusout = this.onfocusout.bind(this);
		this.attachment = attachRef(opts.ref);
	}

	#getMax(): number {
		return typeof this.config.max === "function" ? this.config.max(this.root) : this.config.max;
	}

	#getMin(): number {
		return typeof this.config.min === "function" ? this.config.min(this.root) : this.config.min;
	}

	#getAnnouncement(value: number): string | number {
		if (this.config.getAnnouncement) {
			return this.config.getAnnouncement(value, this.root);
		}
		return value;
	}

	#formatValue(value: number, forDisplay = true): string {
		const str = String(value);
		if (forDisplay && this.config.padZero && str.length === 1) {
			return `0${value}`;
		}
		return str;
	}

	onkeydown(e: BitsKeyboardEvent) {
		const placeholder = this.root.value.current ?? this.root.placeholder.current;
		if (e.ctrlKey || e.metaKey || this.root.disabled.current) return;

		// Special check for time segments
		if (
			(this.part === "hour" || this.part === "minute" || this.part === "second") &&
			!(this.part in placeholder)
		)
			return;

		if (e.key !== kbd.TAB && e.key !== kbd.ESCAPE) e.preventDefault();
		if (!isAcceptableSegmentKey(e.key)) return;

		if (isArrowUp(e.key)) {
			this.#handleArrowUp(placeholder);
			return;
		}

		if (isArrowDown(e.key)) {
			this.#handleArrowDown(placeholder);
			return;
		}

		if (isNumberString(e.key)) {
			this.#handleNumberKey(e);
			return;
		}

		if (isBackspace(e.key)) {
			this.#handleBackspace(e);
			return;
		}

		if (isSegmentNavigationKey(e.key)) {
			handleSegmentNavigation(e, this.root.getFieldNode());
		}
	}

	// the day has to wrap at the end of the typed month, not the placeholder month
	#getDateRef(placeholder: DateValue): DateValue {
		return isDateSegmentPart(this.part)
			? getDateRefForPart(this.part, placeholder, this.root.segmentValues)
			: placeholder;
	}

	#handleArrowUp(placeholder: DateValue) {
		const stateKey = this.part as keyof typeof this.root.states;
		if (stateKey in this.root.states) {
			this.root.states[stateKey].hasLeftFocus = false;
		}

		// @ts-expect-error this is a part
		this.root.updateSegment(this.part, (prev: string | null) => {
			if (prev === null) {
				const next = placeholder[this.part as keyof DateValue];
				this.announcer.announce(this.#getAnnouncement(next as number));
				return this.#formatValue(next as number);
			}
			const current = this.#getDateRef(placeholder).set({
				[this.part]: Number.parseInt(prev),
			});
			// @ts-expect-error this is a part
			const next = current.cycle(this.part, this.config.cycle)[this.part as keyof DateValue];
			this.announcer.announce(this.#getAnnouncement(next as number));
			return this.#formatValue(next as number);
		});
	}

	#handleArrowDown(placeholder: DateValue) {
		const stateKey = this.part as keyof typeof this.root.states;
		if (stateKey in this.root.states) {
			this.root.states[stateKey].hasLeftFocus = false;
		}

		// @ts-expect-error this is a part
		this.root.updateSegment(this.part, (prev: string | null) => {
			if (prev === null) {
				const next = placeholder[this.part as keyof DateValue];
				this.announcer.announce(this.#getAnnouncement(next as number));
				return this.#formatValue(next as number);
			}
			const current = this.#getDateRef(placeholder).set({
				[this.part]: Number.parseInt(prev),
			});
			// @ts-expect-error this is a part
			const next = current.cycle(this.part, -this.config.cycle)[this.part as keyof DateValue];
			this.announcer.announce(this.#getAnnouncement(next as number));
			return this.#formatValue(next as number);
		});
	}

	#handleNumberKey(e: BitsKeyboardEvent) {
		const num = Number.parseInt(e.key);
		let moveToNext = false;
		const max = this.#getMax();
		const maxStart = Math.floor(max / 10);
		const numIsZero = num === 0;
		const stateKey = this.part as keyof typeof this.root.states;

		// @ts-expect-error this is a part
		this.root.updateSegment(this.part, (prev: string | null) => {
			// Check if user has left focus
			if (stateKey in this.root.states && this.root.states[stateKey].hasLeftFocus) {
				prev = null;
				this.root.states[stateKey].hasLeftFocus = false;
			}

			// Starting fresh
			if (prev === null) {
				if (numIsZero) {
					if (stateKey in this.root.states) {
						this.root.states[stateKey].lastKeyZero = true;
					}
					this.announcer.announce("0");
					return "0";
				}

				if (
					stateKey in this.root.states &&
					(this.root.states[stateKey].lastKeyZero || num > maxStart)
				) {
					moveToNext = true;
				}

				if (stateKey in this.root.states) {
					this.root.states[stateKey].lastKeyZero = false;
				}

				if (moveToNext && String(num).length === 1) {
					this.announcer.announce(num);
					return `0${num}`;
				}

				return `${num}`;
			}

			// Handle special cases for segments with lastKeyZero tracking
			if (stateKey in this.root.states && this.root.states[stateKey].lastKeyZero) {
				if (num !== 0) {
					moveToNext = true;
					this.root.states[stateKey].lastKeyZero = false;
					return `0${num}`;
				}

				// Special handling for hour segment with 24-hour cycle
				if (this.part === "hour" && num === 0 && this.root.hourCycle.current === 24) {
					moveToNext = true;
					this.root.states[stateKey].lastKeyZero = false;
					return `00`;
				}

				// Special handling for minute/second segments
				if ((this.part === "minute" || this.part === "second") && num === 0) {
					moveToNext = true;
					this.root.states[stateKey].lastKeyZero = false;
					return "00";
				}

				return prev;
			}

			const total = Number.parseInt(prev + num.toString());

			if (total > max) {
				moveToNext = true;
				return `0${num}`;
			}

			moveToNext = true;
			return `${total}`;
		});

		if (moveToNext) {
			moveToNextSegment(e, this.root.getFieldNode());
		}
	}

	#handleBackspace(e: BitsKeyboardEvent) {
		const stateKey = this.part as keyof typeof this.root.states;
		if (stateKey in this.root.states) {
			this.root.states[stateKey].hasLeftFocus = false;
		}

		let moveToPrev = false;
		// @ts-expect-error this is a part
		this.root.updateSegment(this.part, (prev: string | null) => {
			if (prev === null) {
				moveToPrev = true;
				this.announcer.announce(null);
				return null;
			}

			if (prev.length === 2 && prev.startsWith("0")) {
				this.announcer.announce(null);
				return null;
			}

			const str = prev.toString();
			if (str.length === 1) {
				this.announcer.announce(null);
				return null;
			}

			const next = Number.parseInt(str.slice(0, -1));
			this.announcer.announce(this.#getAnnouncement(next));
			return `${next}`;
		});

		if (moveToPrev) {
			moveToPrevSegment(e, this.root.getFieldNode());
		}
	}

	onfocusout(_: BitsFocusEvent) {
		const stateKey = this.part as keyof typeof this.root.states;
		if (stateKey in this.root.states) {
			this.root.states[stateKey].hasLeftFocus = true;
		}

		// Pad with zero if needed
		if (this.config.padZero) {
			// @ts-expect-error this is a part
			this.root.updateSegment(this.part, (prev: string | null) => {
				if (prev && prev.length === 1) {
					return `0${prev}`;
				}
				return prev;
			});
		}
	}

	getSegmentProps() {
		const segmentValues = this.root.segmentValues;
		const placeholder = this.root.placeholder.current;
		const isEmpty = segmentValues[this.part as keyof SegmentValueObj] === null;

		// The day must be constrained by the month the user is entering, not by the
		// placeholder month (see `getDateRefForPart`).
		let date = isDateSegmentPart(this.part)
			? getDateRefForPart(this.part, placeholder, segmentValues)
			: placeholder;
		if (segmentValues[this.part as keyof SegmentValueObj]) {
			date = date.set({
				[this.part]: Number.parseInt(
					segmentValues[this.part as keyof SegmentValueObj] as string
				),
			});
		}

		let valueNow = date[this.part as keyof DateValue] as number;

		// Mirrors the rendering in `getPartContent`: while the month is still empty the
		// day keeps the typed value instead of the placeholder month's clamped one.
		if (this.part === "day" && !isNull(segmentValues.day) && isNull(segmentValues.month)) {
			const intValue = Number.parseInt(segmentValues.day as string);
			if (intValue >= 1 && intValue <= MAX_DAYS_IN_MONTH) valueNow = intValue;
		}
		const valueMin = this.#getMin();
		const valueMax = this.#getMax();
		let valueText = isEmpty ? "Empty" : `${valueNow}`;

		// Special handling for hour segment with dayPeriod
		if (this.part === "hour" && "dayPeriod" in segmentValues && segmentValues.dayPeriod) {
			valueText = isEmpty ? "Empty" : `${valueNow} ${segmentValues.dayPeriod}`;
		}

		return {
			"aria-label": `${this.part}, `,
			"aria-valuemin": valueMin,
			"aria-valuemax": valueMax,
			"aria-valuenow": valueNow,
			"aria-valuetext": valueText,
		};
	}

	readonly props = $derived.by(() => {
		return {
			...this.root.sharedSegmentAttrs,
			id: this.opts.id.current,
			...this.getSegmentProps(),
			onkeydown: this.onkeydown,
			onfocusout: this.onfocusout,
			onclick: this.root.handleSegmentClick,
			...this.root.getBaseSegmentAttrs(this.part as SegmentPart, this.opts.id.current),
			...this.attachment,
		};
	});
}

class DateFieldYearSegmentState extends BaseNumericSegmentState {
	#pressedKeys: string[] = [];
	#backspaceCount = 0;

	constructor(opts: WithRefOpts, root: DateFieldRootState) {
		super(opts, root, "year", SEGMENT_CONFIGS.year);
	}

	onkeydown(e: BitsKeyboardEvent) {
		if (e.ctrlKey || e.metaKey || this.root.disabled.current) return;
		if (e.key !== kbd.TAB && e.key !== kbd.ESCAPE) e.preventDefault();
		if (!isAcceptableSegmentKey(e.key)) return;

		if (isArrowUp(e.key)) {
			this.#resetBackspaceCount();
			super.onkeydown(e);
			return;
		}

		if (isArrowDown(e.key)) {
			this.#resetBackspaceCount();
			super.onkeydown(e);
			return;
		}

		if (isNumberString(e.key)) {
			this.#handleYearNumberKey(e);
			return;
		}

		if (isBackspace(e.key)) {
			this.#handleYearBackspace(e);
			return;
		}

		if (isSegmentNavigationKey(e.key)) {
			handleSegmentNavigation(e, this.root.getFieldNode());
		}
	}

	#resetBackspaceCount() {
		this.#backspaceCount = 0;
	}

	#incrementBackspaceCount() {
		this.#backspaceCount++;
	}

	#handleYearNumberKey(e: BitsKeyboardEvent) {
		this.#pressedKeys.push(e.key);
		let moveToNext = false;
		const num = Number.parseInt(e.key);

		this.root.updateSegment("year", (prev) => {
			if (this.root.states.year.hasLeftFocus) {
				prev = null;
				this.root.states.year.hasLeftFocus = false;
			}

			if (prev === null) {
				this.announcer.announce(num);
				return `${num}`;
			}

			const str = prev.toString() + num.toString();
			const mergedInt = Number.parseInt(str);
			const mergedIntDigits = String(mergedInt).length;

			if (mergedIntDigits < 4) {
				if (
					this.#backspaceCount > 0 &&
					this.#pressedKeys.length <= this.#backspaceCount &&
					str.length <= 4
				) {
					this.announcer.announce(mergedInt);
					if (str.length === 4) {
						moveToNext = true;
					}
					return str;
				}

				this.announcer.announce(mergedInt);
				return prependYearZeros(mergedInt);
			}

			this.announcer.announce(mergedInt);
			moveToNext = true;

			const mergedIntStr = `${mergedInt}`;

			if (mergedIntStr.length > 4) {
				return mergedIntStr.slice(0, 4);
			}

			return mergedIntStr;
		});

		if (this.#pressedKeys.length === 4) {
			moveToNext = true;
		}

		if (moveToNext) {
			moveToNextSegment(e, this.root.getFieldNode());
		} else if (this.root.states.year.updating && this.root.value.current) {
			// A partial year can clamp February 29 before the last digit is typed.
			this.root.states.day.updating = this.root.segmentValues.day;
		}
	}

	#handleYearBackspace(e: BitsKeyboardEvent) {
		this.#pressedKeys = [];
		this.#incrementBackspaceCount();
		let moveToPrev = false;

		this.root.updateSegment("year", (prev) => {
			this.root.states.year.hasLeftFocus = false;
			if (prev === null) {
				moveToPrev = true;
				this.announcer.announce(null);
				return null;
			}
			const str = prev.toString();
			if (str.length === 1) {
				this.announcer.announce(null);
				return null;
			}
			const next = str.slice(0, -1);
			if (this.root.value.current) {
				this.root.states.day.updating = this.root.segmentValues.day;
			}
			this.announcer.announce(Number.parseInt(next));
			return next;
		});

		if (moveToPrev) {
			moveToPrevSegment(e, this.root.getFieldNode());
		}
	}

	onfocusout(_: BitsFocusEvent) {
		this.root.states.year.hasLeftFocus = true;
		this.#pressedKeys = [];
		this.#resetBackspaceCount();
		this.root.updateSegment("year", (prev) => {
			if (prev && prev.length !== 4) {
				return prependYearZeros(Number.parseInt(prev));
			}
			return prev;
		});
	}
}

class DateFieldDaySegmentState extends BaseNumericSegmentState {
	constructor(opts: WithRefOpts, root: DateFieldRootState) {
		super(opts, root, "day", SEGMENT_CONFIGS.day);
	}
}

class DateFieldMonthSegmentState extends BaseNumericSegmentState {
	constructor(opts: WithRefOpts, root: DateFieldRootState) {
		super(opts, root, "month", SEGMENT_CONFIGS.month);
	}
}

class DateFieldHourSegmentState extends BaseNumericSegmentState {
	constructor(opts: WithRefOpts, root: DateFieldRootState) {
		super(opts, root, "hour", SEGMENT_CONFIGS.hour);
	}

	onkeydown(e: BitsKeyboardEvent) {
		// in a 12-hour cycle, typed hours are relative to the current day period
		const segmentValues = this.root.segmentValues;
		if (
			(isNumberString(e.key) || isBackspace(e.key)) &&
			this.root.dayPeriodNode &&
			isDateAndTimeSegmentObj(segmentValues)
		) {
			this.root.hourInputDayPeriodHint = segmentValues.dayPeriod;
		}

		super.onkeydown(e);

		this.root.hourInputDayPeriodHint = null;
	}
}

class DateFieldMinuteSegmentState extends BaseNumericSegmentState {
	constructor(opts: WithRefOpts, root: DateFieldRootState) {
		super(opts, root, "minute", SEGMENT_CONFIGS.minute);
	}
}

class DateFieldSecondSegmentState extends BaseNumericSegmentState {
	constructor(opts: WithRefOpts, root: DateFieldRootState) {
		super(opts, root, "second", SEGMENT_CONFIGS.second);
	}
}

// Special segments that don't extend the base class
interface DateFieldDayPeriodSegmentStateOpts extends WithRefOpts {}

export class DateFieldDayPeriodSegmentState {
	static create(opts: DateFieldDayPeriodSegmentStateOpts) {
		return new DateFieldDayPeriodSegmentState(opts, DateFieldRootContext.get());
	}

	readonly opts: DateFieldDayPeriodSegmentStateOpts;
	readonly root: DateFieldRootState;
	readonly attachment: RefAttachment;
	#announcer: Announcer;

	constructor(opts: DateFieldDayPeriodSegmentStateOpts, root: DateFieldRootState) {
		this.opts = opts;
		this.root = root;
		this.#announcer = this.root.announcer;
		this.onkeydown = this.onkeydown.bind(this);
		this.attachment = attachRef(opts.ref, (v) => (this.root.dayPeriodNode = v));
	}

	onkeydown(e: BitsKeyboardEvent) {
		if (e.ctrlKey || e.metaKey || this.root.disabled.current) return;

		if (e.key !== kbd.TAB && e.key !== kbd.ESCAPE) e.preventDefault();
		if (!isAcceptableDayPeriodKey(e.key)) return;

		if (isArrowUp(e.key) || isArrowDown(e.key)) {
			this.root.updateSegment("dayPeriod", (prev) => {
				if (prev === "AM") {
					const next = "PM";
					this.#announcer.announce(next);
					return next;
				}
				const next = "AM";
				this.#announcer.announce(next);
				return next;
			});
			return;
		}

		if (isBackspace(e.key)) {
			this.root.states.dayPeriod.hasLeftFocus = false;
			this.root.updateSegment("dayPeriod", () => {
				const next = "AM";
				this.#announcer.announce(next);
				return next;
			});
		}

		if (e.key === kbd.A || e.key === kbd.P || e.key === kbd.a || e.key === kbd.p) {
			this.root.updateSegment("dayPeriod", () => {
				const next = e.key === kbd.A || e.key === kbd.a ? "AM" : "PM";
				this.#announcer.announce(next);
				return next;
			});
		}

		if (isSegmentNavigationKey(e.key)) {
			handleSegmentNavigation(e, this.root.getFieldNode());
		}
	}

	readonly props = $derived.by(() => {
		const segmentValues = this.root.segmentValues;
		if (!("dayPeriod" in segmentValues)) return;

		const valueMin = 0;
		const valueMax = 12;
		const valueNow = segmentValues.dayPeriod === "AM" ? 0 : 12;
		const valueText = segmentValues.dayPeriod ?? "AM";

		return {
			...this.root.sharedSegmentAttrs,
			id: this.opts.id.current,
			inputmode: "text",
			"aria-label": "AM/PM",
			"aria-valuemin": valueMin,
			"aria-valuemax": valueMax,
			"aria-valuenow": valueNow,
			"aria-valuetext": valueText,
			onkeydown: this.onkeydown,
			onclick: this.root.handleSegmentClick,
			...this.root.getBaseSegmentAttrs("dayPeriod", this.opts.id.current),
			...this.attachment,
		};
	});
}

interface DateFieldLiteralSegmentStateOpts extends WithRefOpts {}

export class DateFieldLiteralSegmentState {
	static create(opts: DateFieldLiteralSegmentStateOpts) {
		return new DateFieldLiteralSegmentState(opts, DateFieldRootContext.get());
	}

	readonly opts: DateFieldLiteralSegmentStateOpts;
	readonly root: DateFieldRootState;
	readonly attachment: RefAttachment;

	constructor(opts: DateFieldLiteralSegmentStateOpts, root: DateFieldRootState) {
		this.opts = opts;
		this.root = root;
		this.attachment = attachRef(opts.ref);
	}

	readonly props = $derived.by(
		() =>
			({
				id: this.opts.id.current,
				"aria-hidden": boolToStrTrueOrUndef(true),
				...this.root.getBaseSegmentAttrs("literal", this.opts.id.current),
				...this.attachment,
			}) as const
	);
}

interface DateFieldTimeZoneSegmentStateOpts extends WithRefOpts {}

export class DateFieldTimeZoneSegmentState {
	static create(opts: DateFieldTimeZoneSegmentStateOpts) {
		return new DateFieldTimeZoneSegmentState(opts, DateFieldRootContext.get());
	}

	readonly opts: DateFieldTimeZoneSegmentStateOpts;
	readonly root: DateFieldRootState;
	readonly attachment: RefAttachment;

	constructor(opts: DateFieldTimeZoneSegmentStateOpts, root: DateFieldRootState) {
		this.opts = opts;
		this.root = root;
		this.onkeydown = this.onkeydown.bind(this);
		this.attachment = attachRef(opts.ref);
	}

	onkeydown(e: BitsKeyboardEvent) {
		if (e.key !== kbd.TAB && e.key !== kbd.ESCAPE) e.preventDefault();
		if (this.root.disabled.current) return;
		if (isSegmentNavigationKey(e.key)) {
			handleSegmentNavigation(e, this.root.getFieldNode());
		}
	}

	readonly props = $derived.by(
		() =>
			({
				role: "textbox",
				id: this.opts.id.current,
				"aria-label": "timezone, ",
				style: {
					caretColor: "transparent",
				},
				onkeydown: this.onkeydown,
				...this.root.getBaseSegmentAttrs("timeZoneName", this.opts.id.current),
				"data-readonly": boolToEmptyStrOrUndef(true),
				...this.attachment,
			}) as const
	);
}

export class DateFieldSegmentState {
	static create(part: SegmentPart, opts: WithRefOpts) {
		const root = DateFieldRootContext.get();
		switch (part) {
			case "day":
				return new DateFieldDaySegmentState(opts, root);
			case "month":
				return new DateFieldMonthSegmentState(opts, root);
			case "year":
				return new DateFieldYearSegmentState(opts, root);
			case "hour":
				return new DateFieldHourSegmentState(opts, root);
			case "minute":
				return new DateFieldMinuteSegmentState(opts, root);
			case "second":
				return new DateFieldSecondSegmentState(opts, root);
			case "dayPeriod":
				return new DateFieldDayPeriodSegmentState(opts, root);
			case "literal":
				return new DateFieldLiteralSegmentState(opts, root);
			case "timeZoneName":
				return new DateFieldTimeZoneSegmentState(opts, root);
		}
	}
}

function isAcceptableDayPeriodKey(key: string) {
	return (
		isAcceptableSegmentKey(key) ||
		key === kbd.A ||
		key === kbd.P ||
		key === kbd.a ||
		key === kbd.p
	);
}

function isArrowUp(key: string) {
	return key === kbd.ARROW_UP;
}

function isArrowDown(key: string) {
	return key === kbd.ARROW_DOWN;
}

function isBackspace(key: string) {
	return key === kbd.BACKSPACE;
}

function prependYearZeros(year: number) {
	const digits = String(year).length;
	const diff = 4 - digits;
	return `${"0".repeat(diff)}${year}`;
}
