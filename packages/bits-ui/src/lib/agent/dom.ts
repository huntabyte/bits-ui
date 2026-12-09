import { DEV } from "esm-env";
import { warn } from "#lib/internal/warn.js";
import type { BitAgentDescriptor } from "#lib/internal/agent-hook.js";
import type { AgentAttributeMap } from "./types.js";

export const DEFAULT_AGENT_ATTRIBUTES: AgentAttributeMap = {
	confirm: "data-agent-confirm",
	hidden: "data-agent-hidden",
	secret: "data-agent-secret",
	row: "data-agent-row",
	section: "data-agent-section",
};

export function resolveAgentAttributes(overrides?: Partial<AgentAttributeMap>): AgentAttributeMap {
	if (!overrides) return DEFAULT_AGENT_ATTRIBUTES;
	return {
		confirm: overrides.confirm?.trim() || DEFAULT_AGENT_ATTRIBUTES.confirm,
		hidden: overrides.hidden?.trim() || DEFAULT_AGENT_ATTRIBUTES.hidden,
		secret: overrides.secret?.trim() || DEFAULT_AGENT_ATTRIBUTES.secret,
		row: overrides.row?.trim() || DEFAULT_AGENT_ATTRIBUTES.row,
		section: overrides.section?.trim() || DEFAULT_AGENT_ATTRIBUTES.section,
	};
}

const LATCHED_SECRET_ELEMENTS = new WeakSet<Element>();

const SECRET_AUTOCOMPLETE_TOKENS = new Set([
	"one-time-code",
	"current-password",
	"new-password",
	"cc-number",
	"cc-csc",
	"cc-exp",
	"cc-exp-month",
	"cc-exp-year",
]);

const ROLES_NAMED_BY_CONTENT = new Set([
	"button",
	"link",
	"menuitem",
	"menuitemcheckbox",
	"menuitemradio",
	"option",
	"radio",
	"tab",
	"checkbox",
	"switch",
	"treeitem",
]);

const SKIP_TEXT_SELECTOR = "input, select, textarea, [hidden], script, style";

/**
 * Folds text for accent-insensitive, case-insensitive comparison.
 */
export function foldText(text: string): string {
	return text
		.normalize("NFKD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/\s+/g, " ")
		.trim();
}

function escapeRegExp(str: string): string {
	return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Checks whether `needle` matches `haystack` by exact text or whole words (case/accent insensitive).
 */
export function matchesText(haystack: string | undefined, needle: string): boolean {
	if (!haystack) return false;
	const h = foldText(haystack);
	const n = foldText(needle);
	if (!n) return false;
	if (h === n) return true;
	const words = n.split(/\s+/).filter(Boolean);
	if (words.length === 0) return false;
	return words.every((word) => {
		const re = new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(word)}($|[^\\p{L}\\p{N}])`, "u");
		return re.test(h);
	});
}

/**
 * Scores a match: 3 = exact, 2 = starts with, 1 = whole-word match, 0 = no match.
 */
export function scoreTextMatch(haystack: string | undefined, needle: string): number {
	if (!haystack) return 0;
	const h = foldText(haystack);
	const n = foldText(needle);
	if (!n) return 0;
	if (h === n) return 3;
	if (h.startsWith(n) && (h.length === n.length || /[^\p{L}\p{N}]/u.test(h[n.length]!))) return 2;
	if (matchesText(h, n)) return 1;
	return 0;
}

/**
 * Returns true if any element or its ancestor is marked hidden.
 */
export function isAgentHidden(
	elements: (Element | null | undefined)[],
	attrs: AgentAttributeMap = DEFAULT_AGENT_ATTRIBUTES
): boolean {
	const sel = `[${attrs.hidden}]`;
	for (const el of elements) {
		if (el && el.closest(sel)) return true;
	}
	return false;
}

/**
 * Returns true if an element is marked secret or is inherently sensitive
 * (password, one-time-code, credit card).
 */
export function isSecretElement(
	el: Element | null | undefined,
	attrs: AgentAttributeMap = DEFAULT_AGENT_ATTRIBUTES
): boolean {
	if (!el) return false;
	if (LATCHED_SECRET_ELEMENTS.has(el)) return true;
	if (el.closest(`[${attrs.secret}]`)) {
		LATCHED_SECRET_ELEMENTS.add(el);
		return true;
	}
	if (el instanceof HTMLInputElement) {
		if (el.type === "password") {
			LATCHED_SECRET_ELEMENTS.add(el);
			return true;
		}
		const ac = el.getAttribute("autocomplete");
		if (ac) {
			const tokens = ac.toLowerCase().split(/\s+/);
			if (tokens.some((t) => SECRET_AUTOCOMPLETE_TOKENS.has(t) || t.startsWith("cc-"))) {
				LATCHED_SECRET_ELEMENTS.add(el);
				return true;
			}
		}
	}
	return false;
}

export function isAgentSecret(
	elements: (Element | null | undefined)[],
	attrs: AgentAttributeMap = DEFAULT_AGENT_ATTRIBUTES
): boolean {
	return elements.some((el) => isSecretElement(el, attrs));
}

/**
 * Collects distinct confirm messages covering any of the given elements.
 */
export function getConfirmMessage(
	elements: (Element | null | undefined)[],
	attrs: AgentAttributeMap = DEFAULT_AGENT_ATTRIBUTES
): string | undefined {
	const sel = `[${attrs.confirm}]`;
	const messages = new Set<string>();
	for (const el of elements) {
		if (!el) continue;
		const marked = el.closest(sel);
		if (marked) {
			const raw = marked.getAttribute(attrs.confirm)?.trim() ?? "";
			messages.add(raw.slice(0, 200) || "This action requires human confirmation.");
		}
	}
	return messages.size > 0 ? [...messages].join("; ") : undefined;
}

/**
 * Dev-only check warning once about misspelled `data-agent-*` attributes.
 */
export function warnMisspelledAgentMarks(
	elements: (Element | null | undefined)[],
	attrs: AgentAttributeMap = DEFAULT_AGENT_ATTRIBUTES
): void {
	if (!DEV) return;
	const validMarks = new Set([
		attrs.confirm,
		attrs.hidden,
		attrs.secret,
		attrs.row,
		attrs.section,
	]);
	for (const el of elements) {
		if (!el) continue;
		let curr: Element | null = el;
		while (curr) {
			for (const attr of curr.attributes) {
				if (attr.name.startsWith("data-agent-") && !validMarks.has(attr.name)) {
					warn(
						`Unknown attribute "${attr.name}". Valid agent marks are: ${[...validMarks].join(", ")}.`
					);
				}
			}
			curr = curr.parentElement;
		}
	}
}

/**
 * Checks whether an element is currently visible and reachable by a person.
 */
export function isElementVisible(el: Element | null | undefined): boolean {
	if (!el || !el.isConnected) return false;
	if (el.hasAttribute("hidden")) return false;
	if (el.getAttribute("aria-hidden") === "true") return false;
	if (el instanceof HTMLInputElement && el.type === "hidden") return false;

	// Check ancestor hidden / aria-hidden / closed <details>
	let curr: Element | null = el;
	while (curr) {
		if (curr.hasAttribute("hidden") || curr.getAttribute("aria-hidden") === "true") {
			return false;
		}
		if (curr.tagName === "DETAILS" && !curr.hasAttribute("open")) {
			const summary = curr.querySelector(":scope > summary");
			if (!summary || !summary.contains(el)) {
				return false;
			}
		}
		curr = curr.parentElement;
	}

	const win = el.ownerDocument?.defaultView;
	if (win?.getComputedStyle) {
		let node: Element | null = el;
		while (node) {
			const style = win.getComputedStyle(node);
			if (style.display === "none") return false;
			if (node === el && (style.visibility === "hidden" || style.visibility === "collapse")) {
				return false;
			}
			node = node.parentElement;
		}
	}

	return true;
}

/**
 * Checks whether an element sits inside an `inert` subtree (e.g. page behind a modal dialog).
 */
export function isElementInert(el: Element | null | undefined): boolean {
	if (!el) return false;
	return Boolean(el.closest("[inert]"));
}

/**
 * Checks whether an element is disabled or read-only.
 */
export function isElementDisabled(el: Element | null | undefined): boolean {
	if (!el) return false;
	if (isElementInert(el)) return true;
	if (
		el instanceof HTMLButtonElement ||
		el instanceof HTMLInputElement ||
		el instanceof HTMLTextAreaElement ||
		el instanceof HTMLSelectElement
	) {
		if (el.disabled) return true;
	}
	if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.readOnly) {
		return true;
	}
	if (
		el.getAttribute("aria-disabled") === "true" ||
		el.getAttribute("aria-readonly") === "true" ||
		el.hasAttribute("data-disabled") ||
		el.hasAttribute("data-readonly")
	) {
		return true;
	}
	const fieldset = el.closest("fieldset[disabled]");
	if (fieldset) {
		const legend = fieldset.querySelector(":scope > legend");
		if (!legend || !legend.contains(el)) return true;
	}
	return false;
}

/**
 * Extracts visible text from an element while skipping hidden nodes, inputs, and hidden-marked elements.
 */
export function getVisibleText(
	el: Element,
	skip: Element[] = [],
	attrs: AgentAttributeMap = DEFAULT_AGENT_ATTRIBUTES
): string {
	let out = "";
	const walk = (node: Node) => {
		for (const child of node.childNodes) {
			if (child.nodeType === Node.TEXT_NODE) {
				out += child.textContent ?? "";
			} else if (child instanceof Element) {
				if (
					skip.includes(child) ||
					child.matches(SKIP_TEXT_SELECTOR) ||
					child.hasAttribute(attrs.hidden) ||
					child.getAttribute("aria-hidden") === "true"
				) {
					continue;
				}
				const before = out;
				out = "";
				walk(child);
				const piece = out.trim();
				out = piece ? `${before} ${piece} ` : before;
			}
		}
	};
	walk(el);
	return out.replace(/\s+/g, " ").trim();
}

function getElementsByIds(
	root: Document | ShadowRoot,
	ids: string | null,
	attrs: AgentAttributeMap = DEFAULT_AGENT_ATTRIBUTES
): Element[] {
	if (!ids) return [];
	const out: Element[] = [];
	for (const id of ids.split(/\s+/)) {
		if (!id) continue;
		const found = root.getElementById(id);
		if (found && !isAgentHidden([found], attrs)) {
			out.push(found);
		}
	}
	return out;
}

function roleOf(el: Element): string {
	const explicit = el.getAttribute("role")?.trim().toLowerCase();
	if (explicit) return explicit;
	const tag = el.tagName.toLowerCase();
	if (tag === "button") return "button";
	if (tag === "a" && el.hasAttribute("href")) return "link";
	if (tag === "input") {
		const type = (el as HTMLInputElement).type;
		if (type === "checkbox") return "checkbox";
		if (type === "radio") return "radio";
		if (type === "button" || type === "submit" || type === "reset") return "button";
		return "textbox";
	}
	if (tag === "textarea") return "textbox";
	if (tag === "select") return "combobox";
	return "";
}

/**
 * Resolves a component's accessible name, respecting `data-agent-hidden`.
 */
export function getAccessibleName(
	el: Element | null | undefined,
	attrs: AgentAttributeMap = DEFAULT_AGENT_ATTRIBUTES
): string | undefined {
	if (!el || isAgentHidden([el], attrs)) return undefined;
	const root = el.getRootNode();
	const docRoot =
		root instanceof Document || root instanceof ShadowRoot ? root : el.ownerDocument;

	// 1. aria-labelledby
	const labelledBy = getElementsByIds(docRoot, el.getAttribute("aria-labelledby"), attrs);
	if (labelledBy.length > 0) {
		const text = labelledBy
			.map((node) => getVisibleText(node, [], attrs))
			.filter(Boolean)
			.join(" ")
			.trim();
		if (text) return text;
	}

	// 2. aria-label
	const ariaLabel = el.getAttribute("aria-label")?.trim();
	if (ariaLabel) return ariaLabel;

	// 3. Associated <label> elements (native .labels or [for="id"])
	const labels: Element[] = [];
	if ("labels" in el && (el as HTMLInputElement).labels) {
		for (const label of (el as HTMLInputElement).labels!) {
			if (!isAgentHidden([label], attrs)) labels.push(label);
		}
	}
	if (labels.length === 0 && el.id) {
		const escaped =
			typeof CSS !== "undefined" && typeof CSS.escape === "function"
				? CSS.escape(el.id)
				: el.id.replace(/["\\]/g, "\\$&");
		for (const label of docRoot.querySelectorAll(`label[for="${escaped}"]`)) {
			if (!isAgentHidden([label], attrs)) labels.push(label);
		}
	}
	if (labels.length === 0) {
		const wrappingLabel = el.closest("label");
		if (wrappingLabel && !isAgentHidden([wrappingLabel], attrs)) {
			labels.push(wrappingLabel);
		}
	}
	if (labels.length > 0) {
		const text = labels
			.map((label) => getVisibleText(label, [el], attrs))
			.filter(Boolean)
			.join(" ")
			.trim();
		if (text) return text;
	}

	// 4. Text content for content-named roles (buttons, links, triggers, tabs, checkboxes, switches)
	const role = roleOf(el);
	if (ROLES_NAMED_BY_CONTENT.has(role)) {
		const text = getVisibleText(el, [], attrs);
		if (text) return text;
	}

	// 5. Fallback to placeholder or title
	const placeholder = el.getAttribute("placeholder")?.trim();
	if (placeholder) return placeholder;

	const title = el.getAttribute("title")?.trim();
	if (title) return title;

	return undefined;
}

/**
 * Resolves the enclosing labelled section path (outermost first), e.g. `["Billing", "Tax Details"]`.
 */
export function getSectionPath(
	el: Element | null | undefined,
	attrs: AgentAttributeMap = DEFAULT_AGENT_ATTRIBUTES
): string[] {
	if (!el) return [];
	const sections: string[] = [];
	let curr = el.parentElement;

	while (curr && curr !== el.ownerDocument?.body) {
		if (curr.hasAttribute(attrs.hidden)) return [];

		let label: string | undefined;
		const tag = curr.tagName.toLowerCase();
		const role = curr.getAttribute("role");
		const explicitSection = curr.getAttribute(attrs.section)?.trim();

		if (explicitSection) {
			label = explicitSection;
		} else if (tag === "fieldset") {
			const legend = curr.querySelector(":scope > legend");
			if (legend && !isAgentHidden([legend], attrs)) {
				label = getVisibleText(legend, [], attrs);
			}
		} else if (role === "tabpanel") {
			const root = curr.getRootNode();
			const docRoot =
				root instanceof Document || root instanceof ShadowRoot ? root : curr.ownerDocument;
			const labelledBy = getElementsByIds(
				docRoot,
				curr.getAttribute("aria-labelledby"),
				attrs
			);
			label =
				labelledBy
					.map((n) => getVisibleText(n, [], attrs))
					.join(" ")
					.trim() || undefined;
			if (!label) label = curr.getAttribute("aria-label")?.trim() || undefined;
		} else if (curr.hasAttribute("data-accordion-item")) {
			const trigger = curr.querySelector("[data-accordion-trigger]");
			if (trigger && !isAgentHidden([trigger], attrs)) {
				label = getVisibleText(trigger, [], attrs);
			}
		} else if (curr.hasAttribute("data-collapsible-root")) {
			const trigger = curr.querySelector("[data-collapsible-trigger]");
			if (trigger && !isAgentHidden([trigger], attrs)) {
				label = getVisibleText(trigger, [], attrs);
			}
		} else if (
			tag === "section" ||
			tag === "article" ||
			tag === "aside" ||
			tag === "form" ||
			role === "region" ||
			role === "dialog" ||
			role === "alertdialog"
		) {
			const root = curr.getRootNode();
			const docRoot =
				root instanceof Document || root instanceof ShadowRoot ? root : curr.ownerDocument;
			const labelledBy = getElementsByIds(
				docRoot,
				curr.getAttribute("aria-labelledby"),
				attrs
			);
			label =
				labelledBy
					.map((n) => getVisibleText(n, [], attrs))
					.join(" ")
					.trim() ||
				curr.getAttribute("aria-label")?.trim() ||
				undefined;
			if (!label && (tag === "section" || tag === "article")) {
				const heading = curr.querySelector(
					":scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > header h1, :scope > header h2, :scope > header h3"
				);
				if (heading && !isAgentHidden([heading], attrs)) {
					label = getVisibleText(heading, [], attrs);
				}
			}
		}

		if (label && sections[sections.length - 1] !== label) {
			sections.push(label);
		}
		curr = curr.parentElement;
	}

	return sections.reverse();
}

/**
 * Extracts contextual row text for a control inside a table row or list row (e.g. `"Jane Doe"` next to an Actions menu).
 */
export function getRowContext(
	el: Element | null | undefined,
	ownLabel?: string,
	attrs: AgentAttributeMap = DEFAULT_AGENT_ATTRIBUTES
): string | undefined {
	if (!el) return undefined;
	const rowEl = el.closest(`tr, [role="row"], [${attrs.row}]`);
	if (!rowEl || isAgentHidden([rowEl], attrs)) return undefined;

	const explicitRow = rowEl.getAttribute(attrs.row)?.trim();
	if (explicitRow) {
		if (ownLabel && foldText(explicitRow) === foldText(ownLabel)) return undefined;
		return explicitRow.slice(0, 120);
	}

	const interactive = Array.from(
		rowEl.querySelectorAll(
			'button, a[href], input, select, textarea, [role="button"], [role="checkbox"], [role="switch"], [role="combobox"]'
		)
	);
	const text = getVisibleText(rowEl, interactive, attrs);
	if (!text) return undefined;
	if (ownLabel && foldText(text) === foldText(ownLabel)) return undefined;
	return text.slice(0, 120);
}

/**
 * Compares two DOM elements in document order.
 */
export function compareDocumentOrder(
	a: Element | null | undefined,
	b: Element | null | undefined
): number {
	if (a === b) return 0;
	if (!a) return 1;
	if (!b) return -1;
	const pos = a.compareDocumentPosition(b);
	if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
	if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1;
	return 0;
}

/**
 * Sets a native `<input>` or `<textarea>` value using the prototype setter and dispatches
 * `input` + `change` events so Svelte `bind:value` and listeners react properly.
 */
export function setNativeInputValue(
	el: HTMLInputElement | HTMLTextAreaElement,
	value: string
): void {
	const proto =
		el instanceof HTMLTextAreaElement
			? HTMLTextAreaElement.prototype
			: HTMLInputElement.prototype;
	const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
	if (descriptor?.set) {
		descriptor.set.call(el, value);
	} else {
		el.value = value;
	}
	el.dispatchEvent(new Event("input", { bubbles: true }));
	el.dispatchEvent(new Event("change", { bubbles: true }));
}

const NATIVE_CONTROL_SELECTOR = [
	"input:not([type='hidden'])",
	"textarea",
	"select",
	"button",
	"a[href]",
].join(", ");

function isOwnedByRegisteredBit(el: Element, ownedElements: Set<Element>): boolean {
	if (ownedElements.has(el)) return true;
	// Skip Bits UI internal/sub-part controls already driven by their Bits root component
	if (
		el.hasAttribute("data-pin-input-input") ||
		el.hasAttribute("data-bits-floating-content-wrapper") ||
		el.hasAttribute("data-select-trigger") ||
		el.hasAttribute("data-combobox-trigger") ||
		el.hasAttribute("data-combobox-input") ||
		el.hasAttribute("data-command-input") ||
		el.hasAttribute("data-checkbox-root") ||
		el.hasAttribute("data-switch-root") ||
		el.hasAttribute("data-toggle-root") ||
		el.hasAttribute("data-toggle-group-item") ||
		el.hasAttribute("data-radio-group-item") ||
		el.hasAttribute("data-tabs-trigger") ||
		el.hasAttribute("data-accordion-trigger") ||
		el.hasAttribute("data-collapsible-trigger") ||
		el.hasAttribute("data-dialog-trigger") ||
		el.hasAttribute("data-alert-dialog-trigger") ||
		el.hasAttribute("data-popover-trigger") ||
		el.hasAttribute("data-dropdown-menu-trigger") ||
		el.hasAttribute("data-context-menu-trigger") ||
		el.hasAttribute("data-pagination-page") ||
		el.hasAttribute("data-pagination-prev") ||
		el.hasAttribute("data-pagination-next") ||
		el.hasAttribute("data-rating-group-item") ||
		el.hasAttribute("data-input-root") ||
		el.hasAttribute("data-textarea-root") ||
		el.hasAttribute("data-button-root")
	) {
		return true;
	}
	// Skip visually hidden proxy inputs used by Bits UI forms
	if (
		el instanceof HTMLInputElement &&
		el.getAttribute("aria-hidden") === "true" &&
		el.tabIndex === -1
	) {
		return true;
	}
	return false;
}

/**
 * Discovers native HTML controls (`<input>`, `<textarea>`, `<select>`, `<button>`, `<a href>`)
 * inside `root` that are not already owned by a registered Bits UI component.
 */
export function discoverNativeControls(
	root: Document | Element,
	ownedElements: Set<Element>,
	attrs: AgentAttributeMap = DEFAULT_AGENT_ATTRIBUTES
): { element: HTMLElement; descriptor: BitAgentDescriptor }[] {
	const found: { element: HTMLElement; descriptor: BitAgentDescriptor }[] = [];
	const nodes = root.querySelectorAll<HTMLElement>(NATIVE_CONTROL_SELECTOR);

	for (const el of nodes) {
		if (isOwnedByRegisteredBit(el, ownedElements)) continue;
		if (isAgentHidden([el], attrs)) continue;
		if (!isElementVisible(el)) continue;

		if (el instanceof HTMLInputElement) {
			if (el.type === "checkbox") {
				found.push({
					element: el,
					descriptor: {
						component: "checkbox",
						getElements: () => [el],
						isDisabled: () => isElementDisabled(el),
						getState: () => ({
							checked: el.indeterminate ? "indeterminate" : el.checked,
							...(el.required ? { required: true } : {}),
						}),
						actions: {
							setChecked: (checked: unknown) => {
								if (isElementDisabled(el)) return;
								el.indeterminate = false;
								el.checked = Boolean(checked);
								el.dispatchEvent(new Event("input", { bubbles: true }));
								el.dispatchEvent(new Event("change", { bubbles: true }));
							},
							toggle: () => {
								if (isElementDisabled(el)) return;
								el.indeterminate = false;
								el.checked = !el.checked;
								el.dispatchEvent(new Event("input", { bubbles: true }));
								el.dispatchEvent(new Event("change", { bubbles: true }));
							},
						},
					},
				});
			} else if (el.type === "radio") {
				found.push({
					element: el,
					descriptor: {
						component: "radio",
						getElements: () => [el],
						isDisabled: () => isElementDisabled(el),
						getState: () => ({ checked: el.checked, value: el.value }),
						actions: {
							setChecked: (checked: unknown) => {
								if (isElementDisabled(el)) return;
								el.checked = Boolean(checked);
								el.dispatchEvent(new Event("input", { bubbles: true }));
								el.dispatchEvent(new Event("change", { bubbles: true }));
							},
						},
					},
				});
			} else if (el.type === "range") {
				found.push({
					element: el,
					descriptor: {
						component: "slider",
						getElements: () => [el],
						isDisabled: () => isElementDisabled(el),
						getState: () => ({
							value: Number(el.value),
							min: el.min !== "" ? Number(el.min) : 0,
							max: el.max !== "" ? Number(el.max) : 100,
							step: el.step !== "" ? Number(el.step) : 1,
						}),
						actions: {
							setValue: (val: unknown) => {
								if (isElementDisabled(el)) return;
								const num = Number(val);
								if (Number.isNaN(num)) {
									throw new Error(
										`Expected a number for slider, got "${String(val)}".`
									);
								}
								setNativeInputValue(el, String(num));
							},
						},
					},
				});
			} else if (el.type === "button" || el.type === "submit" || el.type === "reset") {
				found.push({
					element: el,
					descriptor: {
						component: "button",
						getElements: () => [el],
						isDisabled: () => isElementDisabled(el),
						getState: () => ({}),
						actions: {
							press: () => {
								if (isElementDisabled(el)) return;
								el.click();
							},
						},
					},
				});
			} else {
				const secret = isSecretElement(el, attrs);
				found.push({
					element: el,
					descriptor: {
						component: "input",
						getElements: () => [el],
						isDisabled: () => isElementDisabled(el),
						secret,
						getState: () => ({
							value: el.value,
							...(el.type && el.type !== "text" ? { type: el.type } : {}),
							...(el.placeholder ? { placeholder: el.placeholder } : {}),
							...(el.required ? { required: true } : {}),
						}),
						actions: {
							setValue: (val: unknown) => {
								if (isElementDisabled(el)) return;
								setNativeInputValue(el, val == null ? "" : String(val));
							},
							clear: () => {
								if (isElementDisabled(el)) return;
								setNativeInputValue(el, "");
							},
						},
					},
				});
			}
		} else if (el instanceof HTMLTextAreaElement) {
			found.push({
				element: el,
				descriptor: {
					component: "textarea",
					getElements: () => [el],
					isDisabled: () => isElementDisabled(el),
					getState: () => ({
						value: el.value,
						...(el.placeholder ? { placeholder: el.placeholder } : {}),
						...(el.required ? { required: true } : {}),
					}),
					actions: {
						setValue: (val: unknown) => {
							if (isElementDisabled(el)) return;
							setNativeInputValue(el, val == null ? "" : String(val));
						},
						clear: () => {
							if (isElementDisabled(el)) return;
							setNativeInputValue(el, "");
						},
					},
				},
			});
		} else if (el instanceof HTMLSelectElement) {
			found.push({
				element: el,
				descriptor: {
					component: "select",
					closed: true,
					getElements: () => [el],
					isDisabled: () => isElementDisabled(el),
					getState: () => ({
						value: el.multiple
							? Array.from(el.selectedOptions).map((o) => o.value)
							: el.value,
						...(el.multiple ? { multiple: true } : {}),
						...(el.required ? { required: true } : {}),
					}),
					getItems: () =>
						Array.from(el.options).map((o) => ({
							value: o.value,
							label: o.textContent?.trim() || o.value,
							element: o,
							...(o.disabled || o.closest("optgroup[disabled]")
								? { disabled: true }
								: {}),
						})),
					actions: {
						setValue: (val: unknown) => {
							if (isElementDisabled(el)) return;
							if (el.multiple && Array.isArray(val)) {
								const set = new Set(val.map(String));
								for (const opt of el.options) {
									opt.selected = set.has(opt.value);
								}
							} else {
								el.value = String(val ?? "");
							}
							el.dispatchEvent(new Event("input", { bubbles: true }));
							el.dispatchEvent(new Event("change", { bubbles: true }));
						},
					},
				},
			});
		} else if (el instanceof HTMLButtonElement) {
			// Skip buttons with no accessible name (e.g. unlabeled decorative icon buttons)
			if (!getAccessibleName(el, attrs)) continue;
			found.push({
				element: el,
				descriptor: {
					component: "button",
					getElements: () => [el],
					isDisabled: () => isElementDisabled(el),
					getState: () => ({}),
					actions: {
						press: () => {
							if (isElementDisabled(el)) return;
							el.click();
						},
					},
				},
			});
		} else if (el instanceof HTMLAnchorElement) {
			if (!getAccessibleName(el, attrs)) continue;
			found.push({
				element: el,
				descriptor: {
					component: "link",
					getElements: () => [el],
					isDisabled: () => isElementDisabled(el),
					getState: () => ({ href: el.getAttribute("href") ?? undefined }),
					actions: {
						press: () => {
							if (isElementDisabled(el)) return;
							el.click();
						},
					},
				},
			});
		}
	}

	return found;
}

export const DEFAULT_BUTTON_SELECTOR =
	'button, [role="button"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]';

export const DEFAULT_PRESS_SELECTOR =
	'button, [role="button"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], [data-command-item]';

/**
 * Returns visible text of an element excluding `[<attrs.hidden>]`, `[aria-hidden="true"]`, and `[hidden]`.
 */
export function readAgentLabelText(
	el: Element | null | undefined,
	attrs: AgentAttributeMap = DEFAULT_AGENT_ATTRIBUTES
): string {
	if (!el) return "";
	if (
		el.closest(`[${attrs.hidden}]`) ||
		el.getAttribute("aria-hidden") === "true" ||
		el.hasAttribute("hidden")
	) {
		return "";
	}
	let out = "";
	const walk = (node: Node) => {
		for (const child of node.childNodes) {
			if (child.nodeType === Node.TEXT_NODE) {
				out += child.textContent ?? "";
			} else if (child instanceof Element) {
				if (
					child.hasAttribute(attrs.hidden) ||
					child.getAttribute("aria-hidden") === "true" ||
					child.hasAttribute("hidden")
				) {
					continue;
				}
				const before = out;
				out = "";
				walk(child);
				const piece = out.trim();
				out = piece ? `${before} ${piece} ` : before;
			}
		}
	};
	walk(el);
	return out.replace(/\s+/g, " ").trim();
}

/**
 * Returns labels of clickable buttons/menuitems inside an overlay container.
 */
export function collectChildButtonLabels(
	container: HTMLElement | null | undefined,
	selector = DEFAULT_BUTTON_SELECTOR,
	attrs: AgentAttributeMap = DEFAULT_AGENT_ATTRIBUTES
): string[] {
	if (!container) return [];
	const hiddenSel = `[${attrs.hidden}]`;
	const labels: string[] = [];
	const nodes = container.querySelectorAll<HTMLElement>(selector);
	for (const node of nodes) {
		if (node.closest(hiddenSel) || node.getAttribute("aria-hidden") === "true") {
			continue;
		}
		const text = (node.getAttribute("aria-label") || readAgentLabelText(node, attrs))
			.replace(/\s+/g, " ")
			.trim();
		if (text && !labels.includes(text)) {
			labels.push(text);
		}
	}
	return labels;
}

/**
 * Resolves a single clickable child inside `container` matching `label` (exact match first, then whole-word).
 * Returns `{ match }` on unique match, `{ ambiguous }` on multiple matches, or `{ match: null }` if none.
 */
export function findChildByLabel(
	container: HTMLElement | null | undefined,
	label: unknown,
	selector = DEFAULT_PRESS_SELECTOR,
	attrs: AgentAttributeMap = DEFAULT_AGENT_ATTRIBUTES
): { match: HTMLElement | null; ambiguous?: string[] } {
	if (!container || typeof label !== "string") return { match: null };
	const needle = foldText(label);
	if (!needle) return { match: null };

	const hiddenSel = `[${attrs.hidden}]`;
	const nodes = Array.from(container.querySelectorAll<HTMLElement>(selector)).filter(
		(n) =>
			!n.closest(hiddenSel) && n.getAttribute("aria-hidden") !== "true" && isElementVisible(n)
	);
	const labelOf = (n: HTMLElement) =>
		foldText(n.getAttribute("aria-label") || readAgentLabelText(n, attrs));

	const exactMatches = nodes.filter((n) => labelOf(n) === needle);
	if (exactMatches.length === 1) {
		return { match: exactMatches[0]! };
	}
	if (exactMatches.length > 1) {
		return {
			match: null,
			ambiguous: exactMatches.map(
				(n) => n.getAttribute("aria-label") || readAgentLabelText(n, attrs)
			),
		};
	}

	const wordMatches = nodes.filter((n) => matchesText(labelOf(n), needle));
	if (wordMatches.length === 1) {
		return { match: wordMatches[0]! };
	}
	if (wordMatches.length > 1) {
		return {
			match: null,
			ambiguous: wordMatches.map(
				(n) => n.getAttribute("aria-label") || readAgentLabelText(n, attrs)
			),
		};
	}

	return { match: null };
}

/**
 * Finds and clicks a button/menuitem inside `container` matching `label`.
 */
export function clickChildByLabel(
	container: HTMLElement | null | undefined,
	label: unknown,
	selector = DEFAULT_BUTTON_SELECTOR,
	attrs: AgentAttributeMap = DEFAULT_AGENT_ATTRIBUTES
): void {
	if (!container) {
		throw new Error("Overlay content is not mounted.");
	}
	if (typeof label !== "string") {
		throw new Error("Expected a button or item label string to press.");
	}
	const needle = foldText(label);
	if (!needle) {
		throw new Error("Expected a button or item label to press.");
	}

	const resolved = findChildByLabel(container, label, selector, attrs);
	if (resolved.ambiguous) {
		throw new Error(
			`Ambiguous clickable item "${label}". Matches: ${resolved.ambiguous.join(", ")}.`
		);
	}
	const match = resolved.match;
	if (!match) {
		const available = collectChildButtonLabels(container, selector, attrs).join(", ") || "none";
		throw new Error(`No clickable item "${label}". Available: ${available}.`);
	}
	if (isElementDisabled(match)) {
		throw new Error(`Item "${label}" is disabled.`);
	}
	match.click();
}
