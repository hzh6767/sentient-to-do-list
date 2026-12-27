"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const {
  stableSeed, pick, openCount, moodFor, headlineLabel, snapshot, createHistory, replaceTask, sameList
} = require(
  path.join(__dirname, "..", "core.js")
);

test("stableSeed is deterministic for the same text", () => {
  assert.equal(stableSeed("Water the plant"), stableSeed("Water the plant"));
  assert.equal(stableSeed(""), stableSeed(""));
});

test("stableSeed stays within [0, 1)", () => {
  const texts = ["a", "", "Rename final-final-v7 for the last time", "😀 emoji led", "ünïcødé"];
  for (const text of texts) {
    const seed = stableSeed(text);
    assert.ok(seed >= 0 && seed < 1, `${JSON.stringify(text)} produced ${seed}`);
  }
});

test("stableSeed separates astral characters that share a high surrogate", () => {
  // Both emoji have high surrogate 55357; a charCodeAt(0) hash collides them.
  assert.equal("😀".charCodeAt(0), "😁".charCodeAt(0));
  assert.notEqual(stableSeed("😀 write the report"), stableSeed("😁 write the report"));
});

test("stableSeed reacts to the whole text", () => {
  assert.notEqual(stableSeed("buy milk"), stableSeed("buy a milks"));
});

test("pick is stable for a fixed seed and always in range", () => {
  const items = ["one", "two", "three"];
  assert.equal(pick(items, 0.539), pick(items, 0.539));
  for (const seed of [0, 0.159, 0.409, 0.999999]) {
    assert.ok(items.includes(pick(items, seed)), `seed ${seed} left the array`);
  }
});

test("openCount counts only unfinished tasks", () => {
  assert.equal(openCount([]), 0);
  assert.equal(openCount([{ done: true }, { done: true }]), 0);
  assert.equal(openCount([{ done: true }, { done: false }, { done: false }]), 2);
});

test("moodFor reports an identity vacuum for an empty list", () => {
  assert.deepEqual(moodFor([]), {
    face: "•_•",
    text: "The list is experiencing an identity vacuum."
  });
});

test("moodFor celebrates a fully completed list", () => {
  assert.deepEqual(moodFor([{ done: true }, { done: true }]), {
    face: "ᵔᴗᵔ",
    text: "The list has achieved suspicious inner peace."
  });
});

test("moodFor is impressed once completed outnumbers open", () => {
  const tasks = [{ done: true }, { done: true }, { done: false }];
  assert.deepEqual(moodFor(tasks), {
    face: "•ᴗ•",
    text: "The list is impressed and hiding it badly."
  });
});

test("moodFor asks for staffing at six open tasks", () => {
  const tasks = Array.from({ length: 6 }, () => ({ done: false }));
  assert.deepEqual(moodFor(tasks), {
    face: "•﹏•",
    text: "The list would like to discuss staffing."
  });
});

test("moodFor falls back to cautious usefulness", () => {
  const tasks = [{ done: false }, { done: false }, { done: true }];
  assert.deepEqual(moodFor(tasks), {
    face: "•ᴗ•",
    text: "The list feels cautiously useful."
  });
});

test("moodFor does not let five open tasks trip the staffing branch", () => {
  const tasks = Array.from({ length: 5 }, () => ({ done: false }));
  assert.equal(moodFor(tasks).text, "The list feels cautiously useful.");
});

test("headlineLabel switches to the singular at one remaining task", () => {
  assert.equal(headlineLabel(0), "tasks are");
  assert.equal(headlineLabel(1), "task is");
  assert.equal(headlineLabel(2), "tasks are");
});

test("a saved undo state preserves order, completion, and the next id after edits", () => {
  const list = [
    { id: 7, title: 'Coffee', done: true, energy: 'turbo' },
    { id: 2, title: 'Coffee', done: false, energy: 'crumb' }
  ];
  const before = snapshot(list, 8);
  list[1].done = true;
  list.splice(0, 1);
  assert.deepEqual(before.tasks.map(task => task.id), [7, 2]);
  assert.equal(openCount(before.tasks), 1);
  assert.equal(before.tasks[1].energy, 'crumb');
  assert.equal(before.nextId, 8);
  assert.deepEqual(snapshot([], 1), { tasks: [], nextId: 1 });
});


test("resetting an unchanged sample list is a no-op regardless of task ids", () => {
  const samples = [{ title: "tea", energy: "crumb", done: false }];
  const visible = [{ ...samples[0], id: 27, completion: "done" }];
  assert.equal(sameList(visible, samples), true);
  for (const change of [{ title: "Tea" }, { energy: "normal" }, { done: true }]) {
    assert.equal(sameList([{ ...visible[0], ...change }], samples), false);
  }
  assert.equal(sameList([], samples), false);
});

test("edit and move target ids even for repeated titles", () => {
  const list = [1, 2, 3, 4].map(id => ({ id, title: "tea", done: id === 2 }));
  const edited = replaceTask(list, { ...list[1], title: "coffee" }, 4);
  assert.deepEqual(edited.map(t => t.id), [1, 3, 4, 2]);
  assert.equal(edited[3].title, "coffee");
  assert.equal(edited[3].done, true);
  assert.deepEqual(list.map(t => t.id), [1, 2, 3, 4]);
  assert.equal(list[1].title, "tea");
  const moved = replaceTask(edited, edited[3], 1);
  assert.deepEqual(moved.map(t => t.id), [2, 1, 3, 4]);
  for (const p of [0, -1, 2.5, NaN, 5]) {
    assert.throws(() => replaceTask(list, list[0], p), RangeError);
  }
  assert.throws(() => replaceTask(list, { id: 8 }, 2), /no longer exists/);
});

test("history preserves identity, order and which task to focus across reset", () => {
  const history = createHistory();
  const mine = [{ id: 8, title: "tea", done: true }];
  const sample = [{ id: 1, title: "test", done: false }];
  history.remember("RESET", mine, 9, 8);
  mine[0].title = "later edit";
  const before = history.undo(sample, 2);
  assert.equal(before.tasks[0].title, "tea");
  assert.equal(before.nextId, 9);
  assert.equal(before.focusId, 8);
  assert.equal(history.redoLabel, "RESET");
  sample.splice(0);
  const after = history.redo(before.tasks, before.nextId);
  assert.equal(after.tasks[0].title, "test");
  assert.equal(after.nextId, 2);
  assert.equal(history.undoLabel, "RESET");
  assert.equal(history.redoLabel, undefined);
});

test("a real new change after undo clears only the abandoned branch", () => {
  const history = createHistory();
  history.remember("ADDITION", [], 1, 1);
  history.remember("COMPLETION", [{ id: 1, done: false }], 2, 1);
  const open = history.undo([{ id: 1, done: true }], 2);
  assert.equal(open.tasks[0].done, false);
  history.remember("DISMISSAL", open.tasks, 2, 1);
  assert.equal(history.redo([], 2), null);
  const old = history.undo([], 2);
  assert.deepEqual(old.tasks, [{ id: 1, done: false }]);
  assert.deepEqual(history.undo(old.tasks, old.nextId).tasks, []);
});

test("the newest 30 changes survive a long editing session in both directions", () => {
  const history = createHistory();
  assert.throws(() => createHistory(0), RangeError);
  for (let i = 0; i < 1000; i++) history.remember("EDIT", [{ id: 1, title: String(i) }], 2, 1);
  let state = { tasks: [{ id: 1, title: "1000" }], nextId: 2 };
  for (let i = 999; i >= 970; i--) {
    state = history.undo(state.tasks, state.nextId);
    assert.equal(state.tasks[0].title, String(i));
  }
  assert.equal(history.undo(state.tasks, state.nextId), null);
  for (let i = 971; i <= 1000; i++) {
    state = history.redo(state.tasks, state.nextId);
    assert.equal(state.tasks[0].title, String(i));
  }
  assert.equal(history.redo(state.tasks, state.nextId), null);
});
