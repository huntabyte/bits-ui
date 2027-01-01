import { readdirSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

it("does not emit colliding declarations for component and rune modules", () => {
	const dir = dirname(fileURLToPath(import.meta.url));
	const files = readdirSync(dir);
	const components = new Set(
		files
			.filter((file) => file.endsWith(".svelte"))
			.map((file) => file.slice(0, -".svelte".length))
	);
	const collisions = files
		.filter((file) => file.endsWith(".svelte.ts"))
		.map((file) => file.slice(0, -".svelte.ts".length))
		.filter((name) => components.has(name));

	expect(collisions).toEqual([]);
});
