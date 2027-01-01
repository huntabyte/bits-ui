import { SvelteMap, SvelteSet } from "svelte/reactivity";
import { attachRef, type ReadableBoxedValues, type WritableBoxedValues } from "svelte-toolbelt";
import { Context, watch } from "runed";
import type { TabsActivationMode } from "./types.js";
import {
	createBitsAttrs,
	boolToStr,
	boolToEmptyStrOrUndef,
	boolToTrueOrUndef,
} from "#lib/internal/attrs.js";
import { kbd } from "#lib/internal/kbd.js";
import type {
	BitsFocusEvent,
	BitsKeyboardEvent,
	BitsMouseEvent,
	RefAttachment,
	WithRefOpts,
} from "#lib/internal/types.js";
import type { Orientation } from "#lib/shared/index.js";
import { RovingFocusGroup } from "#lib/internal/roving-focus-group.js";
import { registerBitAgent } from "#lib/internal/agent-hook.js";

const tabsAttrs = createBitsAttrs({
	component: "tabs",
	parts: ["root", "list", "trigger", "content"],
});

const TabsRootContext = new Context<TabsRootState>("Tabs.Root");

interface TabsRootStateOpts
	extends
		WithRefOpts,
		ReadableBoxedValues<{
			orientation: Orientation;
			loop: boolean;
			activationMode: TabsActivationMode;
			disabled: boolean;
		}>,
		WritableBoxedValues<{
			value: string;
		}> {}

export class TabsRootState {
	static create(opts: TabsRootStateOpts) {
		return TabsRootContext.set(new TabsRootState(opts));
	}
	readonly opts: TabsRootStateOpts;
	readonly attachment: RefAttachment;
	readonly rovingFocusGroup: RovingFocusGroup;
	triggerIds = $state<string[]>([]);
	// holds the trigger ID for each value to associate it with the content
	readonly valueToTriggerId = new SvelteMap<string, string>();
	// holds the content ID for each value to associate it with the trigger
	readonly valueToContentId = new SvelteMap<string, string>();
	// values of the triggers that are disabled and so cannot take focus
	readonly disabledValues = new SvelteSet<string>();

	constructor(opts: TabsRootStateOpts) {
		this.opts = opts;
		this.attachment = attachRef(opts.ref);
		this.rovingFocusGroup = new RovingFocusGroup({
			candidateAttr: tabsAttrs.trigger,
			rootAttr: tabsAttrs.root,
			rootNode: this.opts.ref,
			loop: this.opts.loop,
			orientation: this.opts.orientation,
		});

		registerBitAgent(this, {
			component: "tabs",
			closed: true,
			reveals: true,
			getElements: () => {
				const root = this.opts.ref.current;
				const list = root?.querySelector<HTMLElement>(tabsAttrs.selector("list"));
				return [list, root];
			},
			isDisabled: () => this.opts.disabled.current,
			getState: () => ({ value: this.opts.value.current }),
			getItems: () => {
				const doc = this.opts.ref.current?.ownerDocument;
				if (!doc) return [];
				return [...this.valueToTriggerId.entries()].map(([value, id]) => {
					const el = doc.getElementById(id);
					return {
						value,
						element: el,
						...(el?.hasAttribute("data-disabled") ? { disabled: true } : {}),
					};
				});
			},
			reveal: {
				getCandidates: () => {
					const doc = this.opts.ref.current?.ownerDocument;
					if (!doc) return [];
					return [...this.valueToTriggerId.entries()]
						.filter(([value]) => value !== this.opts.value.current)
						.map(([value, id]) => ({
							key: value,
							element: doc.getElementById(id),
						}))
						.filter((c) => !c.element?.hasAttribute("data-disabled"));
				},
				save: () => this.opts.value.current,
				open: (key) => {
					if (!this.opts.disabled.current) {
						this.setValue(key);
					}
				},
				restore: (saved) => {
					this.setValue(String(saved ?? ""));
				},
			},
			actions: {
				setValue: (val: unknown) => {
					if (this.opts.disabled.current) return;
					this.setValue(String(val ?? ""));
				},
			},
		});
	}

	registerTrigger(id: string, value: string) {
		this.triggerIds.push(id);
		this.valueToTriggerId.set(value, id);

		// returns the deregister function
		return () => {
			this.triggerIds = this.triggerIds.filter((triggerId) => triggerId !== id);
			this.valueToTriggerId.delete(value);
		};
	}

	registerContent(id: string, value: string) {
		this.valueToContentId.set(value, id);

		// returns the deregister function
		return () => {
			this.valueToContentId.delete(value);
		};
	}

	setValue(v: string) {
		this.opts.value.current = v;
	}

	readonly props = $derived.by(
		() =>
			({
				id: this.opts.id.current,
				"data-orientation": this.opts.orientation.current,
				[tabsAttrs.root]: "",
				...this.attachment,
			}) as const
	);
}

interface TabsListStateOpts extends WithRefOpts {}

export class TabsListState {
	static create(opts: TabsListStateOpts) {
		return new TabsListState(opts, TabsRootContext.get());
	}
	readonly opts: TabsListStateOpts;
	readonly root: TabsRootState;
	readonly attachment: RefAttachment;
	readonly #isDisabled = $derived.by(() => this.root.opts.disabled.current);

	constructor(opts: TabsListStateOpts, root: TabsRootState) {
		this.opts = opts;
		this.root = root;
		this.attachment = attachRef(opts.ref);
	}

	readonly props = $derived.by(
		() =>
			({
				id: this.opts.id.current,
				role: "tablist",
				"aria-orientation": this.root.opts.orientation.current,
				"data-orientation": this.root.opts.orientation.current,
				[tabsAttrs.list]: "",
				"data-disabled": boolToEmptyStrOrUndef(this.#isDisabled),
				...this.attachment,
			}) as const
	);
}

interface TabsTriggerStateOpts
	extends
		WithRefOpts,
		ReadableBoxedValues<{
			value: string;
			disabled: boolean;
		}> {}

export class TabsTriggerState {
	static create(opts: TabsTriggerStateOpts) {
		return new TabsTriggerState(opts, TabsRootContext.get());
	}
	readonly opts: TabsTriggerStateOpts;
	readonly root: TabsRootState;
	readonly attachment: RefAttachment;
	#tabIndex = $state(0);
	readonly #isActive = $derived.by(
		() => this.root.opts.value.current === this.opts.value.current
	);
	readonly #isDisabled = $derived.by(
		() => this.opts.disabled.current || this.root.opts.disabled.current
	);
	readonly #ariaControls = $derived.by(() =>
		this.root.valueToContentId.get(this.opts.value.current)
	);

	constructor(opts: TabsTriggerStateOpts, root: TabsRootState) {
		this.opts = opts;
		this.root = root;
		this.attachment = attachRef(opts.ref);
		watch([() => this.opts.id.current, () => this.opts.value.current], ([id, value]) => {
			return this.root.registerTrigger(id, value);
		});

		$effect(() => {
			if (!this.#isDisabled) return;
			const value = this.opts.value.current;
			this.root.disabledValues.add(value);
			return () => this.root.disabledValues.delete(value);
		});

		$effect(() => {
			this.root.triggerIds.length;
			// the fallback tab stop moves when any trigger is disabled or enabled
			this.root.disabledValues.size;
			if (this.root.disabledValues.has(this.root.opts.value.current)) {
				// the selected trigger cannot take focus, so the first enabled one does
				const [firstEnabled] = this.root.rovingFocusGroup.getCandidateNodes();
				this.#tabIndex = firstEnabled && firstEnabled === this.opts.ref.current ? 0 : -1;
			} else if (this.#isActive || !this.root.opts.value.current) {
				this.#tabIndex = 0;
			} else {
				this.#tabIndex = -1;
			}
		});
		this.onfocus = this.onfocus.bind(this);
		this.onclick = this.onclick.bind(this);
		this.onkeydown = this.onkeydown.bind(this);
	}

	#activate() {
		if (this.root.opts.value.current === this.opts.value.current) return;
		this.root.setValue(this.opts.value.current);
	}

	onfocus(_: BitsFocusEvent) {
		if (this.root.opts.activationMode.current !== "automatic" || this.#isDisabled) return;
		this.#activate();
	}

	onclick(_: BitsMouseEvent) {
		if (this.#isDisabled) return;
		this.#activate();
	}

	onkeydown(e: BitsKeyboardEvent) {
		if (this.#isDisabled) return;
		if (e.key === kbd.SPACE || e.key === kbd.ENTER) {
			e.preventDefault();
			this.#activate();
			return;
		}
		this.root.rovingFocusGroup.handleKeydown(this.opts.ref.current, e);
	}

	readonly props = $derived.by(
		() =>
			({
				id: this.opts.id.current,
				role: "tab",
				"data-state": getTabDataState(this.#isActive),
				"data-value": this.opts.value.current,
				"data-orientation": this.root.opts.orientation.current,
				"data-disabled": boolToEmptyStrOrUndef(this.#isDisabled),
				"aria-selected": boolToStr(this.#isActive),
				"aria-controls": this.#ariaControls,
				[tabsAttrs.trigger]: "",
				disabled: boolToTrueOrUndef(this.#isDisabled),
				tabindex: this.#tabIndex,
				//
				onclick: this.onclick,
				onfocus: this.onfocus,
				onkeydown: this.onkeydown,
				...this.attachment,
			}) as const
	);
}

interface TabsContentStateOpts
	extends
		WithRefOpts,
		ReadableBoxedValues<{
			value: string;
			tabindex: number;
		}> {}

export class TabsContentState {
	static create(opts: TabsContentStateOpts) {
		return new TabsContentState(opts, TabsRootContext.get());
	}
	readonly opts: TabsContentStateOpts;
	readonly root: TabsRootState;
	readonly attachment: RefAttachment;
	readonly #isActive = $derived.by(
		() => this.root.opts.value.current === this.opts.value.current
	);
	readonly #ariaLabelledBy = $derived.by(() =>
		this.root.valueToTriggerId.get(this.opts.value.current)
	);

	constructor(opts: TabsContentStateOpts, root: TabsRootState) {
		this.opts = opts;
		this.root = root;
		this.attachment = attachRef(opts.ref);
		watch([() => this.opts.id.current, () => this.opts.value.current], ([id, value]) => {
			return this.root.registerContent(id, value);
		});
	}

	readonly props = $derived.by(
		() =>
			({
				id: this.opts.id.current,
				role: "tabpanel",
				hidden: boolToTrueOrUndef(!this.#isActive),
				tabindex: this.opts.tabindex.current,
				"data-value": this.opts.value.current,
				"data-state": getTabDataState(this.#isActive),
				"aria-labelledby": this.#ariaLabelledBy,
				"data-orientation": this.root.opts.orientation.current,
				[tabsAttrs.content]: "",
				...this.attachment,
			}) as const
	);
}

function getTabDataState(condition: boolean): "active" | "inactive" {
	return condition ? "active" : "inactive";
}
