import { getActiveElement, simpleBox } from "svelte-toolbelt";
import { FocusScope } from "./use-focus-scope.svelte.js";

export class FocusScopeManager {
	static instance: FocusScopeManager;
	#scopeStack = simpleBox<FocusScope[]>([]);
	#focusHistory = new WeakMap<FocusScope, HTMLElement>();
	#preFocusHistory = new WeakMap<FocusScope, HTMLElement>();

	static getInstance() {
		if (!this.instance) {
			this.instance = new FocusScopeManager();
		}
		return this.instance;
	}

	register(scope: FocusScope) {
		const current = this.getActive();
		if (current && current !== scope) {
			current.pause();
		}

		// capture the currently focused element before this scope becomes active
		const activeElement = getActiveElement(document);
		if (activeElement && activeElement !== document.body) {
			this.#preFocusHistory.set(scope, activeElement);
		}

		this.#scopeStack.current = this.#scopeStack.current.filter((s) => s !== scope);
		this.#scopeStack.current.unshift(scope);
		// the incoming scope may still be paused from an earlier registration
		scope.resume();
	}

	unregister(scope: FocusScope) {
		this.#scopeStack.current = this.#scopeStack.current.filter((s) => s !== scope);
		const next = this.getActive();
		if (next) {
			next.resume();
		}
	}

	getActive(): FocusScope | undefined {
		return this.#scopeStack.current[0];
	}

	setFocusMemory(scope: FocusScope, element: HTMLElement) {
		this.#focusHistory.set(scope, element);
	}

	getFocusMemory(scope: FocusScope): HTMLElement | undefined {
		return this.#focusHistory.get(scope);
	}

	isActiveScope(scope: FocusScope): boolean {
		return this.getActive() === scope;
	}

	/**
	 * Whether `scope` is the topmost trapping scope. Non-trapping scopes opened on top of it
	 * (e.g. a menu, tooltip or `trapFocus={false}` popover) don't release its trap.
	 */
	isTrapOwner(scope: FocusScope): boolean {
		if (!scope.trapping) return false;
		for (const s of this.#scopeStack.current) {
			if (s === scope) return true;
			if (s.trapping) return false;
		}
		return false;
	}

	/** The scopes opened on top of `scope`, oldest first. */
	getChildScopes(scope: FocusScope): FocusScope[] {
		const stack = this.#scopeStack.current;
		const index = stack.indexOf(scope);
		return index === -1 ? [] : stack.slice(0, index).reverse();
	}

	setPreFocusMemory(scope: FocusScope, element: HTMLElement) {
		this.#preFocusHistory.set(scope, element);
	}

	getPreFocusMemory(scope: FocusScope): HTMLElement | undefined {
		return this.#preFocusHistory.get(scope);
	}

	clearPreFocusMemory(scope: FocusScope) {
		this.#preFocusHistory.delete(scope);
	}
}
