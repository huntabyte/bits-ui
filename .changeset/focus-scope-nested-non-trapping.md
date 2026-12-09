---
"bits-ui": patch
---

fix(FocusScope): keep a parent scope's focus trap active while a non-trapping scope (e.g. a `Popover` with `trapFocus={false}`, menu, or tooltip) is open inside it
