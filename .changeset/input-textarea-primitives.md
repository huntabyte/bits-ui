---
"bits-ui": minor
---

feat: add `Input` and `Textarea` primitives so form fields can register directly with the agent bridge through Svelte reactive state (working even when `includeNative: false`, such as when colocating with UI SDK) while sharing Bits UI's `data-filled`, `data-disabled`, `data-readonly`, `data-required`, `ref`, and `child` snippet conventions. Plain native `<input>` and `<textarea>` elements continue to work automatically when `includeNative: true` (the default).
