Adapted from ECC (MIT), https://github.com/affaan-m/ECC

# Security checklist

- Never hardcode, expose, or commit credentials, tokens, or `.env` values.
- Validate untrusted input and API responses before use.
- Use parameterized database operations; do not build queries from user-controlled strings.
- Avoid rendering untrusted HTML; do not bypass escaping or sanitization.
- Check authentication, authorization, and error messages when changing protected routes or APIs.
- Do not add network calls, dependencies, or automatic tooling unless the task requires them.
