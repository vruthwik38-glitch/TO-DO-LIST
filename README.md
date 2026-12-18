# Interactive To-Do List with LocalStorage

A small task manager built with HTML, CSS and vanilla JavaScript.
Tasks can be added (button or Enter key), marked done, edited, deleted,
filtered (All / Active / Done) and cleared. They are still there after a reload.

## Extra features
- Priority (low / medium / high) and due dates, with overdue highlighting
- Inline editing (Edit button or double-click; Enter saves, Escape cancels)
- Search, sorting (manual, due date, priority, newest) and drag-and-drop reordering
- Undo for deleted tasks, a progress bar, filter counts and a dark mode
- Open tabs stay in sync through the `storage` event

## How data is saved and loaded
- All tasks live in one array, `tasks`, of objects like `{ id, text, done }`.
- `save()` turns the array into text with `JSON.stringify` and stores it
  in `localStorage` under the key `tasks`. It runs after every change.
- `load()` runs at start-up. It reads the text back with `JSON.parse`
  inside `try/catch`, keeps only well-formed task objects, and returns an
  empty list if the data is missing or corrupted, so the page never breaks.
- `render()` rebuilds the whole list from the array every time. User text
  is shown with `textContent`, never `innerHTML`.
- One click listener on the `<ul>` (event delegation) handles every
  Done/Undo and Delete button using each task's id.

## Run
Open `index.html` in a browser, or use VS Code Live Server.
