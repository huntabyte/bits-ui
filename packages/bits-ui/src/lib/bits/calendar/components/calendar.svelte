<script lang="ts">
	import { watch } from "runed";
	import { boxWith, mergeProps } from "svelte-toolbelt";
	import { untrack } from "svelte";
	import { type DateValue } from "@internationalized/date";
	import { CalendarRootState } from "../calendar.svelte.js";
	import type { CalendarRootProps } from "../types.js";
	import { createId } from "#lib/internal/create-id.js";
	import { noop } from "#lib/internal/noop.js";
	import { getDefaultDate } from "#lib/internal/date-time/utils.js";
	import { resolveLocaleProp } from "#lib/bits/utilities/config/prop-resolvers.js";

	const uid = $props.id();

	let {
		child,
		children,
		id = createId(uid),
		ref = $bindable(null),
		value = $bindable(),
		onValueChange = noop,
		placeholder = $bindable(),
		onPlaceholderChange = noop,
		weekdayFormat = "narrow",
		weekStartsOn,
		pagedNavigation = false,
		isDateDisabled = () => false,
		isDateUnavailable = () => false,
		fixedWeeks = false,
		showWeekNumbers = false,
		numberOfMonths = 1,
		locale,
		calendarLabel = "Event",
		headingLevel = 2,
		disabled = false,
		readonly = false,
		minValue = undefined,
		maxValue = undefined,
		preventDeselect = false,
		type,
		disableDaysOutsideMonth = true,
		initialFocus = false,
		maxDays,
		monthFormat = "long",
		yearFormat = "numeric",
		...restProps
	}: CalendarRootProps = $props();

	const defaultPlaceholder = untrack(() =>
		getDefaultDate({
			defaultValue: value,
			minValue,
			maxValue,
		})
	);

	function handleDefaultPlaceholder() {
		if (placeholder !== undefined) return;
		placeholder = defaultPlaceholder;
	}

	// SSR
	handleDefaultPlaceholder();

	watch.pre(
		() => placeholder,
		() => {
			handleDefaultPlaceholder();
		}
	);

	function handleDefaultValue() {
		if (value !== undefined) return;
		value = type === "single" ? undefined : [];
	}

	// SSR
	handleDefaultValue();

	watch.pre(
		() => value,
		() => {
			handleDefaultValue();
		}
	);

	const rootState = CalendarRootState.create({
		id: boxWith(() => id),
		ref: boxWith(
			() => ref,
			(v) => (ref = v)
		),
		weekdayFormat: boxWith(() => weekdayFormat),
		weekStartsOn: boxWith(() => weekStartsOn),
		pagedNavigation: boxWith(() => pagedNavigation),
		isDateDisabled: boxWith(() => isDateDisabled),
		isDateUnavailable: boxWith(() => isDateUnavailable),
		fixedWeeks: boxWith(() => fixedWeeks),
		showWeekNumbers: boxWith(() => showWeekNumbers),
		numberOfMonths: boxWith(() => numberOfMonths),
		locale: resolveLocaleProp(() => locale),
		calendarLabel: boxWith(() => calendarLabel),
		headingLevel: boxWith(() => headingLevel),
		readonly: boxWith(() => readonly),
		disabled: boxWith(() => disabled),
		minValue: boxWith(() => minValue),
		maxValue: boxWith(() => maxValue),
		disableDaysOutsideMonth: boxWith(() => disableDaysOutsideMonth),
		initialFocus: boxWith(() => initialFocus),
		maxDays: boxWith(() => maxDays),
		placeholder: boxWith(
			() => placeholder ?? defaultPlaceholder,
			(v) => {
				placeholder = v;
				onPlaceholderChange(v as DateValue);
			}
		),
		preventDeselect: boxWith(() => preventDeselect),
		value: boxWith(
			() => value,
			(v) => {
				value = v;
				// oxlint-disable-next-line no-explicit-any
				onValueChange(v as any);
			}
		),
		type: boxWith(() => type),
		monthFormat: boxWith(() => monthFormat),
		yearFormat: boxWith(() => yearFormat),
		defaultPlaceholder,
	});

	const mergedProps = $derived(mergeProps(restProps, rootState.props));
</script>

{#if child}
	{@render child({ props: mergedProps, ...rootState.snippetProps })}
{:else}
	<div {...mergedProps}>
		{@render children?.(rootState.snippetProps)}
	</div>
{/if}
