## Design system

- Follow DESIGN.md at the repository root for color, type, spacing, shapes and components. Its "soymilk adaptation" section says how it maps onto this app and wins where the two differ.
- Use the CSS variables on `:root` in `src/routes/+layout.svelte` (`--bg`, `--card`, `--on`, `--r-lg`, …); never hard-code hex or radius values in components. If a value is missing, add a variable there and note it in DESIGN.md.
- Before finishing UI work, check the result against DESIGN.md and the existing pages, in both light and dark themes.
