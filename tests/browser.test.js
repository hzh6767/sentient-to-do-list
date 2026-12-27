// Run a throwaway copy of the real static page in Chrome. No npm dependencies.
'use strict';

const { spawnSync } = require('node:child_process');
const { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');

const chrome = process.env.CHROME_BIN ||
  (process.env.GITHUB_ACTIONS && process.platform === 'linux' ? 'google-chrome' : '');
if (!chrome) {
  console.log('Browser tests skipped. Set CHROME_BIN to a Chrome or Chromium executable to run them.');
  process.exit(0);
}

function exercise() {
  const $ = (selector) => {
    const element = document.querySelector(selector);
    if (!element) throw new Error('Missing element ' + selector);
    return element;
  };
  const click = (selector) => $(selector).click();
  const enter = (selector, value, event = 'input') => {
    const el = $(selector);
    el.value = value;
    el.dispatchEvent(new Event(event, { bubbles: true }));
  };
  let passed = 0;
  const check = (ok, message) => {
    if (!ok) throw new Error('Check ' + (passed + 1) + ' failed. ' + message);
    passed++;
  };
  const titles = () => [...document.querySelectorAll(".task-copy strong")].map(el => el.textContent);
  const remaining = () => Number($("#remaining").textContent);
  const row = n => $("#task-list li:nth-child(" + n + ")");
  const key = (target, letter, shiftKey = false) => {
    const event = new KeyboardEvent("keydown", {
      key: letter, ctrlKey: true, shiftKey, bubbles: true, cancelable: true
    });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  };
  const sample = titles();
  check(remaining() === 3 && $("#undo").hidden && $("#redo").hidden, "Initial history");
  enter("#task-input", "Test task");
  enter("#energy", "turbo");
  click("#task-form .add");
  check(titles()[0] === "Test task" && remaining() === 4, "New task");
  click("#reset");
  click("#reset");
  click("#pep-talk");
  click("#clear-done");
  check($("#undo").textContent === "UNDO RESET", "Repeated reset preserves the first change");
  click("#undo");
  check(titles()[0] === "Test task" && remaining() === 4, "Restore after two resets");
  click("#redo");
  check(titles().join() === sample.join(), "Redo reset");
  click("#undo");
  click(".task-toggle");
  check(remaining() === 3 && $("#redo").hidden, "New change clears stale redo");
  enter("#task-input", "Unfinished draft");
  click(".task-edit");
  check($("#editor").open && $("#edit-title").value === "Test task", "Edit opens for correct task");
  check($("#edit-energy").value === "turbo", "Energy restored");
  enter("#edit-title", "  ");
  click("#save-edit");
  check($("#editor").open && titles()[0] === "Test task", "Blank edit rejected");
  enter("#edit-title", "  <b>看月亮</b>  ");
  enter("#edit-energy", "crumb");
  enter("#edit-position", "4");
  click("#save-edit");
  check(!$("#editor").open, "Edit closes");
  check(titles()[3] === "<b>看月亮</b>" && !row(4).querySelector("b"), "Plain task text");
  check(row(4).querySelector(".badge").textContent === "CRUMB ENERGY", "Edited energy");
  check(row(4).querySelector(".task-toggle").getAttribute("aria-pressed") === "true", "Still done");
  check(remaining() === 3 && $("#task-input").value === "Unfinished draft", "Composer preserved");
  check(document.activeElement === row(4).querySelector(".task-edit"), "Focus follows the moved task");
  click("#undo");
  check(titles()[0] === "Test task" && remaining() === 3, "Undo edit without changing completion");
  click(".task-edit");
  enter("#edit-title", "Ignored");
  click("#cancel-edit");
  check(titles()[0] === "Test task" && !$("#redo").hidden, "Cancel keeps redo");
  click(".task-edit");
  click("#save-edit");
  check(!$("#redo").hidden, "Unchanged edit keeps redo");
  check(!key($("#task-input"), "z"), "Native editing shortcut is preserved");
  check(key(row(1).querySelector(".task-toggle"), "y"), "Keyboard redo");
  check(titles()[3] === "<b>看月亮</b>", "Keyboard redo restored position");
  click("#clear-done");
  check(titles().join() === sample.join(), "Release completed");
  check(key($("#clear-done"), "z"), "Keyboard undo");
  check(titles().length === 4 && remaining() === 3, "Restore completed task");
  check(key(document.activeElement, "Z", true), "Keyboard redo after undo");
  check(titles().length === 3, "Release restored");
  while (titles().length) click(".task-remove");
  check(!$("#empty").hidden && document.activeElement === $("#task-input"), "Empty list focus");
  for (let i = 0; i < 3; i++) click("#undo");
  check(titles().join() === sample.join() && $("#empty").hidden, "Restore original order");
  for (let i = 0; i < 3; i++) click("#redo");
  check(titles().length === 0 && $("#redo").hidden, "Redo each dismissal");
  click("#reset");
  click("#undo");
  check(titles().length === 0, "An empty list can be restored");
  return passed;
}

function report() {
  try {
    const n = exercise();
    if (window.firstPageError) throw new Error(window.firstPageError);
    document.body.textContent = 'Checks passed ' + n;
  } catch (err) {
    document.body.textContent = 'Check failure ' + encodeURIComponent(err.stack || err.message);
  }
}

const root = join(__dirname, '..');
const temp = mkdtempSync(join(tmpdir(), 'static-ui-'));
try {
  for (const file of ["app.js","core.js","style.css"]) {
    copyFileSync(join(root, file), join(temp, file));
  }
  const entry = join(temp, 'index.html');
  const html = readFileSync(join(root, 'index.html'), 'utf8')
    .replace('<head>', '<head><script>addEventListener("error", e => { window.firstPageError ||= e.message || "Script error"; });</script>')
    .replace('</body>', () => '<script>' + exercise + '\n(' + report + ')();</script></body>');
  writeFileSync(entry, html);
  const result = spawnSync(chrome, [
    '--headless', '--no-first-run', '--disable-background-networking', '--disable-sync',
    '--user-data-dir=' + join(temp, 'profile'), '--dump-dom', pathToFileURL(entry).href,
  ], { encoding: 'utf8', timeout: 45000, maxBuffer: 8 * 1024 * 1024 });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('Chrome exited early. ' + result.stderr.slice(-800));
  const output = result.stdout.match(/<body[^>]*>Checks passed (\d+)\s*<\/body>/);
  if (!output) {
    const error = result.stdout.match(/<body[^>]*>Check failure ([^<]*)<\/body>/);
    throw new Error(error ? decodeURIComponent(error[1].trim()) : 'No test result from Chrome');
  }
  console.log('Browser checks passed ' + output[1]);
} finally {
  rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
}
