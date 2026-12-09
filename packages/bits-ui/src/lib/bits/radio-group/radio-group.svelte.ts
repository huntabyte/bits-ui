import { attachRef, type ReadableBoxedValues, type WritableBoxedValues } from "svelte-toolbelt";
import { Context, watch } from "runed";
import type {
	BitsFocusEvent,
	BitsKeyboardEvent,
	BitsMouseEvent,
	RefAttachment,
	WithRefOpts,
} from "#lib/internal/types.js";
import {
	createBitsAttrs,
	getAriaChecked,
	boolToEmptyStrOrUndef,
	boolToStr,
} from "#lib/internal/attrs.js";
import type { HTMLInputAttributes } from "svelte/elements";
import type { Orientation } from "#lib/shared/index.js";
import { kbd } from "#lib/internal/kbd.js";
import { RovingFocusGroup } from "#lib/internal/roving-focus-group.js";
import { cssEscape } from "#lib/internal/css-escape.js";
import { registerBitAgent } from "#lib/internal/agent-hook.js";

const radioGroupAttrs = createBitsAttrs({
	component: "radio-group",
	parts: ["root", "item"],
});

const RadioGroupRootContext = new Context<RadioGroupRootState>("RadioGroup.Root");

interface RadioGroupRootStateOpts
	extends
		WithRefOpts,
		ReadableBoxedValues<{
			disabled: boolean;
			required: boolean;
			loop: boolean;
			orientation: Orientation;
			name: string | undefined;
			readonly: boolean;
			autocomplete: HTMLInputAttributes["autocomplete"];
		}>,
		WritableBoxedValues<{ value: string }> {}
export class RadioGroupRootState {
	static create(opts: RadioGroupRootStateOpts) {
		return RadioGroupRootContext.set(new RadioGroupRootState(opts));
	}

	readonly opts: RadioGroupRootStateOpts;
	readonly hasValue = $derived.by(() => this.opts.value.current !== "");
	readonly rovingFocusGroup: RovingFocusGroup;
	readonly attachment: RefAttachment;
	/**
	 * Whether focus is currently being moved by keyboard navigation within the
	 * group. Items only select on focus during keyboard navigation — pointer
	 * (and programmatic) focus waits for the click to commit the selection.
	 */
	isKeyboardNavigating = false;

	constructor(opts: RadioGroupRootStateOpts) {
		this.opts = opts;
		this.attachment = attachRef(this.opts.ref);
		this.rovingFocusGroup = new RovingFocusGroup({
			rootNode: this.opts.ref,
			candidateAttr: radioGroupAttrs.item,
			rootAttr: radioGroupAttrs.root,
			loop: this.opts.loop,
			orientation: this.opts.orientation,
		});

		registerBitAgent(this, {
			component: "radio-group",
			closed: true,
			getElements: () => [this.opts.ref.current],
			isDisabled: () => this.opts.disabled.current || this.opts.readonly.current,
			getState: () => ({
				value: this.opts.value.current,
				...(this.opts.required.current ? { required: true } : {}),
			}),
			getItems: () => {
				const root = this.opts.ref.current;
				if (!root) return [];
				const doc = root.ownerDocument;
				return Array.from(
					root.querySelectorAll<HTMLElement>(radioGroupAttrs.selector("item"))
				).map((el) => {
					const val = el.getAttribute("data-value") ?? "";
					const labelFor = el.id
						? doc.querySelector<HTMLElement>(`label[for="${cssEscape(el.id)}"]`)
						: null;
					const enclosingLabel = el.closest("label");
					return {
						value: val,
						label: el.getAttribute("aria-label")?.trim() || undefined,
						element: el,
						labelElement: labelFor ?? enclosingLabel ?? el,
						...(el.hasAttribute("data-disabled") ? { disabled: true } : {}),
					};
				});
			},
			actions: {
				setValue: (val: unknown) => {
					if (this.opts.disabled.current || this.opts.readonly.current) return;
					this.setValue(String(val ?? ""));
				},
			},
		});
	}

	isChecked(value: string) {
		return this.opts.value.current === value;
	}

	setValue(value: string) {
		this.opts.value.current = value;
	}

	readonly props = $derived.by(
		() =>
			({
				id: this.opts.id.current,
				role: "radiogroup",
				"aria-required": boolToStr(this.opts.required.current),
				"aria-disabled": boolToStr(this.opts.disabled.current),
				"aria-readonly": this.opts.readonly.current ? "true" : undefined,
				"data-disabled": boolToEmptyStrOrUndef(this.opts.disabled.current),
				"data-readonly": boolToEmptyStrOrUndef(this.opts.readonly.current),
				"data-orientation": this.opts.orientation.current,
				[radioGroupAttrs.root]: "",
				...this.attachment,
			}) as const
	);
}

interface RadioGroupItemStateOpts
	extends
		WithRefOpts,
		ReadableBoxedValues<{
			disabled: boolean;
			value: string;
		}> {}

export class RadioGroupItemState {
	static create(opts: RadioGroupItemStateOpts) {
		return new RadioGroupItemState(opts, RadioGroupRootContext.get());
	}

	readonly opts: RadioGroupItemStateOpts;
	readonly root: RadioGroupRootState;
	readonly attachment: RefAttachment;
	readonly checked = $derived.by(() => this.root.opts.value.current === this.opts.value.current);
	readonly #isDisabled = $derived.by(
		() => this.opts.disabled.current || this.root.opts.disabled.current
	);
	readonly #isReadonly = $derived.by(() => this.root.opts.readonly.current);
	readonly #isChecked = $derived.by(() => this.root.isChecked(this.opts.value.current));
	#tabIndex = $state(-1);

	constructor(opts: RadioGroupItemStateOpts, root: RadioGroupRootState) {
		this.opts = opts;
		this.root = root;
		this.attachment = attachRef(this.opts.ref);

		if (this.opts.value.current === this.root.opts.value.current) {
			this.root.rovingFocusGroup.setCurrentTabStopId(this.opts.id.current);
			this.#tabIndex = 0;
		} else if (!this.root.opts.value.current) {
			this.#tabIndex = 0;
		}

		$effect(() => {
			this.#tabIndex = this.root.rovingFocusGroup.getTabIndex(this.opts.ref.current);
		});

		watch([() => this.opts.value.current, () => this.root.opts.value.current], () => {
			if (this.opts.value.current === this.root.opts.value.current) {
				this.root.rovingFocusGroup.setCurrentTabStopId(this.opts.id.current);
				this.#tabIndex = 0;
			}
		});

		this.onclick = this.onclick.bind(this);
		this.onkeydown = this.onkeydown.bind(this);
		this.onfocus = this.onfocus.bind(this);
	}

	onclick(_: BitsMouseEvent) {
		if (this.opts.disabled.current || this.#isReadonly) return;
		this.root.setValue(this.opts.value.current);
	}

	onfocus(_: BitsFocusEvent) {
		if (!this.root.hasValue || this.#isReadonly) return;
		if (!this.root.isKeyboardNavigating) return;
		this.root.setValue(this.opts.value.current);
	}

	onkeydown(e: BitsKeyboardEvent) {
		if (this.#isDisabled) return;
		if (e.key === kbd.SPACE) {
			e.preventDefault();
			if (!this.#isReadonly) {
				this.root.setValue(this.opts.value.current);
			}
			return;
		}
		// `handleKeydown` moves focus synchronously, so the flag is observed by
		// the newly focused item's `onfocus` before it resets.
		this.root.isKeyboardNavigating = true;
		try {
			this.root.rovingFocusGroup.handleKeydown(this.opts.ref.current, e, true);
		} finally {
			this.root.isKeyboardNavigating = false;
		}
	}

	readonly snippetProps = $derived.by(() => ({ checked: this.#isChecked }));

	readonly props = $derived.by(
		() =>
			({
				id: this.opts.id.current,
				disabled: this.#isDisabled ? true : undefined,
				"data-value": this.opts.value.current,
				"data-orientation": this.root.opts.orientation.current,
				"data-disabled": boolToEmptyStrOrUndef(this.#isDisabled),
				"data-readonly": boolToEmptyStrOrUndef(this.#isReadonly),
				"data-state": this.#isChecked ? "checked" : "unchecked",
				"aria-checked": getAriaChecked(this.#isChecked, false),
				[radioGroupAttrs.item]: "",
				type: "button",
				role: "radio",
				tabindex: this.#tabIndex,
				//
				onkeydown: this.onkeydown,
				onfocus: this.onfocus,
				onclick: this.onclick,
				...this.attachment,
			}) as const
	);
}

export class RadioGroupInputState {
	static create() {
		return new RadioGroupInputState(RadioGroupRootContext.get());
	}

	readonly root: RadioGroupRootState;
	readonly shouldRender = $derived.by(() => this.root.opts.name.current !== undefined);

	constructor(root: RadioGroupRootState) {
		this.root = root;
		this.onfocus = this.onfocus.bind(this);
	}

	onfocus(_: BitsFocusEvent) {
		this.root.rovingFocusGroup.focusCurrentTabStop();
	}

	readonly props = $derived.by(
		() =>
			({
				name: this.root.opts.name.current,
				value: this.root.opts.value.current,
				required: this.root.opts.required.current,
				disabled: this.root.opts.disabled.current,
				autocomplete: this.root.opts.autocomplete.current,
				onfocus: this.onfocus,
			}) as const
	);
}
