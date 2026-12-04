import {
	afterTick,
	attachRef,
	boxWith,
	onDestroyEffect,
	type Box,
	type ReadableBoxedValues,
	type WritableBoxedValues,
} from "svelte-toolbelt";
import { Context, watch } from "runed";
import type {
	BitsKeyboardEvent,
	BitsMouseEvent,
	RefAttachment,
	WithRefOpts,
} from "#lib/internal/types.js";
import {
	boolToStr,
	boolToEmptyStrOrUndef,
	getDataOpenClosed,
	getDataTransitionAttrs,
} from "#lib/internal/attrs.js";
import { kbd } from "#lib/internal/kbd.js";
import type { Orientation } from "#lib/shared/index.js";
import { createBitsAttrs } from "#lib/internal/attrs.js";
import { RovingFocusGroup } from "#lib/internal/roving-focus-group.js";
import { on } from "svelte/events";
import { PresenceManager } from "#lib/internal/presence-manager.svelte.js";
import {
	MountAnimationGuard,
	measureWithoutAnimation,
} from "#lib/internal/mount-animation.svelte.js";
import { registerBitAgent } from "#lib/internal/agent-hook.js";

const accordionAttrs = createBitsAttrs({
	component: "accordion",
	parts: ["root", "trigger", "content", "item", "header"],
});

const AccordionRootContext = new Context<AccordionRoot>("Accordion.Root");
const AccordionItemContext = new Context<AccordionItemState>("Accordion.Item");

interface AccordionBaseStateOpts
	extends
		WithRefOpts,
		ReadableBoxedValues<{
			disabled: boolean;
			orientation: Orientation;
			loop: boolean;
		}> {}

interface AccordionSingleStateOpts
	extends AccordionBaseStateOpts, WritableBoxedValues<{ value: string }> {}
interface AccordionMultiStateOpts
	extends AccordionBaseStateOpts, WritableBoxedValues<{ value: string[] }> {}

type AccordionRoot = AccordionSingleState | AccordionMultiState;

interface AccordionItemStateOpts
	extends
		WithRefOpts,
		ReadableBoxedValues<{
			value: string;
			disabled: boolean;
		}> {
	rootState: AccordionRoot;
}

interface AccordionTriggerStateOpts
	extends
		WithRefOpts,
		ReadableBoxedValues<{
			disabled: boolean | null | undefined;
			tabindex: number;
		}> {}

interface AccordionContentStateOpts
	extends
		WithRefOpts,
		ReadableBoxedValues<{
			forceMount: boolean;
			hiddenUntilFound: boolean;
		}> {}

interface AccordionHeaderStateOpts
	extends
		WithRefOpts,
		ReadableBoxedValues<{
			level: 1 | 2 | 3 | 4 | 5 | 6;
		}> {}

interface AccordionRootStateOpts
	extends
		WithRefOpts,
		ReadableBoxedValues<{
			disabled: boolean;
			orientation: Orientation;
			loop: boolean;
		}> {
	type: "single" | "multiple";
	value: Box<string> | Box<string[]>;
}

abstract class AccordionBaseState {
	readonly opts: AccordionBaseStateOpts;
	readonly rovingFocusGroup: RovingFocusGroup;
	abstract readonly isMulti: boolean;
	readonly attachment: RefAttachment;
	readonly registeredItems = new Set<AccordionItemState>();

	constructor(opts: AccordionBaseStateOpts) {
		this.opts = opts;
		this.rovingFocusGroup = new RovingFocusGroup({
			rootNode: this.opts.ref,
			candidateAttr: accordionAttrs.trigger,
			rootAttr: accordionAttrs.root,
			loop: this.opts.loop,
			orientation: this.opts.orientation,
		});

		this.attachment = attachRef(this.opts.ref);
	}

	registerItem(item: AccordionItemState) {
		this.registeredItems.add(item);
		return () => {
			this.registeredItems.delete(item);
		};
	}

	getAgentItems() {
		return [...this.registeredItems].map((item) => {
			const itemEl = item.opts.ref.current;
			const trigger = itemEl?.querySelector<HTMLElement>(accordionAttrs.selector("trigger"));
			return {
				value: item.opts.value.current,
				disabled: item.isDisabled,
				element: trigger ?? itemEl,
			};
		});
	}

	abstract includesItem(item: string): boolean;
	abstract toggleItem(item: string): void;

	readonly props = $derived.by(
		() =>
			({
				id: this.opts.id.current,
				"data-orientation": this.opts.orientation.current,
				"data-disabled": boolToEmptyStrOrUndef(this.opts.disabled.current),
				[accordionAttrs.root]: "",
				...this.attachment,
			}) as const
	);
}

class AccordionSingleState extends AccordionBaseState {
	readonly opts: AccordionSingleStateOpts;
	readonly isMulti = false as const;

	constructor(opts: AccordionSingleStateOpts) {
		super(opts);
		this.opts = opts;
		this.includesItem = this.includesItem.bind(this);
		this.toggleItem = this.toggleItem.bind(this);

		registerBitAgent(this, {
			component: "accordion",
			closed: true,
			reveals: true,
			getElements: () => [this.opts.ref.current],
			isDisabled: () => this.opts.disabled.current,
			getState: () => ({ value: this.opts.value.current }),
			getItems: () =>
				this.getAgentItems().map(({ value, disabled, element }) => ({
					value,
					element,
					...(disabled ? { disabled: true } : {}),
				})),
			reveal: {
				getCandidates: () =>
					this.getAgentItems()
						.filter((i) => !i.disabled && i.value !== this.opts.value.current)
						.map((i) => ({ key: i.value, element: i.element })),
				save: () => this.opts.value.current,
				open: (key) => {
					if (!this.opts.disabled.current) this.opts.value.current = key;
				},
				restore: (saved) => {
					this.opts.value.current = String(saved ?? "");
				},
			},
			actions: {
				setValue: (val: unknown) => {
					if (this.opts.disabled.current) return;
					this.opts.value.current = val == null ? "" : String(val);
				},
				open: (val: unknown) => {
					if (this.opts.disabled.current) return;
					this.opts.value.current = String(val ?? "");
				},
				close: (val?: unknown) => {
					if (this.opts.disabled.current) return;
					if (val === undefined || this.opts.value.current === String(val)) {
						this.opts.value.current = "";
					}
				},
				toggle: (val: unknown) => {
					if (this.opts.disabled.current) return;
					this.toggleItem(String(val ?? ""));
				},
			},
		});
	}

	includesItem(item: string): boolean {
		return this.opts.value.current === item;
	}

	toggleItem(item: string): void {
		this.opts.value.current = this.includesItem(item) ? "" : item;
	}
}

class AccordionMultiState extends AccordionBaseState {
	readonly #value: AccordionMultiStateOpts["value"];
	readonly isMulti = true as const;

	constructor(props: AccordionMultiStateOpts) {
		super(props);
		this.#value = props.value;
		this.includesItem = this.includesItem.bind(this);
		this.toggleItem = this.toggleItem.bind(this);

		registerBitAgent(this, {
			component: "accordion",
			closed: true,
			reveals: true,
			getElements: () => [this.opts.ref.current],
			isDisabled: () => this.opts.disabled.current,
			getState: () => ({ value: [...this.#value.current], multiple: true }),
			getItems: () =>
				this.getAgentItems().map(({ value, disabled, element }) => ({
					value,
					element,
					...(disabled ? { disabled: true } : {}),
				})),
			reveal: {
				getCandidates: () =>
					this.getAgentItems()
						.filter((i) => !i.disabled && !this.includesItem(i.value))
						.map((i) => ({ key: i.value, element: i.element })),
				save: () => [...this.#value.current],
				open: (key) => {
					if (!this.opts.disabled.current && !this.includesItem(key)) {
						this.#value.current = [...this.#value.current, key];
					}
				},
				restore: (saved) => {
					this.#value.current = Array.isArray(saved) ? [...saved] : [];
				},
			},
			actions: {
				setValue: (val: unknown) => {
					if (this.opts.disabled.current) return;
					this.#value.current = Array.isArray(val)
						? val.map(String)
						: val == null || val === ""
							? []
							: [String(val)];
				},
				open: (val: unknown) => {
					if (this.opts.disabled.current) return;
					const key = String(val ?? "");
					if (key && !this.includesItem(key)) {
						this.#value.current = [...this.#value.current, key];
					}
				},
				close: (val?: unknown) => {
					if (this.opts.disabled.current) return;
					if (val === undefined) {
						this.#value.current = [];
					} else {
						const key = String(val);
						this.#value.current = this.#value.current.filter((v) => v !== key);
					}
				},
				toggle: (val: unknown) => {
					if (this.opts.disabled.current) return;
					this.toggleItem(String(val ?? ""));
				},
			},
		});
	}

	includesItem(item: string): boolean {
		return this.#value.current.includes(item);
	}

	toggleItem(item: string): void {
		this.#value.current = this.includesItem(item)
			? this.#value.current.filter((v) => v !== item)
			: [...this.#value.current, item];
	}
}

export class AccordionRootState {
	static create(props: AccordionRootStateOpts): AccordionRoot {
		const { type, ...rest } = props;
		const rootState =
			type === "single"
				? new AccordionSingleState(rest as AccordionSingleStateOpts)
				: new AccordionMultiState(rest as AccordionMultiStateOpts);
		return AccordionRootContext.set(rootState);
	}
}

export class AccordionItemState {
	static create(props: Omit<AccordionItemStateOpts, "rootState">): AccordionItemState {
		return AccordionItemContext.set(
			new AccordionItemState({ ...props, rootState: AccordionRootContext.get() })
		);
	}

	readonly opts: AccordionItemStateOpts;
	readonly root: AccordionRoot;
	readonly isActive = $derived.by(() => this.root.includesItem(this.opts.value.current));
	readonly isDisabled = $derived.by(
		() => this.opts.disabled.current || this.root.opts.disabled.current
	);
	readonly attachment: RefAttachment;
	contentNode = $state<HTMLElement | null>(null);
	contentPresence: PresenceManager;

	constructor(opts: AccordionItemStateOpts) {
		this.opts = opts;
		this.root = opts.rootState;
		this.updateValue = this.updateValue.bind(this);
		this.attachment = attachRef(this.opts.ref);

		this.contentPresence = new PresenceManager({
			ref: boxWith(() => this.contentNode),
			open: boxWith(() => this.isActive),
		});

		const unregisterItem = this.root.registerItem(this);
		onDestroyEffect(unregisterItem);
	}

	updateValue(): void {
		this.root.toggleItem(this.opts.value.current);
	}

	readonly props = $derived.by(
		() =>
			({
				id: this.opts.id.current,
				"data-state": getDataOpenClosed(this.isActive),
				"data-disabled": boolToEmptyStrOrUndef(this.isDisabled),
				"data-orientation": this.root.opts.orientation.current,
				[accordionAttrs.item]: "",
				...this.attachment,
			}) as const
	);
}

export class AccordionTriggerState {
	readonly opts: AccordionTriggerStateOpts;
	readonly itemState: AccordionItemState;
	readonly #root: AccordionRoot;
	readonly #isDisabled = $derived.by(
		() =>
			this.opts.disabled.current ||
			this.itemState.opts.disabled.current ||
			this.#root.opts.disabled.current
	);
	readonly attachment: RefAttachment;

	constructor(opts: AccordionTriggerStateOpts, itemState: AccordionItemState) {
		this.opts = opts;
		this.itemState = itemState;
		this.#root = itemState.root;
		this.onclick = this.onclick.bind(this);
		this.onkeydown = this.onkeydown.bind(this);
		this.attachment = attachRef(this.opts.ref);
	}

	static create(props: AccordionTriggerStateOpts): AccordionTriggerState {
		return new AccordionTriggerState(props, AccordionItemContext.get());
	}

	onclick(e: BitsMouseEvent): void {
		if (this.#isDisabled || e.button !== 0) {
			e.preventDefault();
			return;
		}
		this.itemState.updateValue();
	}

	onkeydown(e: BitsKeyboardEvent): void {
		if (this.#isDisabled) return;

		if (e.key === kbd.SPACE || e.key === kbd.ENTER) {
			e.preventDefault();
			this.itemState.updateValue();
			return;
		}

		this.#root.rovingFocusGroup.handleKeydown(this.opts.ref.current, e);
	}

	readonly props = $derived.by(
		() =>
			({
				id: this.opts.id.current,
				disabled: this.#isDisabled,
				"aria-expanded": boolToStr(this.itemState.isActive),
				"aria-disabled": boolToStr(this.#isDisabled),
				"data-disabled": boolToEmptyStrOrUndef(this.#isDisabled),
				"data-state": getDataOpenClosed(this.itemState.isActive),
				"data-orientation": this.#root.opts.orientation.current,
				[accordionAttrs.trigger]: "",
				tabindex: this.opts.tabindex.current,
				onclick: this.onclick,
				onkeydown: this.onkeydown,
				...this.attachment,
			}) as const
	);
}

export class AccordionContentState {
	readonly opts: AccordionContentStateOpts;
	readonly item: AccordionItemState;
	readonly attachment: RefAttachment;

	#mountAnimationGuard: MountAnimationGuard;
	#dimensions = $state({ width: 0, height: 0 });
	/**
	 * Set once the content is torn down. Work deferred before teardown can still
	 * run afterwards, so it must short-circuit on this before touching
	 * `this.opts.ref.current` or `this.item` — reading a destroyed `$derived`
	 * triggers Svelte's `derived_inert` warning.
	 */
	#destroyed = false;
	#beforeMatchFrame: number | null = null;

	readonly open = $derived.by(() => {
		if (this.opts.hiddenUntilFound.current) return this.item.isActive;
		return this.opts.forceMount.current || this.item.isActive;
	});

	constructor(opts: AccordionContentStateOpts, item: AccordionItemState) {
		this.opts = opts;
		this.item = item;
		this.#mountAnimationGuard = new MountAnimationGuard(() => this.item.isActive);
		this.attachment = attachRef(this.opts.ref, (v) => (this.item.contentNode = v));

		watch.pre(
			[() => this.opts.ref.current, () => this.opts.hiddenUntilFound.current],
			([node, hiddenUntilFound]) => {
				if (!node || !hiddenUntilFound) return;

				const handleBeforeMatch = () => {
					if (this.item.isActive) return;
					// we need to defer opening until after browser completes search highlighting
					// otherwise the browser will immediately open the accordion
					// and the search highlighting will not be visible
					if (this.#beforeMatchFrame !== null) {
						cancelAnimationFrame(this.#beforeMatchFrame);
					}
					this.#beforeMatchFrame = requestAnimationFrame(() => {
						this.#beforeMatchFrame = null;
						if (this.#destroyed) return;
						this.item.updateValue();
					});
				};

				const unsubBeforeMatch = on(node, "beforematch", handleBeforeMatch);
				return () => {
					// Removing the listener does not cancel a frame already scheduled
					// by it, which would then read `this.item` after teardown.
					if (this.#beforeMatchFrame !== null) {
						cancelAnimationFrame(this.#beforeMatchFrame);
						this.#beforeMatchFrame = null;
					}
					unsubBeforeMatch();
				};
			}
		);

		// Handle dimension updates
		watch([() => this.open, () => this.opts.ref.current], this.#updateDimensions);

		onDestroyEffect(() => {
			this.#destroyed = true;
			if (this.#beforeMatchFrame !== null) {
				cancelAnimationFrame(this.#beforeMatchFrame);
				this.#beforeMatchFrame = null;
			}
		});
	}

	static create(props: AccordionContentStateOpts): AccordionContentState {
		return new AccordionContentState(props, AccordionItemContext.get());
	}

	#updateDimensions = ([_, node]: [boolean, HTMLElement | null]): void => {
		if (!node) return;

		afterTick(() => {
			// The content can be destroyed between the watch firing and this tick.
			// `#destroyed` must short-circuit before any `this.opts.ref.current` read.
			if (this.#destroyed) return;
			const element = this.opts.ref.current;
			if (!element) return;

			const rect = measureWithoutAnimation(element);
			this.#dimensions = { width: rect.width, height: rect.height };
		});
	};

	get shouldRender() {
		return this.item.contentPresence.shouldRender;
	}

	readonly snippetProps = $derived.by(() => ({ open: this.item.isActive }));

	readonly props = $derived.by(
		() =>
			({
				id: this.opts.id.current,
				"data-state": getDataOpenClosed(this.item.isActive),
				...getDataTransitionAttrs(this.item.contentPresence.transitionStatus),
				"data-disabled": boolToEmptyStrOrUndef(this.item.isDisabled),
				"data-orientation": this.item.root.opts.orientation.current,
				[accordionAttrs.content]: "",
				style: {
					"--bits-accordion-content-height": `${this.#dimensions.height}px`,
					"--bits-accordion-content-width": `${this.#dimensions.width}px`,
					...this.#mountAnimationGuard.style,
				},
				hidden:
					this.opts.hiddenUntilFound.current && !this.item.isActive
						? "until-found"
						: undefined,
				...(this.opts.hiddenUntilFound.current && !this.shouldRender
					? {}
					: {
							hidden: this.opts.hiddenUntilFound.current
								? !this.shouldRender
								: this.opts.forceMount.current
									? undefined
									: !this.shouldRender,
						}),
				...this.attachment,
			}) as const
	);
}

export class AccordionHeaderState {
	readonly opts: AccordionHeaderStateOpts;
	readonly item: AccordionItemState;
	readonly attachment: RefAttachment;

	constructor(opts: AccordionHeaderStateOpts, item: AccordionItemState) {
		this.opts = opts;
		this.item = item;
		this.attachment = attachRef(this.opts.ref);
	}

	static create(props: AccordionHeaderStateOpts): AccordionHeaderState {
		return new AccordionHeaderState(props, AccordionItemContext.get());
	}

	readonly props = $derived.by(
		() =>
			({
				id: this.opts.id.current,
				role: "heading",
				"aria-level": this.opts.level.current,
				"data-heading-level": this.opts.level.current,
				"data-state": getDataOpenClosed(this.item.isActive),
				"data-orientation": this.item.root.opts.orientation.current,
				[accordionAttrs.header]: "",
				...this.attachment,
			}) as const
	);
}
