# App Versioning & Release Rule (BuildCore)

- **Single source of truth:** `package.json` (`version` field). It is imported by `src/lib/app-version.ts` and displayed in the global sidebar next to the BuildCore logo (`vX.Y.Z`).
- **Mandatory bump on every commit + deploy:** Whenever changes are prepared for a GitHub commit and Firebase Hosting deploy, ALWAYS bump the version in `package.json` BEFORE running `npm run build` and committing:
  - `npm run version:patch` (`X.Y.Z -> X.Y.(Z+1)`) for bug fixes, copy/style tweaks, or minor refinements.
  - `npm run version:minor` (`X.Y.Z -> X.(Y+1).0`) for new features or meaningful UI/workflow additions.
  - `npm run version:major` (`X.Y.Z -> (X+1).0.0`) for major releases or breaking changes.
- **Order of release steps:**
  1. Bump `package.json` version (and keep `package-lock.json` in sync).
  2. Run `npm run typecheck` and `npm run build` so the static export (`out/`) embeds the new version.
  3. Commit all changes (including `package.json` / `package-lock.json`) and push to GitHub.
  4. Deploy to Firebase (`npx -y firebase-tools@latest deploy --only hosting,firestore` or `--only hosting` when rules did not change).
- **Exception:** The initial versioned release (`1.0.0`) starts at `1.0.0` as requested; all subsequent releases increment from `1.0.0`.
