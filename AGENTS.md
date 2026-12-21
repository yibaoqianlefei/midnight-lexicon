# Repository Guidelines

## Project Structure & Module Organization

This repository publishes WORD FLIP! (翻个词) as a self-contained GitHub Pages game. `index.html` embeds all game assets. `materials.html`, `weather.html`, and `geometry.html` are standalone galleries with quizzes. Keep `.nojekyll` at the root. `README.md` documents gameplay, save transfers, and licenses in Chinese. Regression tests live in `tests/`.

Find the vocabulary in `const cards=`, painters in `const scenes=`, and exercises in `const lessonBank=`. Use `advanceDrill` to trace turn order and `createQuestStore` to trace saved progress.

For PLAY, see `makeArcadeCore`, `makePlayStations`, and `echoClips`. Settle games once through `finishArcade`. Preserve pack inventory, ownership, and review dates.

## Build, Test & Development Commands

Run commands from the repository root. The checked-in page runs directly without a build or package installation.

- `Start-Process .\index.html` opens the offline game in the default browser from PowerShell.
- `node --test` checks the catalog, practice, arcade rounds, music, review scheduling, and rewards using Node.js built-ins.
- `git diff --check` flags whitespace errors before staging.

Maintainers with the separate production workspace can run `node random-build.cjs` in `../星夜词典·精绘卡牌/制作/`. Verify `../翻个词.html` and the galleries in `../星夜词典·精绘卡牌/{材质卡,天气卡,几何卡}/` before copying them to `index.html`, `materials.html`, `weather.html`, and `geometry.html`.

## Coding Style & Naming Conventions

Use UTF-8, spaces, and the surrounding indentation. Use two spaces in test files. Prefer `const`, camelCase identifiers such as `startPack`, and single-quoted JavaScript strings. The repository has no configured formatter or linter. Keep edits local and avoid reformatting the embedded catalog or font data.

Keep geometry prompts free of captions and signatures. Use `geometryKit` for monochrome motion in both pages.

Preserve case-sensitive word keys such as `China` and append new cards in order. Collection entries and unfinished packs reference these keys. Keep the page functional offline and retain font and vocabulary notices.

## Testing Guidelines

Name Node test files `tests/<feature>.test.cjs`. Run `node --test` for the full suite. No percentage coverage threshold is configured. Cover changed behavior and update expected catalog totals deliberately.

For UI changes, check desktop and narrow mobile layouts. Open a pack, answer one question, reload, and confirm that resuming retains the checkpoint without charging twice. Check taps, dragging, keyboard input, speech fallback, and coin payouts. Use a disposable profile for save imports.

## Commit & Pull Request Guidelines

Follow the history’s short, action-led Chinese subjects, for example `扩展词库至 1000 张，保留旧存档`. Include a change summary, relevant issue links, and test results in each pull request. Attach screenshots or a short recording for visual changes and describe any save migration.
