import type { InputRootPropsWithoutHTML } from "bits-ui";
import { childSnippet, refProp } from "#lib/content/api-reference/shared.js";
import { OnStringValueChangeProp } from "./extended-types/shared/index.js";
import {
	defineBooleanProp,
	defineComponentApiSchema,
	defineFunctionProp,
	defineSimpleDataAttr,
	defineStringProp,
} from "../utils.js";

export const root = defineComponentApiSchema<InputRootPropsWithoutHTML>({
	title: "Root",
	description:
		"A headless text input primitive with bindable value state, styling data attributes, and automatic agent registration.",
	props: {
		value: defineStringProp({
			description: "The current string value of the input.",
			bindable: true,
			default: '""',
		}),
		onValueChange: defineFunctionProp({
			description: "A callback function called when the input value changes.",
			definition: OnStringValueChangeProp,
			stringDefinition: "(value: string) => void",
		}),
		disabled: defineBooleanProp({
			description: "Whether the input is disabled.",
			default: false,
		}),
		readonly: defineBooleanProp({
			description: "Whether the input is read-only.",
			default: false,
		}),
		required: defineBooleanProp({
			description: "Whether the input is required for form submission.",
			default: false,
		}),
		ref: refProp({ elType: "HTMLInputElement" }),
		child: childSnippet(),
	},
	dataAttributes: [
		defineSimpleDataAttr({
			name: "input-root",
			description: "Present on the input element.",
		}),
		defineSimpleDataAttr({
			name: "disabled",
			description: "Present when the input is disabled.",
		}),
		defineSimpleDataAttr({
			name: "readonly",
			description: "Present when the input is read-only.",
		}),
		defineSimpleDataAttr({
			name: "required",
			description: "Present when the input is required.",
		}),
		defineSimpleDataAttr({
			name: "filled",
			description: "Present when the input has a non-empty value.",
		}),
	],
});

export const input = [root];
