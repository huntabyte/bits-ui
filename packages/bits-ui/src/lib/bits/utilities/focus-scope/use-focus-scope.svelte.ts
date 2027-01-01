import { getActiveElement, onDestroyEffect, type ReadableBoxedValues } from "svelte-toolbelt";
import { FocusScopeManager } from "./focus-scope-manager.js";
import { focusable, isFocusable, tabbable } from "tabbable";
import { on } from "svelte/events";
import { watch } from "runed";

/**
 * Retargets `node` to the tree `container` lives in by climbing shadow hosts, so a
 * node inside a shadow root nested in the scope resolves to its host. Returns `null`
 * when `node` is from an unrelated tree.
 */
function retargetToScopeTree(node: Node | null, container: HTMLElement): Node | null {
	const scopeRoot = container.getRootNode();
	while (node) {
		const root = node.getRootNode();
		if (root === scopeRoot) return node;
		node = root !== node && "host" in root ? (root as ShadowRoot).host : null;
	}
	return null;
}

/** Whether `node` is inside `container`, across shadow boundaries nested in it. */
function scopeContains(container: HTMLElement, node: Node | null): boolean {
	const target = retargetToScopeTree(node, container);
	return target !== null && container.contains(target);
}

function getTabbables(container: HTMLElement): HTMLElement[] {
	return tabbable(container, { includeContainer: false, getShadowRoot: true }) as HTMLElement[];
}

interface FocusScopeOpts extends ReadableBoxedValues<{
	onOpenAutoFocus: (event: Event) => void;
	onCloseAutoFocus: (event: Event) => void;
	trap: boolean;
}> {
	loop: boolean;
}

interface FocusScopeUseOpts
	extends
		FocusScopeOpts,
		ReadableBoxedValues<{
			enabled: boolean;
			ref: HTMLElement | null;
		}> {}

export class FocusScope {
	#paused = false;
	#trapping = false;
	#container: HTMLElement | null = null;
	#manager = FocusScopeManager.getInstance();
	#cleanupFns: Array<() => void> = [];
	#opts: FocusScopeOpts;

	constructor(opts: FocusScopeOpts) {
		this.#opts = opts;
	}

	get paused() {
		return this.#paused;
	}

	/** Whether this scope has its focus trap installed. */
	get trapping() {
		return this.#trapping;
	}

	get container() {
		return this.#container;
	}

	pause() {
		this.#paused = true;
	}

	resume() {
		this.#paused = false;
	}

	#cleanup() {
		for (const fn of this.#cleanupFns) {
			fn();
		}
		this.#cleanupFns = [];
	}

	mount(container: HTMLElement) {
		if (this.#container === container) return;

		if (this.#container) {
			this.unmount();
		}

		this.#container = container;
		this.#manager.register(this);

		this.#setupEventListeners();
		this.#handleOpenAutoFocus();
	}

	unmount() {
		if (!this.#container) return;

		this.#cleanup();

		// handle close auto-focus
		this.#handleCloseAutoFocus();

		this.#trapping = false;
		this.#manager.unregister(this);
		this.#manager.clearPreFocusMemory(this);
		this.#container = null;
	}

	#handleOpenAutoFocus() {
		if (!this.#container) return;

		const event = new CustomEvent("focusScope.onOpenAutoFocus", {
			bubbles: false,
			cancelable: true,
		});
		this.#opts.onOpenAutoFocus.current(event);

		if (!event.defaultPrevented) {
			requestAnimationFrame(() => {
				if (
					!this.#container ||
					this.#paused ||
					!this.#manager.isActiveScope(this) ||
					this.#container.contains(
						retargetToScopeTree(
							getActiveElement(this.#container.ownerDocument),
							this.#container
						)
					)
				) {
					return;
				}
				const firstTabbable = this.#getFirstTabbable();
				if (firstTabbable) {
					firstTabbable.focus({ preventScroll: true });
					this.#manager.setFocusMemory(this, firstTabbable);
				} else {
					this.#container.focus({ preventScroll: true });
				}
			});
		}
	}

	#handleCloseAutoFocus() {
		const event = new CustomEvent("focusScope.onCloseAutoFocus", {
			bubbles: false,
			cancelable: true,
		});

		this.#opts.onCloseAutoFocus.current?.(event);

		if (!event.defaultPrevented) {
			// return focus to the element that was focused before this scope opened
			const preFocusedElement = this.#manager.getPreFocusMemory(this);
			if (preFocusedElement && preFocusedElement.isConnected) {
				// ensure the element is still focusable and in the document
				try {
					preFocusedElement.focus({ preventScroll: true });
				} catch {
					// fallback if focus fails
					document.body.focus();
				}
			}
		}
	}

	#setupEventListeners() {
		if (!this.#container || !this.#opts.trap.current) return;

		this.#trapping = true;
		const container = this.#container;
		const doc = container.ownerDocument;

		const handleFocus = (e: FocusEvent) => {
			if (!this.#manager.isTrapOwner(this)) return;

			const focused = e.composedPath()[0] as Node;
			const target = retargetToScopeTree(focused, container) as HTMLElement | null;
			const isInside = target !== null && container.contains(target);

			if (isInside) {
				// store last focused element
				this.#manager.setFocusMemory(this, target);
			} else if (
				this.#manager
					.getChildScopes(this)
					.some((s) => s.container && scopeContains(s.container, focused))
			) {
				// focus moved into a non-trapping scope opened on top of this one
				return;
			} else {
				// focus escaped - bring it back
				const lastFocused = this.#manager.getFocusMemory(this);
				if (lastFocused && container.contains(lastFocused) && isFocusable(lastFocused)) {
					e.preventDefault();
					lastFocused.focus({ preventScroll: true });
				} else {
					// fallback to first tabbable or first focusable or container
					const firstTabbable = this.#getFirstTabbable();
					const firstFocusable = this.#getAllFocusables()[0];
					(firstTabbable || firstFocusable || container).focus({ preventScroll: true });
				}
			}
		};

		const handleKeydown = (e: KeyboardEvent) => {
			if (!this.#opts.loop || e.key !== "Tab" || e.defaultPrevented) return;
			if (!this.#manager.isTrapOwner(this)) return;

			// non-trapping scopes opened on top of this one (e.g. a portaled popover) join the
			// tab loop after this scope. Tab moves natively within a region; at a region's edge
			// it moves to the next region with tabbables, wherever the regions sit in the DOM.
			const containers = [container];
			for (const s of this.#manager.getChildScopes(this)) {
				if (s.container && !containers.some((c) => scopeContains(c, s.container))) {
					containers.push(s.container);
				}
			}
			const regions = containers.map((c) => ({ container: c, tabbables: getTabbables(c) }));

			const active = getActiveElement(doc);
			const index = regions.findIndex((r) => scopeContains(r.container, active));
			if (index === -1) return;

			const { container: region, tabbables: current } = regions[index]!;
			const edge = e.shiftKey ? current[0] : current[current.length - 1];
			// the region's own container precedes its tabbables, so Shift+Tab from it is an edge
			const atEdge =
				current.length === 0 || active === edge || (e.shiftKey && active === region);
			if (!atEdge) return;

			const n = regions.length;
			for (let step = 1; step <= n; step++) {
				const next = regions[(index + (e.shiftKey ? n - step : step)) % n]!.tabbables;
				if (next.length === 0) continue;
				e.preventDefault();
				(e.shiftKey ? next[next.length - 1] : next[0])!.focus();
				return;
			}
		};

		this.#cleanupFns.push(
			on(doc, "focusin", handleFocus, { capture: true }),
			on(doc, "keydown", handleKeydown)
		);

		const observer = new MutationObserver(() => {
			const lastFocused = this.#manager.getFocusMemory(this);
			if (lastFocused && !container.contains(lastFocused)) {
				// last focused element was removed
				const firstTabbable = this.#getFirstTabbable();
				const firstFocusable = this.#getAllFocusables()[0];
				const elementToFocus = firstTabbable || firstFocusable;

				if (elementToFocus) {
					elementToFocus.focus({ preventScroll: true });
					this.#manager.setFocusMemory(this, elementToFocus);
				} else {
					// no focusable elements left, focus container
					container.focus({ preventScroll: true });
				}
			}
		});

		observer.observe(container, {
			childList: true,
			subtree: true,
		});

		this.#cleanupFns.push(() => observer.disconnect());
	}

	#getTabbables(): HTMLElement[] {
		return this.#container ? getTabbables(this.#container) : [];
	}

	#getFirstTabbable(): HTMLElement | null {
		const tabbables = this.#getTabbables();
		return tabbables[0] || null;
	}

	#getAllFocusables(): HTMLElement[] {
		if (!this.#container) return [];

		return focusable(this.#container, {
			includeContainer: false,
			getShadowRoot: true,
		}) as HTMLElement[];
	}

	static use(opts: FocusScopeUseOpts) {
		let scope: FocusScope | null = null;

		watch([() => opts.ref.current, () => opts.enabled.current], ([ref, enabled]) => {
			if (ref && enabled) {
				if (!scope) {
					scope = new FocusScope(opts);
				}
				scope.mount(ref);
			} else if (scope) {
				scope.unmount();
				scope = null;
			}
		});

		onDestroyEffect(() => {
			scope?.unmount();
		});

		return {
			get props() {
				return {
					tabindex: -1,
				};
			},
		};
	}
}
