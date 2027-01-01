import type { AgentComponent } from "bits-ui/experimental/agent";

export function prefersReducedMotion(): boolean {
	if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
	return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function sleep(ms: number): Promise<void> {
	if (ms <= 0 || prefersReducedMotion()) return Promise.resolve();
	return new Promise((resolve) => setTimeout(resolve, ms));
}

export function formatStepCall(action: string, args?: unknown[]): string {
	if (!args || args.length === 0) return `${action}()`;
	const formatted = args.map((arg) => JSON.stringify(arg)).join(", ");
	return `${action}(${formatted})`;
}

export function formatSnapshotValue(item: AgentComponent): string | null {
	if ("value" in item && item.value !== undefined) {
		return JSON.stringify(item.value);
	}
	if ("checked" in item && item.checked !== undefined) {
		return String(item.checked);
	}
	if ("pressed" in item && item.pressed !== undefined) {
		return String(item.pressed);
	}
	if ("open" in item && item.open !== undefined) {
		return item.open ? "open" : "closed";
	}
	if ("page" in item && item.page !== undefined) {
		const pageCount = "pageCount" in item && item.pageCount ? `/${item.pageCount}` : "";
		return `${item.page}${pageCount}`;
	}
	return null;
}

function normalize(text: string | null | undefined): string {
	return (text ?? "")
		.normalize("NFD")
		.replace(/\p{Diacritic}/gu, "")
		.replace(/\s+/g, " ")
		.trim()
		.toLowerCase();
}

function escapeRegExp(str: string): string {
	return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function visibleTextWithoutHidden(el: Element): string {
	const clone = el.cloneNode(true) as Element;
	for (const hidden of clone.querySelectorAll("[data-agent-hidden], [aria-hidden='true']")) {
		hidden.remove();
	}
	return normalize(clone.textContent);
}

function findInScope(scope: ParentNode, leaf: string): HTMLElement | null {
	const needle = normalize(leaf);
	if (!needle) return null;

	// Special component kind targets like "dialog"
	if (needle === "dialog" || needle === "alert-dialog") {
		const dialog = document.querySelector<HTMLElement>('[role="dialog"], [role="alertdialog"]');
		if (dialog) return dialog;
	}

	// 1. Check <label> elements pointing via `for` or wrapping an input/control
	for (const label of scope.querySelectorAll("label")) {
		if (label.closest("[data-agent-hidden]")) continue;
		const text = visibleTextWithoutHidden(label);
		if (text === needle) {
			const htmlFor = label.getAttribute("for");
			if (htmlFor) {
				const target = document.getElementById(htmlFor);
				if (target) return target;
			}
			const nested = label.querySelector<HTMLElement>(
				"input, textarea, select, button, [role='switch'], [role='checkbox']"
			);
			if (nested) return nested;
		}
	}

	// 2. Check [aria-label] or [aria-labelledby]
	const interactiveSelector =
		'input, textarea, select, button, a[href], [role="combobox"], [role="switch"], [role="checkbox"], [role="slider"], [role="radiogroup"], [role="tablist"], [role="group"], [role="dialog"], [role="alertdialog"]';
	const candidates = Array.from(scope.querySelectorAll<HTMLElement>(interactiveSelector)).filter(
		(el) => !el.closest("[data-agent-hidden]")
	);

	for (const el of candidates) {
		const ariaLabel = normalize(el.getAttribute("aria-label"));
		if (ariaLabel === needle) return el;

		const labelledBy = el.getAttribute("aria-labelledby");
		if (labelledBy) {
			const refText = labelledBy
				.split(/\s+/)
				.map((id) => visibleTextWithoutHidden(document.getElementById(id) ?? el))
				.join(" ");
			if (normalize(refText) === needle) return el;
		}
	}

	// 3. Check exact button / link / tab text
	for (const el of candidates) {
		if (el.tagName === "BUTTON" || el.tagName === "A" || el.getAttribute("role") === "tab") {
			if (visibleTextWithoutHidden(el) === needle) return el;
		}
	}

	// 4. Check [data-agent-row] matching row text -> return its action trigger or row
	for (const row of scope.querySelectorAll<HTMLElement>("[data-agent-row]")) {
		if (row.closest("[data-agent-hidden]")) continue;
		const explicit = normalize(row.getAttribute("data-agent-row"));
		const rowText = explicit || visibleTextWithoutHidden(row);
		if (rowText === needle || rowText.includes(needle)) {
			const trigger = row.querySelector<HTMLElement>(
				'[aria-haspopup], button, [role="button"]'
			);
			return trigger ?? row;
		}
	}

	// 5. Whole-word fallback on aria-label or button text
	const wordRe = new RegExp(`\\b${escapeRegExp(needle)}\\b`, "i");
	for (const el of candidates) {
		const ariaLabel = normalize(el.getAttribute("aria-label"));
		if (ariaLabel && wordRe.test(ariaLabel)) return el;
		if (el.tagName === "BUTTON" && wordRe.test(visibleTextWithoutHidden(el))) return el;
	}

	return null;
}

export function findTargetElement(root: ParentNode | null, ref: string): HTMLElement | null {
	if (typeof document === "undefined") return null;
	const parts = ref
		.split(">")
		.map((part) => part.trim())
		.filter(Boolean);
	const leaf = parts[parts.length - 1] ?? ref.trim();

	// Check open portaled dialog/popover first when present
	const openDialog = document.querySelector<HTMLElement>(
		'[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]'
	);
	if (openDialog) {
		const insideDialog = findInScope(openDialog, leaf);
		if (insideDialog) return insideDialog;
	}

	if (root) {
		const insideRoot = findInScope(root, leaf);
		if (insideRoot) return insideRoot;
	}

	return findInScope(document, leaf);
}

export function ringElement(el: HTMLElement | null, options?: { scroll?: boolean }): () => void {
	if (!el) return () => {};
	el.classList.remove("agent-ring-fade");
	el.setAttribute("data-agent-active", "");

	if (options?.scroll) {
		el.scrollIntoView({
			block: "center",
			behavior: prefersReducedMotion() ? "auto" : "smooth",
		});
	}

	let cleared = false;
	return () => {
		if (cleared) return;
		cleared = true;
		el.removeAttribute("data-agent-active");
		if (!prefersReducedMotion()) {
			el.classList.add("agent-ring-fade");
			setTimeout(() => {
				el.classList.remove("agent-ring-fade");
			}, 420);
		}
	};
}
