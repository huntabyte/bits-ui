import { attachRef, type ReadableBoxedValues, type WritableBoxedValues } from "svelte-toolbelt";
import { registerBitAgent } from "#lib/internal/agent-hook.js";
import { boolToEmptyStrOrUndef, createBitsAttrs } from "#lib/internal/attrs.js";
import type { BitsEvent, RefAttachment } from "#lib/internal/types.js";

const textareaAttrs = createBitsAttrs({
	component: "textarea",
	parts: ["root"],
});

interface TextareaRootStateOpts
	extends
		ReadableBoxedValues<{
			id: string;
			disabled: boolean;
			readonly: boolean;
			required: boolean;
			placeholder: string | undefined;
		}>,
		WritableBoxedValues<{
			ref: HTMLTextAreaElement | null;
			value: string;
		}> {}

export class TextareaRootState {
	static create(opts: TextareaRootStateOpts) {
		return new TextareaRootState(opts);
	}

	readonly opts: TextareaRootStateOpts;
	readonly attachment: RefAttachment<HTMLTextAreaElement>;

	constructor(opts: TextareaRootStateOpts) {
		this.opts = opts;
		this.attachment = attachRef(this.opts.ref);
		this.oninput = this.oninput.bind(this);

		registerBitAgent(this, {
			component: "textarea",
			getElements: () => [this.opts.ref.current],
			isDisabled: () => this.opts.disabled.current || this.opts.readonly.current,
			getState: () => ({
				value: this.opts.value.current,
				...(this.opts.placeholder.current
					? { placeholder: this.opts.placeholder.current }
					: {}),
				...(this.opts.required.current ? { required: true } : {}),
			}),
			actions: {
				setValue: (val: unknown) => {
					if (this.opts.disabled.current || this.opts.readonly.current) return;
					const next = val == null ? "" : String(val);
					this.opts.value.current = next;
					const el = this.opts.ref.current;
					if (el) {
						if (el.value !== next) {
							el.value = next;
						}
						el.dispatchEvent(new Event("input", { bubbles: true }));
						el.dispatchEvent(new Event("change", { bubbles: true }));
					}
				},
				clear: () => {
					if (this.opts.disabled.current || this.opts.readonly.current) return;
					this.opts.value.current = "";
					const el = this.opts.ref.current;
					if (el) {
						if (el.value !== "") {
							el.value = "";
						}
						el.dispatchEvent(new Event("input", { bubbles: true }));
						el.dispatchEvent(new Event("change", { bubbles: true }));
					}
				},
			},
		});
	}

	oninput(e: BitsEvent<Event, HTMLTextAreaElement>) {
		if (this.opts.disabled.current || this.opts.readonly.current) return;
		if (this.opts.value.current !== e.currentTarget.value) {
			this.opts.value.current = e.currentTarget.value;
		}
	}

	readonly props = $derived.by(
		() =>
			({
				id: this.opts.id.current,
				value: this.opts.value.current,
				disabled: this.opts.disabled.current || undefined,
				readonly: this.opts.readonly.current || undefined,
				required: this.opts.required.current || undefined,
				placeholder: this.opts.placeholder.current,
				"data-disabled": boolToEmptyStrOrUndef(this.opts.disabled.current),
				"data-readonly": boolToEmptyStrOrUndef(this.opts.readonly.current),
				"data-required": boolToEmptyStrOrUndef(this.opts.required.current),
				"data-filled": boolToEmptyStrOrUndef(this.opts.value.current.length > 0),
				[textareaAttrs.root]: "",
				oninput: this.oninput,
				...this.attachment,
			}) as const
	);
}
