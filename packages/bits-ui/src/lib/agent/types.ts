import type {
	BitAgentDescriptor,
	BitAgentItem,
	BitAgentPressTarget,
	BitAgentReveal,
} from "#lib/internal/agent-hook.js";

export type { BitAgentDescriptor, BitAgentItem, BitAgentPressTarget, BitAgentReveal };

export interface AgentItem {
	value: string;
	label: string;
	disabled?: boolean;
}

/**
 * One interactive component as exposed to an AI agent via `snapshot()` or `query()`.
 */
export interface AgentComponent {
	/** Stable ref while mounted (e.g. `"c1"`). Accepted by `act()` and `query({ within })`. */
	ref: string;
	/** Component kind, e.g. `"select"`, `"checkbox"`, `"dialog"`, `"input"`, `"tabs"`. */
	component: string;
	/** Accessible name resolved from labels, ARIA attributes, or visible text. */
	label?: string;
	/** Contextual row text (e.g. sibling text in a table row or list item). */
	row?: string;
	/** Enclosing labelled section/landmark path, e.g. `"Billing > Tax Details"`. */
	section?: string;
	/** Selectable items when the list is small (<= 10 items). Use `query({ within })` for more. */
	items?: AgentItem[];
	/** Count of omitted items when a list exceeds the inline snapshot cap. */
	more?: number;
	/** Text displayed by an overlay (such as dialog title and description). */
	text?: string[];
	/** Actionable button labels inside an open overlay (dialog, popover, menu). */
	buttons?: string[];
	/** Human confirmation message from `data-agent-confirm`. */
	confirm?: string;
	/** True when disabled, read-only, or inside an `inert` subtree. */
	disabled?: boolean;
	/** True when this container can reveal hidden components behind closed tabs/sections. */
	reveals?: boolean;
	/** True when the component's value is redacted (`data-agent-secret` or sensitive control). */
	secret?: boolean;
	/** Action names currently callable on this component. Empty when disabled. */
	actions: string[];
	/** Dynamic component state keys (`value`, `checked`, `open`, `pressed`, `min`, `max`, etc.). */
	[state: string]: unknown;
}

/**
 * A single step passed to `agent.act({ steps })`.
 */
export interface AgentStep {
	/** Component ref (`"c1"`), accessible label (`"Region"`), section path (`"Billing > Auto renew"`), row text (`"Jane Doe"`), or kind (`"dialog"`). */
	ref: string;
	/** Action to execute (e.g. `"setValue"`, `"setChecked"`, `"setOpen"`, `"press"`, `"clear"`, `"expect"`). */
	action: string;
	/** Arguments for the action. */
	args?: unknown[];
}

/**
 * A resolved step passed to `allow(step, { signal })` before execution.
 */
export interface AgentAction {
	ref: string;
	component: string;
	label?: string;
	row?: string;
	section?: string;
	action: string;
	args: unknown[];
	/** Confirmation message(s) from `data-agent-confirm`, if any element touched is marked. */
	confirm?: string;
}

/**
 * Outcome of one step inside an `act()` call.
 */
export interface AgentStepResult {
	ref: string;
	component: string;
	label?: string;
	action: string;
	ok: boolean;
	value?: unknown;
	/** Optional informational note (e.g. when a `set*` step targeted the value already held). */
	note?: string;
	error?: string;
}

/**
 * Aggregate result returned by `agent.act()`.
 */
export interface AgentActResult {
	ok: boolean;
	results: AgentStepResult[];
	error?: string;
	/** Snapshot of current stateful values across visible components after the batch runs. */
	state: Record<string, unknown>;
}

/**
 * Input accepted by `agent.query()`.
 */
export interface AgentQueryInput {
	/** Whole-word case-insensitive search across component labels, rows, sections, and items. */
	text?: string;
	/** Ref or label of a list/select/tabs/accordion component to inspect items within. */
	within?: string;
	/** Filter by component kind, e.g. `"select"`, `"input"`, `"dialog"`. */
	kind?: string;
	/** When true, temporarily inspects closed tabs, accordions, and collapsibles. */
	closed?: boolean;
	/** Pagination offset when reading items via `within` (page size: 50). */
	from?: number;
}

/**
 * Result returned by `agent.query()`.
 */
export interface AgentQueryResult {
	components?: AgentComponent[];
	within?: {
		ref: string;
		component: string;
		label?: string;
		items: AgentItem[];
		total: number;
		from: number;
		more: number;
		note?: string;
	};
	error?: string;
}

/**
 * Permission callback run before every mutating or revealing agent step.
 */
export type AgentAllowFn = (
	step: AgentAction,
	context: { signal: AbortSignal }
) => boolean | Promise<boolean>;

/**
 * Customizable HTML attribute names inspected by the agent bridge.
 */
export interface AgentAttributeMap {
	/** Attribute requiring human approval before execution. Default: `"data-agent-confirm"`. */
	confirm: string;
	/** Attribute hiding subtrees from discovery and accessible naming. Default: `"data-agent-hidden"`. */
	hidden: string;
	/** Attribute redacting values and blocking `expect()`. Default: `"data-agent-secret"`. */
	secret: string;
	/** Attribute providing contextual row text on table/list rows. Default: `"data-agent-row"`. */
	row: string;
	/** Attribute providing explicit section path context. Default: `"data-agent-section"`. */
	section: string;
}

/**
 * Lifecycle event emitted by `onAction` during `act()` execution.
 */
export interface AgentActionEvent {
	phase: "before" | "after" | "error";
	action: AgentAction;
	/** Primary DOM element of the resolved target component. */
	element?: HTMLElement;
	/** Step result when `phase === "after"`. */
	result?: AgentStepResult;
	/** Error message when `phase === "error"`. */
	error?: string;
}

export type AgentToolName = "snapshot" | "query" | "act";

export type AgentToolCallSource = "agent" | "webmcp";

/**
 * Lifecycle event emitted by `onToolCall` whenever `snapshot`, `query`, or `act` is invoked.
 */
export interface AgentToolCallEvent {
	phase: "start" | "end" | "error";
	tool: AgentToolName;
	/** `"agent"` for direct calls on the bridge, or `"webmcp"` for calls through `registerTools()`. */
	source: AgentToolCallSource;
	/** Input passed to the tool, if any. */
	input?: unknown;
	/** Aborts an in-flight `act` or `query` call (for example from a user "Stop" button). */
	abort: () => void;
	/** Error message when `phase === "error"`. */
	error?: string;
}

/**
 * Options for `createAgent()`.
 */
export interface CreateAgentOptions {
	/** Optional root element or getter to scope discovery (defaults to `document`). */
	root?: Element | Document | (() => Element | Document | null | undefined);
	/** Permission callback deciding whether each step may run. */
	allow?: AgentAllowFn;
	/** Whether to also discover native HTML controls (`<input>`, `<textarea>`, `<select>`, `<button>`). Default: `true`. */
	includeNative?: boolean;
	/** Maximum components returned in `snapshot()` before truncating with a `more` entry. Default: `100`. */
	snapshotLimit?: number;
	/** Timeout in ms for async `allow` callbacks before aborting. Default: `300_000`. */
	timeout?: number;
	/** Whether `act()` may automatically reveal closed `Tabs`, `Collapsible`, and `Accordion` containers. Default: `true`. */
	reveal?: boolean;
	/** Override any of the `data-agent-*` HTML attribute names inspected by this bridge. */
	attributes?: Partial<AgentAttributeMap>;
	/** Optional transform/filter applied to `snapshot()` results before returning them. */
	transformSnapshot?: (components: AgentComponent[]) => AgentComponent[];
	/** Optional lifecycle hook invoked before/after each step executes or errors. */
	onAction?: (event: AgentActionEvent) => void;
	/** Optional lifecycle hook invoked when `snapshot`, `query`, or `act` starts, ends, or errors. */
	onToolCall?: (event: AgentToolCallEvent) => void;
}

/**
 * Options for `registerTools()` (WebMCP).
 */
export interface RegisterToolsOptions {
	/** Permission callback for browser-native agents. Required unless registering read-only `tools: ["snapshot"]`. Runs after `createAgent`'s `allow`. */
	allow?: AgentAllowFn;
	/** Optional prefix for registered WebMCP tool names (e.g. `"app_"`). */
	prefix?: string;
	/** Subset of tools to register. Default: `["snapshot", "query", "act"]`. */
	tools?: AgentToolName[];
	/** Override individual registered tool names (takes precedence over `prefix`). */
	names?: Partial<Record<AgentToolName, string>>;
	/** Override tool descriptions per tool. */
	descriptions?: Partial<Record<AgentToolName, string>>;
	/** Optional custom WebMCP `modelContext` transport (defaults to `document.modelContext`). */
	modelContext?: WebMCPModelContext;
	/** Optional document target (defaults to `globalThis.document`). */
	document?: Document;
	/** Optional lifecycle hook invoked when a registered WebMCP tool starts, ends, or errors. */
	onToolCall?: (event: AgentToolCallEvent) => void;
}

/**
 * JSON Schema tool definition compatible with WebMCP and LLM tool APIs.
 */
export interface AgentToolDefinition {
	name: "act" | "query" | "snapshot";
	title: string;
	description: string;
	inputSchema: Record<string, unknown>;
	annotations: {
		readOnlyHint: boolean;
		untrustedContentHint: boolean;
		consequentialHint: boolean;
	};
}

/**
 * Minimal structural typing for the browser WebMCP `document.modelContext` API.
 */
export interface WebMCPToolRegistration {
	name: string;
	title?: string;
	description: string;
	inputSchema: Record<string, unknown>;
	annotations?: {
		readOnlyHint?: boolean;
		untrustedContentHint?: boolean;
		consequentialHint?: boolean;
		destructiveHint?: boolean;
		idempotentHint?: boolean;
	};
	execute: (input: unknown, context?: { signal?: AbortSignal }) => unknown | Promise<unknown>;
}

export interface WebMCPModelContext {
	registerTool: (
		tool: WebMCPToolRegistration,
		options?: { signal?: AbortSignal }
	) => Promise<void> | void;
	unregisterTool?: (name: string) => Promise<void> | void;
	executeTool?: (
		name: string,
		input?: unknown,
		options?: { signal?: AbortSignal }
	) => Promise<unknown>;
}

/**
 * Minimal structural interface for any agent bridge that can be merged with `composeAgents()`.
 * Compatible with `bits-ui/experimental/agent`, `@ui-sdk/*` agent bridges, or custom adapters.
 */
export interface ComposableAgent {
	snapshot: () => AgentComponent[];
	query?: (
		input?: AgentQueryInput
	) => Promise<AgentQueryResult | AgentComponent[]> | AgentQueryResult | AgentComponent[];
	act: (
		input: { steps: AgentStep[] },
		options?: { signal?: AbortSignal }
	) =>
		| Promise<
				| AgentActResult
				| {
						ok: boolean;
						steps?: unknown[];
						results?: AgentStepResult[];
						error?: string | { step?: number; message?: string };
				  }
		  >
		| AgentActResult
		| {
				ok: boolean;
				steps?: unknown[];
				results?: AgentStepResult[];
				error?: string | { step?: number; message?: string };
		  };
}

/**
 * Options for `composeAgents()`.
 */
export interface ComposeAgentsOptions {
	/** Optional permission gate applied across all composed child agents. */
	allow?: AgentAllowFn;
	/** Timeout in ms for async `allow` callbacks on external child agents. Default: `300_000`. */
	timeout?: number;
	/** Optional lifecycle hook invoked when `snapshot`, `query`, or `act` starts, ends, or errors. */
	onToolCall?: (event: AgentToolCallEvent) => void;
}

/**
 * The Bits UI agent bridge returned by `createAgent()` or `composeAgents()`.
 */
export interface BitsAgent {
	/** Lists visible components on the page with their refs, labels, state, and actions. */
	snapshot: () => AgentComponent[];
	/** Searches components or paginates a list's items without dumping the entire page. */
	query: (input?: AgentQueryInput) => Promise<AgentQueryResult>;
	/** Executes an ordered batch of steps against components by ref, label, section, or row. */
	act: (
		input: { steps: AgentStep[] },
		options?: { signal?: AbortSignal }
	) => Promise<AgentActResult>;
	/** JSON Schema definitions for `act`, `query`, and `snapshot`. */
	readonly tools: readonly AgentToolDefinition[];
}
