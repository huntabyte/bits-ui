import type { Bit } from "./api-reference/index.js";

export type AgentTrait =
	| "Closed list"
	| "Auto-reveals"
	| "Per-item confirm"
	| "Modal isolation"
	| "Secret by default"
	| "Auto-secret"
	| "Portaled content";

export type AgentActionDoc = {
	name: string;
	args?: string;
	description: string;
};

export type AgentStateFieldDoc = {
	field: string;
	type: string;
	description: string;
};

export type AgentSupportSchema = {
	component: string;
	summary: string;
	traits?: AgentTrait[];
	actions: AgentActionDoc[];
	state: AgentStateFieldDoc[];
	example: string;
	notes?: string[];
};

export const agentSupportMap: Partial<Record<Bit, AgentSupportSchema>> = {
	accordion: {
		component: "accordion",
		summary:
			"Registers as an expandable item list whose collapsed panels can be revealed automatically when an agent targets nested controls.",
		traits: ["Closed list", "Auto-reveals", "Per-item confirm"],
		actions: [
			{
				name: "setValue",
				args: "value: string | string[]",
				description:
					'Sets the open item(s) by trigger label or `value`. Accepts an array when `type="multiple"`.',
			},
			{
				name: "open",
				args: "item: string",
				description: "Opens a specific accordion item by trigger label or `value`.",
			},
			{
				name: "close",
				args: "item?: string",
				description:
					"Closes the matching item, or closes all open items when called with no arguments.",
			},
			{
				name: "toggle",
				args: "item: string",
				description: "Toggles a specific accordion item open or closed.",
			},
		],
		state: [
			{
				field: "value",
				type: "string | string[]",
				description: "Currently expanded item value (or array of values in multiple mode).",
			},
			{
				field: "multiple",
				type: "true",
				description: 'Present when `type="multiple"`.',
			},
			{
				field: "items",
				type: "AgentItem[]",
				description:
					"Registered accordion items with their `value`, trigger `label`, and disabled state.",
			},
		],
		example: `await agent.act({
	steps: [
		{ ref: "Security policies", action: "open", args: ["SSO Policy"] },
		{ ref: "Enforce SSO", action: "setChecked", args: [true] },
	],
});`,
		notes: [
			'Agents can also target nested controls directly (for example `{ ref: "Enforce SSO", action: "setChecked", args: [true] }`); closed items are opened automatically unless marked with `data-agent-confirm`.',
			"Add `data-agent-confirm` to an `Accordion.Trigger` or `Accordion.Item` to require approval before opening that section.",
		],
	},
	"alert-dialog": {
		component: "alert-dialog",
		summary:
			"Registers as a modal confirmation dialog that isolates background controls while open and supports pressing inner actions directly.",
		traits: ["Modal isolation", "Per-item confirm", "Portaled content"],
		actions: [
			{
				name: "open",
				description: "Opens the alert dialog.",
			},
			{
				name: "close",
				description: "Closes the alert dialog.",
			},
			{
				name: "setOpen",
				args: "open: boolean",
				description: "Explicitly sets the dialog's `open` state.",
			},
			{
				name: "press",
				args: "label: string",
				description:
					"Opens the alert dialog if closed, checks `data-agent-confirm` on the matched action/cancel button, and presses it by whole-word label.",
			},
		],
		state: [
			{
				field: "open",
				type: "boolean",
				description: "Whether the alert dialog is currently open.",
			},
			{
				field: "text",
				type: "string[]",
				description:
					"When open, contains `AlertDialog.Title` and `AlertDialog.Description` text.",
			},
			{
				field: "buttons",
				type: "string[]",
				description:
					"When open, lists clickable action and cancel button labels inside the content.",
			},
		],
		example: `await agent.act({
	steps: [{ ref: "Delete project", action: "press", args: ["Confirm delete"] }],
});`,
		notes: [
			"Place `data-agent-confirm` on `AlertDialog.Action` so `press` peeks the dialog, closes it before awaiting `allow()`, and only executes if approved.",
			"While open, the dialog matches both its trigger label and `AlertDialog.Title`, and background controls outside the modal are disabled.",
		],
	},
	button: {
		component: "button | link",
		summary:
			"Registers as a `button` (or `link` when `href` is set) that agents can activate via `press`.",
		actions: [
			{
				name: "press",
				description:
					"Clicks the rendered `&lt;button&gt;` or `&lt;a&gt;` element unless `disabled` is `true`.",
			},
		],
		state: [
			{
				field: "href",
				type: "string",
				description: "Present when rendered as a link via the `href` prop.",
			},
		],
		example: `await agent.act({
	steps: [{ ref: "Save changes", action: "press" }],
});`,
		notes: [
			"Standalone icon-only buttons with no accessible name (and no enclosing `data-agent-row`) are omitted from snapshots. Add `aria-label` to make them discoverable.",
			'Add `data-agent-confirm="..."` to require human approval before `press` fires.',
		],
	},
	checkbox: {
		component: "checkbox",
		summary:
			'Registers as a tri-state checkbox supporting `true`, `false`, and `"indeterminate"`.',
		actions: [
			{
				name: "setChecked",
				args: 'checked: boolean | "indeterminate"',
				description: "Sets the checkbox to checked, unchecked, or indeterminate.",
			},
			{
				name: "toggle",
				description: "Toggles the checkbox between checked and unchecked.",
			},
		],
		state: [
			{
				field: "checked",
				type: 'boolean | "indeterminate"',
				description: "Current checked state of the checkbox.",
			},
			{
				field: "required",
				type: "true",
				description: "Present when `required` is `true`.",
			},
		],
		example: `await agent.act({
	steps: [{ ref: "Enable analytics", action: "setChecked", args: [true] }],
});`,
		notes: [
			"Disabled and `readonly` checkboxes are reported with `disabled: true` and `actions: []`.",
		],
	},
	collapsible: {
		component: "collapsible",
		summary:
			"Registers as a disclosure region whose collapsed contents can be revealed automatically during `act()` and `query({ closed: true })`.",
		traits: ["Auto-reveals"],
		actions: [
			{
				name: "open",
				description: "Expands the collapsible content.",
			},
			{
				name: "close",
				description: "Collapses the collapsible content.",
			},
			{
				name: "setOpen",
				args: "open: boolean",
				description: "Explicitly sets the `open` state.",
			},
			{
				name: "toggle",
				description: "Toggles the collapsible between open and closed.",
			},
		],
		state: [
			{
				field: "open",
				type: "boolean",
				description: "Whether the collapsible panel is currently open.",
			},
		],
		example: `await agent.act({
	steps: [
		{ ref: "Tax details", action: "open" },
		{ ref: "Tax ID", action: "setValue", args: ["EU-123"] },
	],
});`,
		notes: [
			'Nested controls inside a closed `Collapsible` can be targeted directly by `act()` (e.g. `"Tax details > Tax ID"`), up to 3 reveal levels deep.',
			"Triggers marked with `data-agent-confirm` are never auto-opened during reveal scans.",
		],
	},
	combobox: {
		component: "combobox",
		summary:
			"Registers as a searchable closed-list combobox that resolves visible option labels to values, accepts freeform filter text via `setQuery`, and syncs `Combobox.Input` DOM and `oninput` listeners.",
		traits: ["Closed list", "Per-item confirm", "Portaled content"],
		actions: [
			{
				name: "setValue",
				args: "value: string | string[]",
				description:
					"Selects valid option(s) from the list by visible label or `value` and syncs the input element.",
			},
			{
				name: "setQuery",
				args: "query: string",
				description:
					"Updates the search query on `Combobox.Input` and dispatches a bubbling `input` event so consumer filters react.",
			},
			{
				name: "setOpen",
				args: "open: boolean",
				description: "Opens or closes the combobox popup.",
			},
			{
				name: "clear",
				description: "Clears the selected value(s) and resets the input query.",
			},
		],
		state: [
			{
				field: "open",
				type: "boolean",
				description: "Whether the dropdown list is open.",
			},
			{
				field: "value",
				type: "string | string[]",
				description: 'Current selected value (or array when `type="multiple"`).',
			},
			{
				field: "query",
				type: "string",
				description: "Current text in `Combobox.Input`.",
			},
			{
				field: "multiple",
				type: "true",
				description: 'Present when `type="multiple"`.',
			},
			{
				field: "items",
				type: "AgentItem[]",
				description:
					"Available options from the `items` prop or mounted `Combobox.Item` nodes.",
			},
		],
		example: `await agent.act({
	steps: [
		{ ref: "Primary region", action: "setQuery", args: ["EU"] },
		{ ref: "Primary region", action: "setValue", args: ["EU Central"] },
	],
});`,
		notes: [
			"Pass the `items` prop on `Combobox.Root` so agents can inspect options with `query({ within })` even while the popup is closed.",
			"Add `data-agent-confirm` on individual `Combobox.Item` elements to gate specific selections.",
		],
	},
	command: {
		component: "command",
		summary:
			"Registers as a searchable command palette with synchronized `Command.Input` bindings and whole-word item activation.",
		traits: ["Per-item confirm"],
		actions: [
			{
				name: "setSearch",
				args: "query: string",
				description:
					"Updates the command search filter, syncs `Command.Input` `bind:value`, and dispatches an `input` event.",
			},
			{
				name: "setValue",
				args: "value: string",
				description: "Highlights a command item by its `value`.",
			},
			{
				name: "press",
				args: "label: string",
				description: "Activates a visible `Command.Item` matching `label`.",
			},
			{
				name: "clear",
				description: "Clears the search query and resets `Command.Input`.",
			},
		],
		state: [
			{
				field: "search",
				type: "string",
				description: "Current search filter text.",
			},
			{
				field: "value",
				type: "string",
				description: "Currently selected/highlighted item value.",
			},
			{
				field: "items",
				type: "AgentItem[]",
				description: "Currently visible non-disabled command items.",
			},
		],
		example: `await agent.act({
	steps: [
		{ ref: "Quick actions", action: "setSearch", args: ["deploy"] },
		{ ref: "Quick actions", action: "press", args: ["Deploy now"] },
	],
});`,
	},
	"context-menu": {
		component: "context-menu",
		summary:
			"Registers as a context menu whose items can be opened or pressed directly by label with `data-agent-confirm` enforcement.",
		traits: ["Per-item confirm", "Portaled content"],
		actions: [
			{
				name: "open",
				description: "Opens the context menu.",
			},
			{
				name: "close",
				description: "Closes the context menu.",
			},
			{
				name: "setOpen",
				args: "open: boolean",
				description: "Explicitly sets the menu's `open` state.",
			},
			{
				name: "press",
				args: "label: string",
				description:
					"Opens the menu if closed, inspects `data-agent-confirm` on the target item, and clicks it by whole-word label.",
			},
		],
		state: [
			{
				field: "open",
				type: "boolean",
				description: "Whether the context menu is open.",
			},
			{
				field: "buttons",
				type: "string[]",
				description: "When open, lists visible `ContextMenu.Item` labels.",
			},
		],
		example: `await agent.act({
	steps: [{ ref: "Canvas", action: "press", args: ["Duplicate layer"] }],
});`,
	},
	dialog: {
		component: "dialog",
		summary:
			"Registers as a modal dialog with automatic background isolation, portaled content discovery inside scoped roots, and dual trigger/title targeting.",
		traits: ["Modal isolation", "Per-item confirm", "Portaled content"],
		actions: [
			{
				name: "open",
				description: "Opens the dialog.",
			},
			{
				name: "close",
				description: "Closes the dialog.",
			},
			{
				name: "setOpen",
				args: "open: boolean",
				description: "Explicitly sets the dialog's `open` state.",
			},
			{
				name: "press",
				args: "label: string",
				description:
					"Opens the dialog if closed and presses an inner button matching `label` (enforcing `data-agent-confirm`).",
			},
		],
		state: [
			{
				field: "open",
				type: "boolean",
				description: "Whether the dialog is currently open.",
			},
			{
				field: "text",
				type: "string[]",
				description: "When open, contains `Dialog.Title` and `Dialog.Description` text.",
			},
			{
				field: "buttons",
				type: "string[]",
				description: "When open, lists clickable button labels inside `Dialog.Content`.",
			},
		],
		example: `await agent.act({
	steps: [
		{ ref: "Invite member", action: "open" },
		{ ref: "Member email", action: "setValue", args: ["ada@apollo.dev"] },
		{ ref: "Invite member", action: "press", args: ["Send invite"] },
	],
});`,
		notes: [
			"While open, the dialog can be referenced by either its `Dialog.Trigger` label or its `Dialog.Title`.",
			"Controls inside a portaled `Dialog.Content` are still discovered when `createAgent({ root })` is scoped to a container holding the trigger.",
		],
	},
	"dropdown-menu": {
		component: "dropdown-menu",
		summary:
			"Registers as an action menu supporting one-step `press`, row-scoped disambiguation via `data-agent-row`, and per-item `data-agent-confirm`.",
		traits: ["Per-item confirm", "Portaled content"],
		actions: [
			{
				name: "open",
				description: "Opens the dropdown menu.",
			},
			{
				name: "close",
				description: "Closes the dropdown menu.",
			},
			{
				name: "setOpen",
				args: "open: boolean",
				description: "Explicitly sets the menu's `open` state.",
			},
			{
				name: "press",
				args: "label: string",
				description:
					"Opens the menu if closed, checks `data-agent-confirm` on the matched `DropdownMenu.Item`, and clicks it by whole-word label.",
			},
		],
		state: [
			{
				field: "open",
				type: "boolean",
				description: "Whether the dropdown menu is currently open.",
			},
			{
				field: "buttons",
				type: "string[]",
				description: "When open, lists clickable `DropdownMenu.Item` labels.",
			},
		],
		example: `await agent.act({
	steps: [{ ref: "Jane Doe", action: "press", args: ["Promote to Admin"] }],
});`,
		notes: [
			'When rendering a menu per table or list row, add `data-agent-row` on the row element so agents can address `{ ref: "Jane Doe", action: "press", args: ["Remove"] }` directly.',
			"If a closed menu item has `data-agent-confirm`, the bridge peeks it open, closes it before awaiting `allow()`, and only clicks if approved.",
		],
	},
	input: {
		component: "input",
		summary:
			"Registers as a text input that dispatches native `input` and `change` events and automatically redacts password and payment fields.",
		traits: ["Auto-secret"],
		actions: [
			{
				name: "setValue",
				args: "value: string",
				description:
					"Updates `bind:value` and the DOM `&lt;input&gt;`, dispatching bubbling `input` and `change` events.",
			},
			{
				name: "clear",
				description:
					'Clears the input to `""` and dispatches bubbling `input` and `change` events.',
			},
		],
		state: [
			{
				field: "value",
				type: "string",
				description: 'Current value, or `"[redacted]"` when secret and non-empty.',
			},
			{
				field: "type",
				type: "string",
				description: 'Present when `type` is set to a value other than `"text"`.',
			},
			{
				field: "placeholder",
				type: "string",
				description: "Present when `placeholder` is set.",
			},
			{
				field: "required",
				type: "true",
				description: "Present when `required` is `true`.",
			},
		],
		example: `await agent.act({
	steps: [{ ref: "Project name", action: "setValue", args: ["Atlas"] }],
});`,
		notes: [
			'Automatically marked `secret: true` when `type="password"` or `autocomplete` includes `current-password`, `new-password`, `one-time-code`, or any `cc-*` token.',
		],
	},
	menubar: {
		component: "menubar",
		summary:
			"Registers each `Menubar.Menu` as an actionable menu supporting whole-word `press` and per-item `data-agent-confirm`.",
		traits: ["Per-item confirm", "Portaled content"],
		actions: [
			{
				name: "open",
				description: "Opens the menubar menu.",
			},
			{
				name: "close",
				description: "Closes the menubar menu.",
			},
			{
				name: "setOpen",
				args: "open: boolean",
				description: "Explicitly sets the menu's `open` state.",
			},
			{
				name: "press",
				args: "label: string",
				description:
					"Opens the menu if closed, checks `data-agent-confirm`, and clicks the matched `Menubar.Item`.",
			},
		],
		state: [
			{
				field: "open",
				type: "boolean",
				description: "Whether the menu is currently open.",
			},
			{
				field: "buttons",
				type: "string[]",
				description: "When open, lists clickable `Menubar.Item` labels.",
			},
		],
		example: `await agent.act({
	steps: [{ ref: "File", action: "press", args: ["Export CSV"] }],
});`,
	},
	pagination: {
		component: "pagination",
		summary:
			"Registers as a paginated navigation control with validated page jumps and previous/next stepping.",
		actions: [
			{
				name: "setPage",
				args: "page: number",
				description:
					"Jumps to a 1-indexed page number. Throws if not an integer between `1` and `pageCount`.",
			},
			{
				name: "next",
				description: "Advances to the next page (clamped at `pageCount`).",
			},
			{
				name: "previous",
				description: "Moves to the previous page (clamped at `1`).",
			},
		],
		state: [
			{
				field: "page",
				type: "number",
				description: "Current 1-indexed page number.",
			},
			{
				field: "pageCount",
				type: "number",
				description: "Total number of available pages.",
			},
		],
		example: `await agent.act({
	steps: [{ ref: "Pagination", action: "setPage", args: [3] }],
});`,
	},
	"pin-input": {
		component: "pin-input",
		summary:
			"Registers as a secret-by-default code input that always redacts non-empty values and validates against `pattern`.",
		traits: ["Secret by default"],
		actions: [
			{
				name: "setValue",
				args: "value: string",
				description:
					"Sets the PIN value (clamped to `maxlength`). Throws if the value fails the component's `pattern`.",
			},
			{
				name: "clear",
				description: 'Clears the PIN value to `""`.',
			},
		],
		state: [
			{
				field: "value",
				type: '"" | "[redacted]"',
				description: 'Always redacted as `"[redacted]"` when non-empty.',
			},
			{
				field: "maxLength",
				type: "number",
				description: "Maximum number of characters accepted by the PIN input.",
			},
		],
		example: `await agent.act({
	steps: [{ ref: "Verification PIN", action: "setValue", args: ["9876"] }],
});`,
		notes: [
			"Because `PinInput` is secret by default, `expect` assertions on its value are always refused.",
		],
	},
	popover: {
		component: "popover",
		summary:
			"Registers as a non-modal popover whose portaled controls are discovered when open and whose inner buttons can be pressed directly.",
		traits: ["Per-item confirm", "Portaled content"],
		actions: [
			{
				name: "open",
				description: "Opens the popover.",
			},
			{
				name: "close",
				description: "Closes the popover.",
			},
			{
				name: "setOpen",
				args: "open: boolean",
				description: "Explicitly sets the popover's `open` state.",
			},
			{
				name: "press",
				args: "label: string",
				description:
					"Opens the popover if closed and clicks an inner button matching `label`.",
			},
		],
		state: [
			{
				field: "open",
				type: "boolean",
				description: "Whether the popover is currently open.",
			},
			{
				field: "buttons",
				type: "string[]",
				description: "When open, lists clickable button labels inside `Popover.Content`.",
			},
		],
		example: `await agent.act({
	steps: [
		{ ref: "Share settings", action: "open" },
		{ ref: "Public link", action: "setChecked", args: [true] },
	],
});`,
	},
	"radio-group": {
		component: "radio-group",
		summary:
			"Registers as a closed option group resolving visible radio labels to values with per-item `data-agent-confirm` support.",
		traits: ["Closed list", "Per-item confirm"],
		actions: [
			{
				name: "setValue",
				args: "value: string",
				description:
					"Selects a radio option by its associated `&lt;label&gt;` text or `value`.",
			},
		],
		state: [
			{
				field: "value",
				type: "string",
				description: "Value of the currently selected `RadioGroup.Item`.",
			},
			{
				field: "required",
				type: "true",
				description: "Present when `required` is `true`.",
			},
			{
				field: "items",
				type: "AgentItem[]",
				description:
					"Radio options with their `value`, accessible `label`, and disabled state.",
			},
		],
		example: `await agent.act({
	steps: [{ ref: "Environment tier", action: "setValue", args: ["Enterprise"] }],
});`,
		notes: [
			'Item labels are extracted from `aria-label`, matching `&lt;label for="..."&gt;`, enclosing `&lt;label&gt;`, or item text, automatically stripping any `data-agent-hidden` badges.',
		],
	},
	"rating-group": {
		component: "rating-group",
		summary:
			"Registers as a numeric rating control that clamps values to `[min, max]` and snaps to whole or half steps according to `allowHalf`.",
		actions: [
			{
				name: "setValue",
				args: "value: number",
				description:
					"Sets the rating, clamping to `[min, max]` and snapping to `0.5` increments when `allowHalf` is `true` or whole integers otherwise.",
			},
			{
				name: "clear",
				description: "Resets the rating to `min`.",
			},
		],
		state: [
			{
				field: "value",
				type: "number",
				description: "Current numeric rating.",
			},
			{
				field: "min",
				type: "number",
				description: "Minimum allowed rating.",
			},
			{
				field: "max",
				type: "number",
				description: "Maximum allowed rating.",
			},
			{
				field: "step",
				type: "0.5 | 1",
				description: "Step increment (`0.5` when `allowHalf` is `true`, otherwise `1`).",
			},
		],
		example: `await agent.act({
	steps: [{ ref: "Satisfaction", action: "setValue", args: [4.5] }],
});`,
	},
	select: {
		component: "select",
		summary:
			"Registers as a closed option list that resolves human labels to values, preserves `Select.Value` labels after auto-closing, and enforces per-option `data-agent-confirm`.",
		traits: ["Closed list", "Per-item confirm", "Portaled content"],
		actions: [
			{
				name: "setValue",
				args: "value: string | string[]",
				description:
					'Selects option(s) by visible label or `value`. Accepts an array when `type="multiple"`.',
			},
			{
				name: "setOpen",
				args: "open: boolean",
				description: "Opens or closes the select dropdown.",
			},
			{
				name: "clear",
				description: 'Clears the selection to `""` (or `[]` in multiple mode).',
			},
		],
		state: [
			{
				field: "open",
				type: "boolean",
				description: "Whether the dropdown is open.",
			},
			{
				field: "value",
				type: "string | string[]",
				description: 'Selected value (or array when `type="multiple"`).',
			},
			{
				field: "multiple",
				type: "true",
				description: 'Present when `type="multiple"`.',
			},
			{
				field: "items",
				type: "AgentItem[]",
				description: "Available options from `items` prop or mounted `Select.Item` nodes.",
			},
		],
		example: `await agent.act({
	steps: [{ ref: "Deployment region", action: "setValue", args: ["EU Central"] }],
});`,
		notes: [
			"Passing the `items` prop on `Select.Root` lets `snapshot()` and `query({ within })` inspect options without opening the dropdown. Without `items`, `act()` peeks open automatically to resolve labels and enforce `data-agent-confirm`.",
			"Add `data-agent-confirm` on individual `Select.Item` components to gate specific options while leaving other options unrestricted.",
		],
	},
	slider: {
		component: "slider",
		summary:
			"Registers as a numeric range control supporting single and multi-thumb values, step snapping, and `onValueCommit` callbacks.",
		actions: [
			{
				name: "setValue",
				args: "value: number | number[]",
				description:
					'Sets the slider value (or array matching the thumb count when `type="multiple"`), clamped to `[min, max]` and snapped to valid steps.',
			},
			{
				name: "increment",
				description: "Moves a single-thumb slider up by one step (single mode only).",
			},
			{
				name: "decrement",
				description: "Moves a single-thumb slider down by one step (single mode only).",
			},
		],
		state: [
			{
				field: "value",
				type: "number | number[]",
				description: "Current thumb value (or array of thumb values in multiple mode).",
			},
			{
				field: "min",
				type: "number",
				description: "Minimum slider value.",
			},
			{
				field: "max",
				type: "number",
				description: "Maximum slider value.",
			},
			{
				field: "step",
				type: "number | number[]",
				description: "Configured step interval or custom steps array.",
			},
			{
				field: "multiple",
				type: "true",
				description: 'Present when `type="multiple"`.',
			},
		],
		example: `await agent.act({
	steps: [
		{ ref: "Concurrency limit", action: "setValue", args: [12] },
		{ ref: "Price range", action: "setValue", args: [[20, 80]] },
	],
});`,
		notes: [
			'For `type="multiple"`, `setValue` rejects arrays whose length does not match the current thumb count.',
		],
	},
	switch: {
		component: "switch",
		summary: "Registers as a boolean switch control supporting `setChecked` and `toggle`.",
		actions: [
			{
				name: "setChecked",
				args: "checked: boolean",
				description: "Explicitly turns the switch on or off.",
			},
			{
				name: "toggle",
				description: "Inverts the switch's `checked` state.",
			},
		],
		state: [
			{
				field: "checked",
				type: "boolean",
				description: "Whether the switch is currently on.",
			},
			{
				field: "required",
				type: "true",
				description: "Present when `required` is `true`.",
			},
		],
		example: `await agent.act({
	steps: [{ ref: "Auto deploy", action: "setChecked", args: [true] }],
});`,
	},
	tabs: {
		component: "tabs",
		summary:
			"Registers as a closed tab list whose inactive panels are revealed automatically during `act()` and `query({ closed: true })`.",
		traits: ["Closed list", "Auto-reveals", "Per-item confirm"],
		actions: [
			{
				name: "setValue",
				args: "tab: string",
				description: "Activates a tab by its `Tabs.Trigger` label or `value`.",
			},
		],
		state: [
			{
				field: "value",
				type: "string",
				description: "Value of the currently active tab.",
			},
			{
				field: "items",
				type: "AgentItem[]",
				description:
					"Available tabs with their `value`, trigger `label`, and disabled state.",
			},
		],
		example: `await agent.act({
	steps: [
		{ ref: "Settings tabs", action: "setValue", args: ["Billing"] },
		{ ref: "Auto renew", action: "setChecked", args: [false] },
	],
});`,
		notes: [
			'Agents can jump straight to a control inside an inactive tab (e.g. `{ ref: "Billing > Auto renew", action: "setChecked", args: [false] }`); `act()` switches tabs automatically unless the target `Tabs.Trigger` has `data-agent-confirm`.',
		],
	},
	textarea: {
		component: "textarea",
		summary:
			"Registers as a multi-line text field that updates `bind:value` and dispatches bubbling native `input` and `change` events.",
		actions: [
			{
				name: "setValue",
				args: "value: string",
				description:
					"Updates `bind:value` and the DOM `&lt;textarea&gt;`, dispatching bubbling `input` and `change` events.",
			},
			{
				name: "clear",
				description:
					'Clears the textarea to `""` and dispatches bubbling `input` and `change` events.',
			},
		],
		state: [
			{
				field: "value",
				type: "string",
				description:
					'Current text content (or `"[redacted]"` when marked with `data-agent-secret`).',
			},
			{
				field: "placeholder",
				type: "string",
				description: "Present when `placeholder` is set.",
			},
			{
				field: "required",
				type: "true",
				description: "Present when `required` is `true`.",
			},
		],
		example: `await agent.act({
	steps: [{ ref: "Release notes", action: "setValue", args: ["Added WebMCP support"] }],
});`,
	},
	toggle: {
		component: "toggle",
		summary: "Registers as a two-state toggle button supporting `setPressed` and `toggle`.",
		actions: [
			{
				name: "setPressed",
				args: "pressed: boolean",
				description: "Explicitly sets the toggle's `pressed` state.",
			},
			{
				name: "toggle",
				description: "Inverts the toggle's `pressed` state.",
			},
		],
		state: [
			{
				field: "pressed",
				type: "boolean",
				description: "Whether the toggle button is pressed.",
			},
		],
		example: `await agent.act({
	steps: [{ ref: "Bold", action: "setPressed", args: [true] }],
});`,
	},
	"toggle-group": {
		component: "toggle-group",
		summary:
			"Registers as a closed option group supporting single and multiple pressed items with per-item `data-agent-confirm`.",
		traits: ["Closed list", "Per-item confirm"],
		actions: [
			{
				name: "setValue",
				args: "value: string | string[]",
				description:
					'Sets the pressed item(s) by visible label or `value`. Accepts an array when `type="multiple"`.',
			},
			{
				name: "toggle",
				args: "item: string",
				description: "Toggles a single item on or off by label or `value`.",
			},
			{
				name: "clear",
				description: 'Unpresses all items (`""` in single mode, `[]` in multiple mode).',
			},
		],
		state: [
			{
				field: "value",
				type: "string | string[]",
				description: 'Currently pressed value (or array when `type="multiple"`).',
			},
			{
				field: "multiple",
				type: "true",
				description: 'Present when `type="multiple"`.',
			},
			{
				field: "items",
				type: "AgentItem[]",
				description: "Toggle items with their `value`, label, and disabled state.",
			},
		],
		example: `await agent.act({
	steps: [{ ref: "Text formatting", action: "setValue", args: [["Bold", "Italic"]] }],
});`,
	},
};

export function getAgentSupport(bit: Bit): AgentSupportSchema | undefined {
	return agentSupportMap[bit];
}
