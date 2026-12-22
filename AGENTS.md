# Repository Guidelines

## Project Structure & Module Organization

`index.html` embeds WORD FLIP! (翻个词) and its assets for GitHub Pages. `materials.html`, `weather.html`, `geometry.html`, `animals.html`, and `landforms.html` are standalone galleries with quizzes. Keep `.nojekyll` at the root. `README.md` documents gameplay, save transfers, and licenses in Chinese.

Find the vocabulary in `const cards=`, painters in `const scenes=`, and exercises in `const lessonBank=`. Use `advanceDrill` to trace turn order and `createQuestStore` to trace saved progress.

For PLAY, see `makeArcadeCore`, `makePlayStations`, and `echoClips`. Settle games once through `finishArcade`. Preserve pack inventory, ownership, and review dates.

## Build, Test & Development Commands

Run from the repository root. No build or package installation is required.

- `Start-Process .\index.html` opens the offline game.
- `node --test` runs the Node.js regression suite for cards, packs, practice, music and rewards.
- `git diff --check` flags whitespace errors before staging.

After changing terrain, run `node press.cjs` in `../星夜词典·精绘卡牌/地貌卡/制作/` to refresh the offline reliefs. Maintainers with the separate production workspace can run `node random-build.cjs` in `../星夜词典·精绘卡牌/制作/`. Verify `../翻个词.html` and the galleries in `../星夜词典·精绘卡牌/{材质卡,天气卡,几何卡,动物卡,地貌卡}/` before copying them to `index.html`, `materials.html`, `weather.html`, `geometry.html`, `animals.html`, and `landforms.html`.

## Coding Style & Naming Conventions

Use UTF-8, spaces, and the surrounding indentation. Use two spaces in test files. Prefer `const`, camelCase identifiers such as `startPack`, and single-quoted JavaScript strings. The repository has no configured formatter or linter. Keep edits local and avoid reformatting the embedded catalog or font data.

Share `geometryKit`, `wildlifeKit`, and `landformKit` across pages. Omit signatures and captions from quiz prompts.

Preserve `foilEditions` indices. Use one SP cover per series and share `seriesBook` across draws, filters and practice. Test WebGL and Canvas wrappers, cancellations and ordinary-pack resets.

Preserve case-sensitive word keys such as `China` and append new cards in order. Collection entries and unfinished packs reference these keys. Keep the page functional offline and retain font and vocabulary notices.

## Testing Guidelines

Name Node test files `tests/<feature>.test.cjs`. Run `node --test` for the full suite. No coverage threshold is set. Cover changed behavior and update expected catalog totals deliberately.

For UI changes, check desktop and narrow mobile layouts. Open a pack, answer one question, reload, and confirm that resuming retains the checkpoint without charging twice. Check taps, dragging, keyboard input, speech fallback, and coin payouts. Use a disposable profile for save imports.

## Commit & Pull Request Guidelines

Use short, action-led Chinese subjects like `扩展词库至 1000 张，保留旧存档`. Include a change summary, relevant issue links, and test results in each pull request. Attach screenshots or a short recording for visual changes and describe any save migration.
