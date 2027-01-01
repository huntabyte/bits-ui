<script lang="ts">
	import { Label, Textarea } from "bits-ui";

	let value = $state("");
</script>

<div class="flex w-full max-w-[340px] flex-col gap-1.5">
	<Label.Root for="release-notes-demo" class="text-sm font-medium text-foreground">
		Release notes
	</Label.Root>
	<Textarea.Root
		id="release-notes-demo"
		bind:value
		rows={3}
		placeholder="Summarize what shipped in this release..."
		class="w-full resize-none rounded-card-sm border border-border-input bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-foreground-alt/50 focus:border-foreground focus:outline-hidden data-filled:border-dark-40"
	/>
</div>
