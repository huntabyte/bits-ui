import type { OnChangeFn, Without } from "#lib/internal/types.js";
import type {
	BitsPrimitiveInputAttributes,
	WithChild,
	WithoutChildren,
} from "#lib/shared/index.js";

export type InputRootPropsWithoutHTML = WithoutChildren<
	WithChild<
		{
			/**
			 * The current string value of the input.
			 * Bindable via `bind:value`.
			 */
			value?: string;

			/**
			 * Callback fired when the value changes.
			 */
			onValueChange?: OnChangeFn<string>;

			/**
			 * Whether the input is disabled.
			 *
			 * @defaultValue false
			 */
			disabled?: boolean;

			/**
			 * Whether the input is read-only.
			 *
			 * @defaultValue false
			 */
			readonly?: boolean;

			/**
			 * Whether the input is required.
			 *
			 * @defaultValue false
			 */
			required?: boolean;
		},
		{ _default: never },
		HTMLInputElement
	>
>;

export type InputRootProps = InputRootPropsWithoutHTML &
	Without<BitsPrimitiveInputAttributes, InputRootPropsWithoutHTML>;
