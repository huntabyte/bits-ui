---
"bits-ui": patch
---

fix(DateField, TimeField): detect the default hour cycle correctly for locales that render the hour with localized digits (e.g. ar-EG, bn-BD), which were misdetected as 24-hour
