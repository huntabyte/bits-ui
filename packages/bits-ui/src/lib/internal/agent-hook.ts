import { onDestroyEffect } from "svelte-toolbelt";

export interface BitAgentItem {
	value: string;
	/** Explicit item label. When omitted, `bits-ui/experimental/agent` derives it from `labelElement` or `element`. */
	label?: string;
	disabled?: boolean;
	/** Optional backing DOM element (used for label extraction and `data-agent-confirm` checks; stripped from snapshots). */
	element?: HTMLElement | null;
	/** Optional separate DOM element carrying the visible label (e.g. a `<label for="...">` paired with a radio item). */
	labelElement?: Element | null;
}

export interface BitAgentReveal {
	/** Returns all candidate keys/items that can be revealed. */
	getCandidates: () => { key: string; label?: string; element?: HTMLElement | null }[];
	/** Captures current open/active state so it can be restored if target wasn't found. */
	save: () => unknown;
	/** Opens/activates a specific candidate. */
	open: (key: string) => void;
	/** Restores previously saved state. */
	restore: (saved: unknown) => void;
}

export interface BitAgentPressTarget {
	/** Container element holding clickable children (buttons, menu items, command items). */
	getContainer: () => HTMLElement | null | undefined;
	/** Optional CSS selector for clickable children (defaults to buttons and menu items). */
	selector?: string;
	/** When true, discovered child labels are exposed as `buttons` in snapshots while open. */
	exposeButtons?: boolean;
	/** Optional callback to open a closed overlay before pressing a child item. */
	open?: () => void;
}

export interface BitAgentDescriptor {
	/** Component kind reported to agents, e.g. `"select"`, `"checkbox"`, `"dialog"`. */
	component: string | (() => string);
	/** Bound DOM elements belonging to this component (primary/trigger element first). */
	getElements: () => (HTMLElement | null | undefined)[];
	/** Current public state snapshot (e.g. `{ value, open, checked, min, max }`). */
	getState: () => Record<string, unknown>;
	/** Whether the component is currently disabled or read-only for agent mutations. */
	isDisabled?: () => boolean;
	/** Callable actions exposed to agents. */
	actions: Record<string, (...args: unknown[]) => unknown>;
	/** Optional action names advertised in `snapshot()` (defaults to `Object.keys(actions)`). */
	actionNames?: () => string[];
	/** Selectable items for list/group/tab/accordion/menu components. */
	getItems?: () => BitAgentItem[];
	/** Optional text lines or elements displayed by the component (e.g. dialog title & description). */
	getText?: () => (string | Element | null | undefined)[];
	/** Optional interactive button labels inside an open overlay (dialog, popover, menu). */
	getButtons?: () => string[];
	/** Declarative press target for overlays, menus, and command lists (resolved by `bits-ui/experimental/agent`). */
	pressTarget?: BitAgentPressTarget;
	/** When true, `setValue` must resolve to one of `getItems()`. */
	closed?: boolean;
	/** When true, closed items/panels may hide nested components that agents can reveal. */
	reveals?: boolean;
	/** When true, non-empty values are redacted to `"[redacted]"` in snapshots and results. */
	secret?: boolean | (() => boolean);
	/** Optional predicate to hide a component from snapshots when not relevant right now. */
	isShown?: () => boolean;
	/** Optional custom reveal helper for `reveals: true` containers. */
	reveal?: BitAgentReveal;
}

type AddWatcherFn = (owner: object, descriptor: BitAgentDescriptor) => () => void;

/**
 * Zero-cost module hook installed only when `bits-ui/experimental/agent` is imported and initialized.
 * Components that call `registerBitAgent` pay only a WeakRef + property read when unused.
 */
export const agentWatcher: {
	add?: AddWatcherFn;
} = {};

const earlier = new Set<WeakRef<object>>();
const watchLater = new WeakMap<object, () => void>();

/**
 * Registers a Bits UI component state instance with the optional agent bridge.
 * No-ops during SSR and automatically cleans up when the Svelte component unmounts.
 */
export function registerBitAgent(owner: object, descriptor: BitAgentDescriptor): () => void {
	if (typeof document === "undefined") {
		return () => {};
	}

	let unwatch: (() => void) | undefined;
	let waiting: WeakRef<object> | undefined;
	let disposed = false;

	const cleanup = () => {
		if (disposed) return;
		disposed = true;
		unwatch?.();
		unwatch = undefined;
		if (waiting) {
			earlier.delete(waiting);
			waiting = undefined;
		}
		watchLater.delete(owner);
	};

	if (agentWatcher.add) {
		unwatch = agentWatcher.add(owner, descriptor);
	} else {
		waiting = new WeakRef(owner);
		earlier.add(waiting);
		watchLater.set(owner, () => {
			if (disposed) return;
			unwatch = agentWatcher.add?.(owner, descriptor);
		});

		// Opportunistically prune dead WeakRefs on long-lived pages that never load the agent.
		if (earlier.size % 500 === 0) {
			for (const ref of earlier) {
				if (!ref.deref()) {
					earlier.delete(ref);
				}
			}
		}
	}

	try {
		onDestroyEffect(cleanup);
	} catch {
		// Called outside a Svelte component context (e.g. imperative registration or unit test).
		// Caller is responsible for invoking the returned cleanup function.
	}

	return cleanup;
}

/**
 * Flushes components mounted before `bits-ui/experimental/agent` was initialized into the active watcher.
 */
export function watchEarlierBits(): void {
	for (const ref of earlier) {
		earlier.delete(ref);
		const owner = ref.deref();
		if (owner) {
			watchLater.get(owner)?.();
			watchLater.delete(owner);
		}
	}
}
