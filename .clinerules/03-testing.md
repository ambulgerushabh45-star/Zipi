Adapted from ECC (MIT), https://github.com/affaan-m/ECC

# Testing habits

- Test the behavior changed, including relevant failure and boundary cases.
- Prefer user-visible behavior and accessible controls over component internals.
- Use the project's existing test setup; do not add a test framework just for one change.
- Run `npm run lint` and `npm run build` after code changes, and report failures accurately.
- For visual or responsive work, check the affected viewport states when browser tooling is available.
