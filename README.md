# Sentient To-Do List

An offline to-do list with a tiny pretend personality engine. Every task develops an opinion, reacts when completed, and contributes to the list's overall mood.

## Run

Open `index.html` directly in a modern browser. No build step, server, account, dependency, network request, or API key is required.

## Features

- Add, edit, move, complete, dismiss and clear tasks
- Undo or redo up to 30 changes, including a full reset to samples
- Edit a task’s title, energy or queue position while keeping its completion state and any unsent text in the composer
- Deterministic task personalities based on the task text
- Three energy settings with different dialogue styles
- Dynamic list mood and local monologue
- The focused control follows a task when you move it
- All tasks and history live in the current tab and disappear on refresh

## Edit and undo

Choose **edit** on a task. Set its position to 1 to bring it to the front. **Save changes** updates the same task, even if another one has the same name. Choose **Cancel** or press Escape to keep it unchanged.

Use **Undo** and **Redo** for individual steps. With focus outside the editor and text controls, Ctrl/Command + Z undoes a change. Ctrl/Command + Shift + Z or Ctrl + Y redoes it. A new change clears the redo list. Repeated resets, unchanged edits and pep talks keep your existing history.

## Layout

- `index.html` — markup and the two classic scripts
- `core.js` — DOM-free logic (seed, picker, mood rules, headline grammar), usable from the page and from `node`
- `app.js` — DOM wiring, task state, and rendering
- `style.css` — styling

## Check

```powershell
npm test
```

Node’s built-in test runner checks mood, order, editing and bounded history. To include the browser checks locally, set `CHROME_BIN` to the Chrome or Chromium executable. On GitHub's Linux runner the tests also exercise the real page in headless Chrome.

## License

MIT. See `LICENSE`.
