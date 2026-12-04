import type { OnChangeFn, Without } from "#lib/internal/types.js";
import type {
	BitsPrimitiveTextareaAttributes,
	WithChild,
	WithoutChildren,
} from "#lib/shared/index.js";

export type TextareaRootPropsWithoutHTML = WithoutChildren<
	WithChild<
		{
			/**
			 * The current string value of the textarea.
			 * Bindable via `bind:value`.
			 */
			value?: string;

			/**
			 * Callback fired when the value changes.
			 */
			onValueChange?: OnChangeFn<string>;

			/**
			 * Whether the textarea is disabled.
			 *
			 * @defaultValue false
			 */
			disabled?: boolean;

			/**
			 * Whether the textarea is read-only.
			 *
			 * @defaultValue false
			 */
			readonly?: boolean;

			/**
			 * Whether the textarea is required.
			 *
			 * @defaultValue false
			 */
			required?: boolean;
		},
		{ _default: never },
		HTMLTextAreaElement
	>
>;

export type TextareaRootProps = TextareaRootPropsWithoutHTML &
	Without<BitsPrimitiveTextareaAttributes, TextareaRootPropsWithoutHTML>;
