import { isAnySegmentPart } from "./helpers.js";
import { isHTMLElement } from "#lib/internal/is.js";
import { kbd } from "#lib/internal/kbd.js";
import { getElemDirection } from "#lib/internal/locale.js";

/**
 * Handles segment navigation based on the provided keyboard event and field ID.
 *
 * @param e - The keyboard event
 * @param fieldNode - The ID of the field we're navigating within
 */
export function handleSegmentNavigation(e: KeyboardEvent, fieldNode: HTMLElement | null) {
	focusSegmentBeside(e, fieldNode, getSegments(fieldNode));
}

export function handleTimeSegmentNavigation(e: KeyboardEvent, fieldNode: HTMLElement | null) {
	focusSegmentBeside(e, fieldNode, getTimeSegments(fieldNode));
}

function focusSegmentBeside(
	e: KeyboardEvent,
	fieldNode: HTMLElement | null,
	segments: HTMLElement[]
) {
	const currentTarget = e.currentTarget;
	if (!fieldNode || !isHTMLElement(currentTarget)) return;

	const ordered = getElemDirection(fieldNode) === "rtl" ? sortByPosition(segments) : segments;

	if (e.key === kbd.ARROW_LEFT) {
		getPrevSegment(currentTarget, ordered)?.focus();
	} else if (e.key === kbd.ARROW_RIGHT) {
		getNextSegment(currentTarget, ordered)?.focus();
	}
}

/**
 * Sorts the segments of an RTL field from left to right, the last line first.
 *
 * Reversing them isn't enough, as not every RTL field runs from right to left: an Arabic
 * date does, but inline segments of a Hebrew date or of a time keep the order of the digits.
 *
 * @param segments - The list of segments to sort
 */
function sortByPosition(segments: HTMLElement[]) {
	return segments
		.map((node) => ({ node, rect: node.getBoundingClientRect() }))
		.sort((a, b) => {
			const middle = a.rect.top + a.rect.height / 2;
			if (middle < b.rect.top) return 1;
			if (middle > b.rect.bottom) return -1;
			return a.rect.left - b.rect.left;
		})
		.map(({ node }) => node);
}

/**
 * Retrieves the next segment in the list of segments relative to the provided node.
 *
 * @param node - The node we're starting from
 * @param segments - The list of candidate segments to navigate through
 */
export function getNextSegment(node: HTMLElement, segments: HTMLElement[]) {
	const index = segments.indexOf(node);
	if (index === segments.length - 1 || index === -1) return null;
	const nextIndex = index + 1;
	const nextSegment = segments[nextIndex];
	return nextSegment;
}

/**
 * Retrieves the previous segment in the list of segments relative to the provided node.
 *
 * @param node - The node we're starting from
 * @param segments - The list of candidate segments to navigate through
 */
export function getPrevSegment(node: HTMLElement, segments: HTMLElement[]) {
	const index = segments.indexOf(node);
	if (index === 0 || index === -1) return null;
	const prevIndex = index - 1;
	const prevSegment = segments[prevIndex];
	return prevSegment;
}

/**
 * Retrieves an object containing the next and previous segments relative to the current node.
 *
 * @param startingNode - The node we're starting from
 * @param fieldNode - The ID of the field we're navigating within
 */
export function getPrevNextSegments(startingNode: HTMLElement, fieldNode: HTMLElement | null) {
	const segments = getSegments(fieldNode);
	if (!segments.length) {
		return {
			next: null,
			prev: null,
		};
	}
	return {
		next: getNextSegment(startingNode, segments),
		prev: getPrevSegment(startingNode, segments),
	};
}

export function getPrevNextTimeSegments(startingNode: HTMLElement, fieldNode: HTMLElement | null) {
	const segments = getTimeSegments(fieldNode);
	if (!segments.length) {
		return {
			next: null,
			prev: null,
		};
	}
	return {
		next: getNextSegment(startingNode, segments),
		prev: getPrevSegment(startingNode, segments),
	};
}

/**
 * Shifts the focus to the next segment in the list of segments
 * within the field identified by the provided ID.
 */
export function moveToNextSegment(e: KeyboardEvent, fieldNode: HTMLElement | null) {
	const node = e.currentTarget;
	if (!isHTMLElement(node)) return;
	const { next } = getPrevNextSegments(node, fieldNode);
	if (!next) return;
	next.focus();
}

export function moveToNextTimeSegment(e: KeyboardEvent, fieldNode: HTMLElement | null) {
	const node = e.currentTarget;
	if (!isHTMLElement(node)) return;
	const { next } = getPrevNextTimeSegments(node, fieldNode);
	if (!next) return;
	next.focus();
}

export function moveToPrevTimeSegment(e: KeyboardEvent, fieldNode: HTMLElement | null) {
	const node = e.currentTarget;
	if (!isHTMLElement(node)) return;
	const { prev } = getPrevNextTimeSegments(node, fieldNode);
	if (!prev) return;
	prev.focus();
}

/**
 * Shifts the focus to the previous segment in the list of segments
 * within the field identified by the provided ID. If this is the first
 * segment, focus will not be shifted.
 */
export function moveToPrevSegment(e: KeyboardEvent, fieldNode: HTMLElement | null) {
	const node = e.currentTarget;
	if (!isHTMLElement(node)) return;
	const { prev } = getPrevNextSegments(node, fieldNode);
	if (!prev) return;
	prev.focus();
}

export function isSegmentNavigationKey(key: string) {
	if (key === kbd.ARROW_RIGHT || key === kbd.ARROW_LEFT) return true;
	return false;
}

/**
 * Retrieves all the interactive segments within the field identified by the provided ID.
 */
export function getSegments(fieldNode: HTMLElement | null) {
	if (!fieldNode) return [];
	const segments = Array.from(fieldNode.querySelectorAll("[data-segment]")).filter(
		(el): el is HTMLElement => {
			if (!isHTMLElement(el)) return false;
			const segment = el.dataset.segment;
			if (segment === "trigger") return true;
			if (!isAnySegmentPart(segment) || segment === "literal") return false;
			return true;
		}
	);
	return segments;
}

export function getTimeSegments(fieldNode: HTMLElement | null) {
	if (!fieldNode) return [];
	const segments = Array.from(fieldNode.querySelectorAll("[data-segment]")).filter(
		(el): el is HTMLElement => {
			if (!isHTMLElement(el)) return false;
			const segment = el.dataset.segment;
			if (segment === "trigger") return true;
			if (segment === "literal") return false;
			return true;
		}
	);
	return segments;
}

export function getFirstTimeSegment(fieldNode: HTMLElement | null) {
	return getTimeSegments(fieldNode)[0];
}

/**
 * Get the first interactive segment within the field identified by the provided ID.
 */
export function getFirstSegment(fieldNode: HTMLElement | null) {
	return getSegments(fieldNode)[0];
}
