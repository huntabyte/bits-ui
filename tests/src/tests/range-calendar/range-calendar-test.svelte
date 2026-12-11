<script lang="ts" module>
	import { RangeCalendar, type WithoutChildrenOrChild } from "bits-ui";

	export type RangeCalendarTestProps = WithoutChildrenOrChild<RangeCalendar.RootProps> & {
		prevLabel?: string;
		nextLabel?: string;
	};
</script>

<script lang="ts">
	let { placeholder, value, prevLabel, nextLabel, ...restProps }: RangeCalendarTestProps =
		$props();

	function clear() {
		value = {
			start: undefined,
			end: undefined,
		};
	}
</script>

<main>
	<div data-testid="start-value">{String(value?.start)}</div>
	<div data-testid="end-value">{String(value?.end)}</div>

	<RangeCalendar.Root bind:placeholder bind:value {...restProps} data-testid="calendar">
		{#snippet children({ months, weekdays })}
			<RangeCalendar.Header data-testid="header">
				<RangeCalendar.PrevButton data-testid="prev-button" aria-label={prevLabel}
					>Prev</RangeCalendar.PrevButton
				>
				<RangeCalendar.Heading data-testid="heading" />
				<RangeCalendar.NextButton data-testid="next-button" aria-label={nextLabel}
					>Next</RangeCalendar.NextButton
				>
			</RangeCalendar.Header>
			<div>
				{#each months as month, i (i)}
					{@const m = month.value.month}
					<RangeCalendar.Grid data-testid="grid-{m}">
						<RangeCalendar.GridHead data-testid="grid-head-{m}">
							<RangeCalendar.GridRow data-testid="grid-row-{m}">
								<RangeCalendar.WeekNumberHeadCell
									data-testid="week-number-head-cell-{m}"
								/>
								{#each weekdays as day, i (i)}
									<RangeCalendar.HeadCell data-testid="weekday-{m}-{i}">
										{day}
									</RangeCalendar.HeadCell>
								{/each}
							</RangeCalendar.GridRow>
						</RangeCalendar.GridHead>
						<RangeCalendar.GridBody data-testid="grid-body-{m}">
							{#each month.weeks as weekDates, i (i)}
								<RangeCalendar.GridRow data-testid="grid-row-{m}-{i}" data-week>
									<RangeCalendar.WeekNumberCell
										week={weekDates}
										data-testid="week-number-cell-{m}-{i}"
									/>
									{#each weekDates as date, d (d)}
										<RangeCalendar.Cell
											{date}
											month={month.value}
											data-testid="cell-{date.month}-{d}"
										>
											<RangeCalendar.Day
												data-testid="date-{date.month}-{date.day}"
											>
												{date.day}
											</RangeCalendar.Day>
										</RangeCalendar.Cell>
									{/each}
								</RangeCalendar.GridRow>
							{/each}
						</RangeCalendar.GridBody>
					</RangeCalendar.Grid>
				{/each}
			</div>
		{/snippet}
	</RangeCalendar.Root>
	<button onclick={clear}>clear</button>
</main>
