import {
	afterTick,
	attachRef,
	boxWith,
	type ReadableBoxedValues,
	type WritableBoxedValues,
} from "svelte-toolbelt";
import { Context, watch } from "runed";
import {
	createBitsAttrs,
	boolToStr,
	boolToEmptyStrOrUndef,
	getDataOpenClosed,
	getDataTransitionAttrs,
} from "#lib/internal/attrs.js";
import { kbd } from "#lib/internal/kbd.js";
import type {
	BitsKeyboardEvent,
	BitsMouseEvent,
	OnChangeFn,
	RefAttachment,
	WithRefOpts,
} from "#lib/internal/types.js";
import { on } from "svelte/events";
import { PresenceManager } from "#lib/internal/presence-manager.svelte.js";
import {
	MountAnimationGuard,
	measureWithoutAnimation,
} from "#lib/internal/mount-animation.svelte.js";
import { registerBitAgent } from "#lib/internal/agent-hook.js";

const collapsibleAttrs = createBitsAttrs({
	component: "collapsible",
	parts: ["root", "content", "trigger"],
});

interface CollapsibleRootStateOpts
	extends
		WithRefOpts,
		WritableBoxedValues<{
			open: boolean;
		}>,
		ReadableBoxedValues<{
			disabled: boolean;
			onOpenChangeComplete: OnChangeFn<boolean>;
		}> {}

const CollapsibleRootContext = new Context<CollapsibleRootState>("Collapsible.Root");

export class CollapsibleRootState {
	static create(opts: CollapsibleRootStateOpts) {
		return CollapsibleRootContext.set(new CollapsibleRootState(opts));
	}

	readonly opts: CollapsibleRootStateOpts;
	readonly attachment: RefAttachment;
	contentNode = $state<HTMLElement | null>(null);
	contentPresence: PresenceManager;
	contentId = $state<string | undefined>(undefined);

	constructor(opts: CollapsibleRootStateOpts) {
		this.opts = opts;
		this.toggleOpen = this.toggleOpen.bind(this);
		this.attachment = attachRef(this.opts.ref);

		this.contentPresence = new PresenceManager({
			ref: boxWith(() => this.contentNode),
			open: this.opts.open,
			onComplete: () => {
				this.opts.onOpenChangeComplete.current(this.opts.open.current);
			},
		});

		registerBitAgent(this, {
			component: "collapsible",
			reveals: true,
			getElements: () => {
				const root = this.opts.ref.current;
				const trigger = root?.querySelector<HTMLElement>(
					collapsibleAttrs.selector("trigger")
				);
				return [trigger, root];
			},
			isDisabled: () => this.opts.disabled.current,
			getState: () => ({ open: this.opts.open.current }),
			reveal: {
				getCandidates: () => {
					if (this.opts.open.current) return [];
					const root = this.opts.ref.current;
					const trigger = root?.querySelector<HTMLElement>(
						collapsibleAttrs.selector("trigger")
					);
					return [{ key: "open", element: trigger ?? root }];
				},
				save: () => this.opts.open.current,
				open: () => {
					if (!this.opts.disabled.current) {
						this.opts.open.current = true;
					}
				},
				restore: (saved) => {
					this.opts.open.current = Boolean(saved);
				},
			},
			actions: {
				setOpen: (open: unknown) => {
					if (this.opts.disabled.current) return;
					this.opts.open.current = Boolean(open);
				},
				open: () => {
					if (this.opts.disabled.current) return;
					this.opts.open.current = true;
				},
				close: () => {
					if (this.opts.disabled.current) return;
					this.opts.open.current = false;
				},
				toggle: () => {
					if (this.opts.disabled.current) return;
					this.toggleOpen();
				},
			},
		});
	}

	toggleOpen() {
		this.opts.open.current = !this.opts.open.current;
	}

	readonly props = $derived.by(
		() =>
			({
				id: this.opts.id.current,
				"data-state": getDataOpenClosed(this.opts.open.current),
				"data-disabled": boolToEmptyStrOrUndef(this.opts.disabled.current),
				[collapsibleAttrs.root]: "",
				...this.attachment,
			}) as const
	);
}

interface CollapsibleContentStateOpts
	extends
		WithRefOpts,
		ReadableBoxedValues<{
			forceMount: boolean;
			hiddenUntilFound: boolean;
		}> {}

export class CollapsibleContentState {
	static create(opts: CollapsibleContentStateOpts) {
		return new CollapsibleContentState(opts, CollapsibleRootContext.get());
	}

	readonly opts: CollapsibleContentStateOpts;
	readonly root: CollapsibleRootState;
	readonly attachment: RefAttachment;
	readonly present = $derived.by(() => {
		if (this.opts.hiddenUntilFound.current) return this.root.opts.open.current;
		return this.opts.forceMount.current || this.root.opts.open.current;
	});

	#mountAnimationGuard: MountAnimationGuard;
	#width = $state(0);
	#height = $state(0);

	constructor(opts: CollapsibleContentStateOpts, root: CollapsibleRootState) {
		this.opts = opts;
		this.root = root;
		this.#mountAnimationGuard = new MountAnimationGuard(() => this.root.opts.open.current);
		this.root.contentId = this.opts.id.current;
		this.attachment = attachRef(this.opts.ref, (v) => (this.root.contentNode = v));

		watch.pre(
			() => this.opts.id.current,
			(id) => {
				this.root.contentId = id;
			}
		);

		watch.pre(
			[() => this.opts.ref.current, () => this.opts.hiddenUntilFound.current],
			([node, hiddenUntilFound]) => {
				if (!node || !hiddenUntilFound) return;

				const handleBeforeMatch = () => {
					if (this.root.opts.open.current) return;
					// we need to defer opening until after browser completes search highlighting
					// otherwise the browser will immediately open the collapsible
					// and the search highlighting will not be visible
					requestAnimationFrame(() => {
						this.root.opts.open.current = true;
					});
				};

				return on(node, "beforematch", handleBeforeMatch);
			}
		);

		watch([() => this.opts.ref.current, () => this.present], ([node]) => {
			if (!node) return;
			let active = true;
			afterTick(() => {
				// Cleanup can run before this tick; do not read destroyed or superseded state.
				if (!active) return;
				if (!this.opts.ref.current) return;
				const rect = measureWithoutAnimation(node);
				this.#height = rect.height;
				this.#width = rect.width;
			});
			return () => {
				active = false;
			};
		});
	}

	get shouldRender() {
		return this.root.contentPresence.shouldRender;
	}

	readonly snippetProps = $derived.by(() => ({
		open: this.root.opts.open.current,
	}));

	readonly props = $derived.by(
		() =>
			({
				id: this.opts.id.current,
				style: {
					"--bits-collapsible-content-height": this.#height
						? `${this.#height}px`
						: undefined,
					"--bits-collapsible-content-width": this.#width
						? `${this.#width}px`
						: undefined,
					...this.#mountAnimationGuard.style,
				},
				hidden:
					this.opts.hiddenUntilFound.current && !this.root.opts.open.current
						? "until-found"
						: undefined,
				"data-state": getDataOpenClosed(this.root.opts.open.current),
				...getDataTransitionAttrs(this.root.contentPresence.transitionStatus),
				"data-disabled": boolToEmptyStrOrUndef(this.root.opts.disabled.current),
				[collapsibleAttrs.content]: "",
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

interface CollapsibleTriggerStateOpts
	extends
		WithRefOpts,
		ReadableBoxedValues<{
			disabled: boolean | null | undefined;
		}> {}

export class CollapsibleTriggerState {
	static create(opts: CollapsibleTriggerStateOpts) {
		return new CollapsibleTriggerState(opts, CollapsibleRootContext.get());
	}

	readonly opts: CollapsibleTriggerStateOpts;
	readonly root: CollapsibleRootState;
	readonly attachment: RefAttachment;
	#isDisabled = $derived.by(() => this.opts.disabled.current || this.root.opts.disabled.current);

	constructor(opts: CollapsibleTriggerStateOpts, root: CollapsibleRootState) {
		this.opts = opts;
		this.root = root;
		this.attachment = attachRef(this.opts.ref);
		this.onclick = this.onclick.bind(this);
		this.onkeydown = this.onkeydown.bind(this);
	}

	onclick(e: BitsMouseEvent) {
		if (this.#isDisabled) return;
		if (e.button !== 0) return e.preventDefault();
		this.root.toggleOpen();
	}

	onkeydown(e: BitsKeyboardEvent) {
		if (this.#isDisabled) return;

		if (e.key === kbd.SPACE || e.key === kbd.ENTER) {
			e.preventDefault();
			this.root.toggleOpen();
		}
	}

	readonly props = $derived.by(
		() =>
			({
				id: this.opts.id.current,
				type: "button",
				disabled: this.#isDisabled,
				"aria-controls": this.root.contentId,
				"aria-expanded": boolToStr(this.root.opts.open.current),
				"data-state": getDataOpenClosed(this.root.opts.open.current),
				"data-disabled": boolToEmptyStrOrUndef(this.#isDisabled),
				[collapsibleAttrs.trigger]: "",
				//
				onclick: this.onclick,
				onkeydown: this.onkeydown,
				...this.attachment,
			}) as const
	);
}
