import type { TextareaRootPropsWithoutHTML } from "bits-ui";
import { childSnippet, refProp } from "#lib/content/api-reference/shared.js";
import { OnStringValueChangeProp } from "./extended-types/shared/index.js";
import {
	defineBooleanProp,
	defineComponentApiSchema,
	defineFunctionProp,
	defineSimpleDataAttr,
	defineStringProp,
} from "../utils.js";

export const root = defineComponentApiSchema<TextareaRootPropsWithoutHTML>({
	title: "Root",
	description:
		"A headless multi-line textarea primitive with bindable value state, styling data attributes, and automatic agent registration.",
	props: {
		value: defineStringProp({
			description: "The current string value of the textarea.",
			bindable: true,
			default: '""',
		}),
		onValueChange: defineFunctionProp({
			description: "A callback function called when the textarea value changes.",
			definition: OnStringValueChangeProp,
			stringDefinition: "(value: string) => void",
		}),
		disabled: defineBooleanProp({
			description: "Whether the textarea is disabled.",
			default: false,
		}),
		readonly: defineBooleanProp({
			description: "Whether the textarea is read-only.",
			default: false,
		}),
		required: defineBooleanProp({
			description: "Whether the textarea is required for form submission.",
			default: false,
		}),
		ref: refProp({ elType: "HTMLTextAreaElement" }),
		child: childSnippet(),
	},
	dataAttributes: [
		defineSimpleDataAttr({
			name: "textarea-root",
			description: "Present on the textarea element.",
		}),
		defineSimpleDataAttr({
			name: "disabled",
			description: "Present when the textarea is disabled.",
		}),
		defineSimpleDataAttr({
			name: "readonly",
			description: "Present when the textarea is read-only.",
		}),
		defineSimpleDataAttr({
			name: "required",
			description: "Present when the textarea is required.",
		}),
		defineSimpleDataAttr({
			name: "filled",
			description: "Present when the textarea has a non-empty value.",
		}),
	],
});

export const textarea = [root];
