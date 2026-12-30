---
"bits-ui": patch
---

fix: treat `null` values as equal in internal array comparisons so identical checkbox/menu values containing `null` are not reported as changed
