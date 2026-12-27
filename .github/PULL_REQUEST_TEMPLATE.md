## Summary

- What changed and why.

## Checklist

- [ ] `pnpm hygiene:check`
- [ ] `pnpm typecheck && pnpm build && pnpm test`
- [ ] `pnpm pack:check --out-dir .artifacts/npm`
- [ ] `pnpm build:storybook`
- [ ] `./scripts/repokit check`
- [ ] Updated `CHANGELOG.md` / changeset if public API or behavior changed
