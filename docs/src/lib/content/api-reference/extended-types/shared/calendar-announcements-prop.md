```ts
type CalendarAnnouncements = {
	selected?: (formatted: string, value: DateValue) => string
	selectedRange?: (start: string, end: string) => string
	cleared?: () => string
}
```
