(() => {
  "use strict";

  // Pure, DOM-free logic shared by the page and the tests.
  // Loaded as a classic script so index.html still works straight from file://.

  function stableSeed(text) {
    let value = 19;
    for (const character of text) value = (value * 33 + character.codePointAt(0)) >>> 0;
    return (value % 1000) / 1000;
  }

  function pick(items, seed = Math.random()) {
    return items[Math.floor(seed * items.length) % items.length];
  }

  function openCount(tasks) {
    return tasks.filter((task) => !task.done).length;
  }

  function moodFor(tasks) {
    const open = openCount(tasks);
    const completed = tasks.length - open;
    if (tasks.length === 0) {
      return { face: "•_•", text: "The list is experiencing an identity vacuum." };
    }
    if (open === 0) {
      return { face: "ᵔᴗᵔ", text: "The list has achieved suspicious inner peace." };
    }
    if (completed > open) {
      return { face: "•ᴗ•", text: "The list is impressed and hiding it badly." };
    }
    if (open >= 6) {
      return { face: "•﹏•", text: "The list would like to discuss staffing." };
    }
    return { face: "•ᴗ•", text: "The list feels cautiously useful." };
  }

  function headlineLabel(open) {
    return open === 1 ? "task is" : "tasks are";
  }

  // A task contains only primitive values. Snapshot the order and the next
  // identifier together so a restored list can safely accept another task.
  function snapshot(tasks, nextId) {
    return { tasks: tasks.map(task => ({ ...task })), nextId };
  }

  function sameList(left, right) {
    return left.length === right.length && left.every((task, index) => {
      const other = right[index];
      return task.title === other.title && task.energy === other.energy && task.done === other.done;
    });
  }

  function replaceTask(tasks, updated, position) {
    const index = tasks.findIndex(task => task.id === updated.id);
    if (index < 0) throw new Error("Task no longer exists");
    if (!Number.isInteger(position) || position < 1 || position > tasks.length) {
      throw new RangeError("Position outside the list");
    }
    const next = tasks.slice();
    next.splice(index, 1);
    next.splice(position - 1, 0, updated);
    return next;
  }

  function createHistory(limit = 30) {
    if (!Number.isInteger(limit) || limit < 1) throw new RangeError("Invalid history length");
    const past = [];
    const future = [];

    function transfer(from, to, tasks, nextId) {
      if (!from.length) return null;
      const state = from.pop();
      const { label, focusId } = state;
      to.push({ ...snapshot(tasks, nextId), label, focusId });
      return state;
    }

    return {
      get undoLabel() { return past.at(-1)?.label; },
      get redoLabel() { return future.at(-1)?.label; },
      remember(label, tasks, nextId, focusId) {
        past.push({ ...snapshot(tasks, nextId), label, focusId });
        if (past.length > limit) past.shift();
        future.length = 0;
      },
      undo(tasks, nextId) { return transfer(past, future, tasks, nextId); },
      redo(tasks, nextId) { return transfer(future, past, tasks, nextId); }
    };
  }

  const core = {
    stableSeed, pick, openCount, moodFor, headlineLabel, snapshot, sameList, replaceTask, createHistory
  };
  globalThis.SentientCore = core;
  if (typeof module !== "undefined" && module.exports) module.exports = core;
})();
