import removeMd from "remove-markdown";
import { agentDocs, componentDocs, docs, typeHelperDocs, utilityDocs } from "#content/index.js";

function cleanContent(raw: string): string {
	let content = removeMd(raw, {
		replaceLinksWithURL: true,
		gfm: true,
		useImgAltText: true,
	});

	content = content.replace(/```[\s\S]*?```/g, "");
	content = content.replace(/`[^`]+`/g, "");
	content = content.replace(/\s+/g, " ").trim();
	content = content.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
	content = content.replace(/#{1,6}\s*/g, "");
	content = content.replace(/\*{1,2}([^*]+)\*{1,2}/g, "$1");

	return content;
}

export function buildDocsIndex() {
	const components = componentDocs.map((doc) => {
		return {
			title: doc.title,
			content: cleanContent(doc.raw),
			description: doc.description,
			href: `/docs/components/${doc.slug}`,
		};
	});

	const utilities = utilityDocs.map((doc) => {
		return {
			title: doc.title,
			content: cleanContent(doc.raw),
			description: doc.description,
			href: `/docs/utilities/${doc.slug}`,
		};
	});

	const typeHelpers = typeHelperDocs.map((doc) => {
		return {
			title: doc.title,
			content: cleanContent(doc.raw),
			description: doc.description,
			href: `/docs/type-helpers/${doc.slug}`,
		};
	});

	const agents = agentDocs.map((doc) => {
		return {
			title: doc.title,
			content: cleanContent(doc.raw),
			description: doc.description,
			href: `/docs/agents/${doc.slug}`,
		};
	});

	const mainPages = docs.map((doc) => {
		return {
			title: doc.title,
			content: cleanContent(doc.raw),
			description: doc.description,
			href: `/docs/${doc.slug}`,
		};
	});

	return [...agents, ...components, ...utilities, ...typeHelpers, ...mainPages];
}
