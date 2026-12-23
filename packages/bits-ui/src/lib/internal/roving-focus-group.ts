import { type Box, type ReadableBox, box } from "svelte-toolbelt";
import { getElemDirection } from "./locale.js";
import { getDirectionalKeys } from "./get-directional-keys.js";
import { kbd } from "./kbd.js";
import type { Orientation } from "#lib/shared/index.js";
import { BROWSER } from "esm-env";
import { createSubscriber } from "svelte/reactivity";

type RovingFocusGroupOptions = (
	| {
			/**
			 * The selector used to find the focusable candidates.
			 */
			candidateAttr: string;
			candidateSelector?: undefined;
	  }
	| {
			/**
			 * Custom candidate selector
			 */
			candidateSelector: string;
			candidateAttr?: undefined;
	  }
) & {
	/**
	 * The id of the root node
	 */
	rootNode: Box<HTMLElement | null>;

	/**
	 * The attribute that marks `rootNode`. When provided, candidates that belong to a
	 * nested `rootNode` of the same kind are excluded.
	 */
	rootAttr?: string;

	/**
	 * Whether to loop through the candidates when reaching the end.
	 */
	loop: ReadableBox<boolean>;

	/**
	 * The orientation of the roving focus group. Used
	 * to determine how keyboard navigation should work.
	 */
	orientation: ReadableBox<Orientation>;

	/**
	 * A callback function called when a candidate is focused.
	 */
	onCandidateFocus?: (node: HTMLElement) => void;
};

export class RovingFocusGroup {
	readonly #opts: RovingFocusGroupOptions;
	readonly #currentTabStopId = box<string | null>(null);
	#observer: MutationObserver | null = null;
	/**
	 * Candidates are read from the DOM, so effects that depend on them need to be told
	 * when an item is added, removed, enabled or disabled.
	 */
	readonly #subscribeToCandidates = createSubscriber((update) => {
		this.#observer = new MutationObserver(update);
		return () => this.#observer?.disconnect();
	});

	constructor(opts: RovingFocusGroupOptions) {
		this.#opts = opts;
	}

	getCandidateNodes() {
		if (!BROWSER || !this.#opts.rootNode.current) return [];

		if (this.#opts.candidateSelector) {
			const candidates = Array.from(
				this.#opts.rootNode.current.querySelectorAll<HTMLElement>(
					this.#opts.candidateSelector
				)
			);
			return this.#ownCandidates(this.#opts.rootNode.current, candidates);
		} else if (this.#opts.candidateAttr) {
			const candidates = Array.from(
				this.#opts.rootNode.current.querySelectorAll<HTMLElement>(
					`[${this.#opts.candidateAttr}]:not([data-disabled])`
				)
			);
			return this.#ownCandidates(this.#opts.rootNode.current, candidates);
		}

		return [];
	}

	/**
	 * Excludes candidates whose closest `[rootAttr]` ancestor is a nested root
	 * rather than `rootNode` itself.
	 */
	#ownCandidates(rootNode: HTMLElement, candidates: HTMLElement[]) {
		const rootAttr = this.#opts.rootAttr;
		if (!rootAttr) return candidates;
		const rootSelector = `[${rootAttr}]`;
		return candidates.filter((node) => node.closest(rootSelector) === rootNode);
	}

	focusFirstCandidate() {
		const items = this.getCandidateNodes();
		if (!items.length) return;
		items[0]?.focus();
	}

	handleKeydown(node: HTMLElement | null | undefined, e: KeyboardEvent, both: boolean = false) {
		const rootNode = this.#opts.rootNode.current;
		if (!rootNode || !node) return;

		const items = this.getCandidateNodes();
		if (!items.length) return;

		const currentIndex = items.indexOf(node);
		const dir = getElemDirection(rootNode);
		const { nextKey, prevKey } = getDirectionalKeys(dir, this.#opts.orientation.current);
		const loop = this.#opts.loop.current;

		const keyToIndex = {
			[nextKey]: currentIndex + 1,
			[prevKey]: currentIndex - 1,
			[kbd.HOME]: 0,
			[kbd.END]: items.length - 1,
		};

		if (both) {
			const altNextKey = nextKey === kbd.ARROW_DOWN ? kbd.ARROW_RIGHT : kbd.ARROW_DOWN;
			const altPrevKey = prevKey === kbd.ARROW_UP ? kbd.ARROW_LEFT : kbd.ARROW_UP;
			keyToIndex[altNextKey] = currentIndex + 1;
			keyToIndex[altPrevKey] = currentIndex - 1;
		}

		let itemIndex = keyToIndex[e.key];
		if (itemIndex === undefined) return;
		e.preventDefault();

		if (itemIndex < 0 && loop) {
			itemIndex = items.length - 1;
		} else if (itemIndex === items.length && loop) {
			itemIndex = 0;
		}

		const itemToFocus = items[itemIndex];
		if (!itemToFocus) return;
		itemToFocus.focus();
		this.#currentTabStopId.current = itemToFocus.id;
		this.#opts.onCandidateFocus?.(itemToFocus);
		return itemToFocus;
	}

	/**
	 * The current tab stop, or the first candidate while the current one is disabled or
	 * missing. The current id is kept so the tab stop returns to it once it's enabled again.
	 */
	#getTabStop(): HTMLElement | undefined {
		const currentTabStopId = this.#currentTabStopId.current;
		const items = this.getCandidateNodes();
		return items.find((item) => item.id === currentTabStopId) ?? items[0];
	}

	getTabIndex(node: HTMLElement | null | undefined) {
		const rootNode = this.#opts.rootNode.current;
		if (BROWSER && rootNode) {
			this.#subscribeToCandidates();
			this.#observer?.observe(rootNode, {
				subtree: true,
				childList: true,
				attributeFilter: ["data-disabled"],
			});
		}

		const tabStop = this.#getTabStop();
		if (tabStop && this.#currentTabStopId.current === null && tabStop === node) {
			this.#currentTabStopId.current = tabStop.id;
		}

		// without any enabled candidates, the current tab stop keeps its tabindex
		const tabStopId = tabStop?.id ?? this.#currentTabStopId.current;
		return node?.id === tabStopId ? 0 : -1;
	}

	setCurrentTabStopId(id: string) {
		this.#currentTabStopId.current = id;
	}

	focusCurrentTabStop() {
		if (!this.#currentTabStopId.current) return;
		this.#getTabStop()?.focus();
	}
}
