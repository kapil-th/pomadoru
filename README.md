# Pomadoru

Pomadoru is a local-first todo list and Pomodoro focus workspace with a soft, playful feel. It uses plain HTML, CSS, and JavaScript, so there are no dependencies or build steps.

## Run locally

Open `index.html` in a browser, or serve the folder from the project directory:

```bash
python3 -m http.server 8000
```

Then visit <http://localhost:8000>.

## Included

- Create, edit, complete, search, filter, sort, and delete tasks
- Priority, due dates, categories, notes, and subtasks
- Click subtasks directly in the task list to track progress
- Today, Upcoming, and Overdue smart views
- JSON backup export and import
- Focus a selected task from the home page
- Classic 25/5/15 Pomodoro cycle with configurable durations
- Start, pause, reset, skip, automatic phase changes, and session counts
- Local browser persistence through `localStorage`
- Timestamp-based timer restoration after refresh or an inactive tab
- Responsive layout and keyboard-friendly controls

## Quick QA

1. Add a task with a priority, due date, category, notes, and subtasks.
2. Edit it, complete it, search for it, then test the Active and Done filters.
3. Select it for focus. Use Timer settings with 1-minute values to test phase changes.
4. Start the timer, refresh the page, and confirm the timer state is restored.
5. Resize the browser to a narrow width and check that task controls and timer controls remain usable.
6. Click a subtask in the task card and confirm its progress count updates.
7. Export a backup, clear the visible task data if needed, and import the JSON file to restore it.

Data stays in this browser and is not synchronized to a server.
