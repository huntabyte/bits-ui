import {
	type ReadableBox,
	type ReadableBoxedValues,
	boxFrom,
	onDestroyEffect,
	simpleBox,
} from "svelte-toolbelt";
import { Context } from "runed";
import type { Measurable } from "#lib/internal/floating-svelte/types.js";

export const FloatingRootContext = new Context<FloatingRootState>("Floating.Root");
export const FloatingTooltipRootContext = new Context<FloatingRootState>("Floating.Root");

export class FloatingRootState {
	static create(tooltip = false) {
		return tooltip
			? FloatingTooltipRootContext.set(new FloatingRootState())
			: FloatingRootContext.set(new FloatingRootState());
	}
	anchorNode = simpleBox<Measurable | HTMLElement | null>(null);
	customAnchorNode = simpleBox<Measurable | HTMLElement | null | string>(null);
	// every mounted anchor, newest last; the newest one is the trigger the content anchors to
	#triggerNodes = $state.raw<ReadableBox<Measurable | HTMLElement | null>[]>([]);

	get triggerNode(): Measurable | HTMLElement | null {
		return this.#triggerNodes.at(-1)?.current ?? null;
	}

	registerTriggerNode(node: ReadableBox<Measurable | HTMLElement | null>) {
		this.#triggerNodes = [...this.#triggerNodes, node];
		return () => {
			this.#triggerNodes = this.#triggerNodes.filter((n) => n !== node);
		};
	}

	constructor() {
		$effect(() => {
			if (this.customAnchorNode.current) {
				if (typeof this.customAnchorNode.current === "string") {
					this.anchorNode.current = document.querySelector(this.customAnchorNode.current);
				} else {
					this.anchorNode.current = this.customAnchorNode.current;
				}
			} else {
				this.anchorNode.current = this.triggerNode;
			}
		});
	}
}

interface FloatingAnchorStateOpts extends ReadableBoxedValues<{
	id: string;
	virtualEl?: Measurable | null;
	ref: Measurable | HTMLElement | null;
}> {}

export class FloatingAnchorState {
	static create(opts: FloatingAnchorStateOpts, tooltip = false) {
		return tooltip
			? new FloatingAnchorState(opts, FloatingTooltipRootContext.get())
			: new FloatingAnchorState(opts, FloatingRootContext.get());
	}
	readonly opts: FloatingAnchorStateOpts;
	readonly root: FloatingRootState;

	constructor(opts: FloatingAnchorStateOpts, root: FloatingRootState) {
		this.opts = opts;
		this.root = root;

		const unregister = root.registerTriggerNode(
			opts.virtualEl && opts.virtualEl.current ? boxFrom(opts.virtualEl.current) : opts.ref
		);
		onDestroyEffect(unregister);
	}
}
