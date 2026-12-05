import type {
	AgentQueryInput,
	BitAgentDescriptor,
	ComposeAgentsOptions,
	CreateAgentOptions,
	RegisterToolsOptions,
} from "bits-ui/experimental/agent";
import type { PropObj } from "#lib/types/index.js";
import {
	defineBooleanProp,
	defineNumberProp,
	defineSimplePropSchema,
	defineStringProp,
} from "../utils.js";

export const createAgentOptionsProps: PropObj<CreateAgentOptions> = {
	root: defineSimplePropSchema({
		type: "Document | Element | (() => Document | Element | null | undefined)",
		default: "document",
		description:
			"Limits discovery to a container. Portaled Bits UI overlays (`Dialog`, `AlertDialog`, `Popover`, `Select`, `Combobox`) whose trigger lives in `root` are included automatically.",
	}),
	includeNative: defineBooleanProp({
		default: true,
		description:
			"Also discovers native `&lt;input&gt;`, `&lt;textarea&gt;`, `&lt;select&gt;`, `&lt;button&gt;`, and `&lt;a&gt;` elements not already owned by a Bits UI primitive.",
	}),
	snapshotLimit: defineNumberProp({
		default: 100,
		description:
			"Maximum components returned by `snapshot()`. Use `query()` to filter larger pages.",
	}),
	allow: defineSimplePropSchema({
		type: "AgentAllowFn",
		description: "Permission callback run before every mutating or revealing step.",
	}),
	timeout: defineNumberProp({
		default: 300000,
		description: "Milliseconds before an async `allow()` prompt aborts via `AbortSignal`.",
	}),
	reveal: defineBooleanProp({
		default: true,
		description:
			"Whether `act()` may automatically open closed `Tabs`, `Collapsible`, and `Accordion` containers to reach hidden targets.",
	}),
	attributes: defineSimplePropSchema({
		type: "Partial<AgentAttributeMap>",
		default: "data-agent-*",
		description:
			"Override any of the HTML attribute names (`confirm`, `hidden`, `secret`, `row`, `section`) inspected by this bridge.",
	}),
	transformSnapshot: defineSimplePropSchema({
		type: "(components: AgentComponent[]) => AgentComponent[]",
		description:
			"Filter or reshape `snapshot()` entries for presentation before they are returned. For security redaction or hiding across `query()` and `act()`, use `data-agent-secret` or `data-agent-hidden`.",
	}),
	onAction: defineSimplePropSchema({
		type: "(event: AgentActionEvent) => void",
		description:
			'Lifecycle hook called on `"before"`, `"after"`, and `"error"` for each executed step (receives the resolved `action` and primary DOM `element`).',
	}),
	onToolCall: defineSimplePropSchema({
		type: "(event: AgentToolCallEvent) => void",
		description:
			'Lifecycle hook called on `"start"`, `"end"`, and `"error"` whenever `snapshot`, `query`, or `act` is invoked (both direct calls and WebMCP calls). Includes `source` (`"agent"` or `"webmcp"`) and an `abort()` function to cancel in-flight calls.',
	}),
};

export const agentQueryInputProps: PropObj<AgentQueryInput> = {
	text: defineStringProp({
		description:
			"Case- and accent-insensitive whole-word search across labels, sections, rows, items, and buttons.",
	}),
	kind: defineStringProp({
		description: 'Filter by component kind (e.g. `"select"`, `"switch"`, `"dialog"`).',
	}),
	within: defineStringProp({
		description:
			"Paginate all items of a `Select`, `Combobox`, `RadioGroup`, `Tabs`, or `Accordion` (50 items per page).",
	}),
	closed: defineBooleanProp({
		default: false,
		description:
			"Temporarily inspect closed `Tabs`, `Collapsible`, and `Accordion` panels, then restore them.",
	}),
	from: defineNumberProp({
		default: 0,
		description: "Pagination offset when reading items via `within`.",
	}),
};

export const composeAgentsOptionsProps: PropObj<ComposeAgentsOptions> = {
	allow: defineSimplePropSchema({
		type: "AgentAllowFn",
		description:
			"Optional top-level permission gate applied across all composed child bridges.",
	}),
	timeout: defineNumberProp({
		default: 300000,
		description:
			"Milliseconds before an async `allow()` prompt on an external child bridge aborts.",
	}),
	onToolCall: defineSimplePropSchema({
		type: "(event: AgentToolCallEvent) => void",
		description:
			'Lifecycle hook called on `"start"`, `"end"`, and `"error"` whenever `snapshot`, `query`, or `act` runs on the composed bridge.',
	}),
};

export const registerToolsOptionsProps: PropObj<RegisterToolsOptions> = {
	allow: defineSimplePropSchema({
		type: "AgentAllowFn",
		description:
			'Required whenever `"act"` or `"query"` is registered. May be omitted only for read-only `tools: ["snapshot"]`.',
	}),
	prefix: defineStringProp({
		default: '""',
		description:
			'Optional tool name prefix (e.g. `"bits_"` registers `"bits_snapshot"`, `"bits_act"`, and `"bits_query"`).',
	}),
	tools: defineSimplePropSchema({
		type: "AgentToolName[]",
		default: '["snapshot", "query", "act"]',
		description: 'Subset of tools to register (e.g. `["snapshot"]` for read-only inspection).',
	}),
	names: defineSimplePropSchema({
		type: "Partial<Record<AgentToolName, string>>",
		description: "Override individual registered tool names independently of `prefix`.",
	}),
	descriptions: defineSimplePropSchema({
		type: "Partial<Record<AgentToolName, string>>",
		description: "Override the tool descriptions exposed to models.",
	}),
	modelContext: defineSimplePropSchema({
		type: "WebMCPModelContext",
		description:
			"Custom or polyfilled WebMCP `modelContext` transport instead of `navigator.modelContext` / `document.modelContext`.",
	}),
	document: defineSimplePropSchema({
		type: "Document",
		default: "document",
		description: "Target document used when resolving the default `modelContext`.",
	}),
	onToolCall: defineSimplePropSchema({
		type: "(event: AgentToolCallEvent) => void",
		description:
			'Lifecycle hook called on `"start"`, `"end"`, and `"error"` whenever a registered WebMCP tool is invoked. Includes `abort()` to cancel in-flight `act` or `query` calls.',
	}),
};

export const agentToolsProps: PropObj<Record<"snapshot" | "query" | "act", unknown>> = {
	snapshot: defineSimplePropSchema({
		type: "readOnlyHint: true",
		description:
			"`untrustedContentHint: true`, `consequentialHint: false`. Returns visible controls in document order.",
	}),
	query: defineSimplePropSchema({
		type: "readOnlyHint: false",
		description:
			"`untrustedContentHint: true`, `consequentialHint: false`. Searches controls, paginates `within`, or peeks `closed: true` containers.",
	}),
	act: defineSimplePropSchema({
		type: "readOnlyHint: false",
		description:
			"`untrustedContentHint: true`, `consequentialHint: true`. Executes an ordered batch of UI steps.",
	}),
};

export const bitAgentDescriptorProps: PropObj<BitAgentDescriptor> = {
	component: defineSimplePropSchema({
		type: "string | (() => string)",
		required: true,
		description: "Component kind reported in `snapshot()`.",
	}),
	getElements: defineSimplePropSchema({
		type: "() => (HTMLElement | null | undefined)[]",
		required: true,
		description:
			"Bound DOM elements used for visibility, accessible naming, `data-agent-*` lookup, and document order.",
	}),
	getState: defineSimplePropSchema({
		type: "() => Record<string, unknown>",
		required: true,
		description: "Serializable state merged into the snapshot entry.",
	}),
	actions: defineSimplePropSchema({
		type: "Record<string, (...args: unknown[]) => unknown>",
		required: true,
		description: "Callable actions exposed to `act()`.",
	}),
	isDisabled: defineSimplePropSchema({
		type: "() => boolean",
		description: "Optional disabled or read-only check.",
	}),
	secret: defineSimplePropSchema({
		type: "boolean | (() => boolean)",
		default: false,
		description: 'Redacts non-empty values to `"[redacted]"` and blocks `expect()`.',
	}),
	closed: defineBooleanProp({
		default: false,
		description: "When `true`, `act()` validates option values strictly against `getItems()`.",
	}),
	getItems: defineSimplePropSchema({
		type: "() => BitAgentItem[]",
		description:
			"Returns `{ value, label?, disabled?, element?, labelElement? }`. Including `element` enables automatic label derivation and per-option `data-agent-confirm`.",
	}),
	pressTarget: defineSimplePropSchema({
		type: "BitAgentPressTarget",
		description:
			"Declarative press target for overlays, menus, and command lists: `{ getContainer, selector?, exposeButtons?, open? }`. Resolves, checks `data-agent-confirm`, and re-verifies the target element before clicking.",
	}),
	getButtons: defineSimplePropSchema({
		type: "() => string[]",
		description:
			"Optional custom button labels inside an open overlay (when not using `pressTarget.exposeButtons`).",
	}),
	getText: defineSimplePropSchema({
		type: "() => (string | Element | null | undefined)[]",
		description:
			"Title and description strings or elements for an open dialog (elements are read with `data-agent-hidden` stripped).",
	}),
	actionNames: defineSimplePropSchema({
		type: "() => string[]",
		description: "Optional override for the action names advertised in `snapshot()`.",
	}),
	isShown: defineSimplePropSchema({
		type: "() => boolean",
		description: "Optional predicate to omit a component from `snapshot()` while not relevant.",
	}),
	reveals: defineBooleanProp({
		default: false,
		description:
			"Marks this container as hiding nested controls that `act()` and `query({ closed: true })` can reveal.",
	}),
	reveal: defineSimplePropSchema({
		type: "BitAgentReveal",
		description:
			"Reveal controller (`{ getCandidates, save, open, restore }`) paired with `reveals: true`.",
	}),
};
