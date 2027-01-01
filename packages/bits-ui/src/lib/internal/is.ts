import type { FocusableTarget } from "./focus.js";

export const isBrowser = typeof document !== "undefined";

export const isIOS = getIsIOS();

function getIsIOS() {
	return (
		isBrowser &&
		window?.navigator?.userAgent &&
		(/iP(ad|hone|od)/.test(window.navigator.userAgent) ||
			// The new iPad Pro Gen3 does not identify itself as iPad, but as Macintosh.
			(window?.navigator?.maxTouchPoints > 2 &&
				/iPad|Macintosh/.test(window?.navigator.userAgent)))
	);
}

export function isFunction(value: unknown): value is (...args: unknown[]) => unknown {
	return typeof value === "function";
}

export function isHTMLElement(element: unknown): element is HTMLElement {
	return element instanceof HTMLElement;
}

export function isElement(element: unknown): element is Element {
	return element instanceof Element;
}

export function isElementOrSVGElement(element: unknown): element is Element | SVGElement {
	return element instanceof Element || element instanceof SVGElement;
}

export function isNumberString(value: string) {
	return !Number.isNaN(Number(value)) && !Number.isNaN(Number.parseFloat(value));
}

export function isNull(value: unknown): value is null {
	return value === null;
}

/**
 * Whether the element is natively disabled, including via an ancestor `<fieldset disabled>`.
 * Browsers still dispatch pointer events to disabled form controls, so handlers that
 * open/toggle on `pointerdown`/`pointerup` need to check this.
 */
export function isDisabledElement(node: Element | null | undefined) {
	return node?.matches(":disabled") ?? false;
}

export function isTouch(e: PointerEvent) {
	return e.pointerType === "touch";
}

/**
 * Whether no pointer press came before this click, as with a keyboard, a screen reader or
 * `element.click()`. `detail` alone can't tell: older Chromium (seen in 133) also reports 0
 * for a finger or pen tap whose pointer events were default-prevented.
 */
export function isPresslessClick(e: MouseEvent) {
	const { pointerType } = e as PointerEvent;
	return e.detail === 0 && pointerType !== "touch" && pointerType !== "pen";
}

export function isFocusVisible(element: Element) {
	return element.matches(":focus-visible");
}

export function isNotNull<T>(value: T | null): value is T {
	return value !== null;
}

/**
 * Determines if the provided object is a valid `HTMLInputElement` with
 * a `select` method available.
 */
export function isSelectableInput(
	element: unknown
): element is FocusableTarget & { select: () => void } {
	return element instanceof HTMLInputElement && "select" in element;
}

/**
 * Given a node, determine if it is hidden by walking up the
 * DOM tree until we hit the `stopAt` node (exclusive), if provided)
 * otherwise we stop at the document root.
 */
export function isElementHidden(node: HTMLElement, stopAt?: HTMLElement) {
	if (getComputedStyle(node).visibility === "hidden") return true;
	while (node) {
		// we stop at `upTo` (excluding it)
		if (stopAt !== undefined && node === stopAt) return false;
		if (getComputedStyle(node).display === "none") return true;
		node = node.parentElement as HTMLElement;
	}
	return false;
}
