# Repository Guidelines

## Project Structure & Module Organization

This repository publishes WORD FLIP! (翻个词) as a self-contained GitHub Pages game. `index.html` contains the interface, styles, JavaScript, embedded fonts, SVG symbols, and pixel artwork. Keep `.nojekyll` at the root. `README.md` documents gameplay, save transfers, and licenses in Chinese. Regression tests live in `tests/`.

Search for `const cards=` to locate vocabulary data, `const scenes=` for per-word painters, `vocabularyTask` for exercises, and `createQuestStore` for rewards and inventory.

## Build, Test & Development Commands

Run commands from the repository root. The checked-in page runs directly without a build or package installation.

- `Start-Process .\index.html` opens the offline game in the default browser from PowerShell.
- `node --test tests/catalog.test.cjs` runs the release checks using Node.js built-ins.
- `git diff --check` flags whitespace errors before staging.

Maintainers with the separate production workspace can run `node random-build.cjs` in `../星夜词典·精绘卡牌/制作/`. Verify the generated `../翻个词.html` relative to the repository root before copying it to `index.html`.

## Coding Style & Naming Conventions

Use UTF-8, spaces, and the surrounding indentation. Use two spaces in test files. Prefer `const`, camelCase identifiers such as `startPack`, and single-quoted JavaScript strings. The repository has no configured formatter or linter. Keep edits local and avoid reformatting the embedded catalog or font data.

Preserve existing English word keys and append new cards in order. Saved collections and unfinished packs reference those keys. Keep the page functional offline and retain font and vocabulary notices.

## Testing Guidelines

Name Node test files `tests/<feature>.test.cjs`. Run `node --test` for the full suite. No percentage coverage threshold is configured. Cover changed behavior and update expected catalog totals deliberately.

For UI changes, check desktop and narrow mobile layouts. Open a sealed pack, complete both exercise steps, reload, and confirm that resuming keeps the same ten cards without charging twice. Use a disposable browser profile for save imports.

## Commit & Pull Request Guidelines

Follow the history’s short, action-led Chinese subjects, for example `扩展词库至 1000 张，保留旧存档`. Include a change summary, relevant issue links, and test results in each pull request. Attach screenshots or a short recording for visual changes and describe any save migration.
