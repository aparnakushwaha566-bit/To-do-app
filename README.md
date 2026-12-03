# To-Do List Web App

A static To-Do List web application built with HTML, CSS, and JavaScript, using browser `localStorage` for persistent storage so it can be deployed directly on Vercel or opened locally in any browser.

## Features

- **Create, Edit, Complete, and Delete Tasks**: Add tasks via the form or by pressing `Enter` (empty titles are rejected), toggle completion with strikethrough styling, double-click a task title to edit inline (`Enter` saves, `Escape` cancels), or delete individual tasks.
- **Categories & Custom Categories**: Assign categories (`Task`, `Study`, `Travel`, `Work`, `Personal`), add custom categories, and filter tasks by category.
- **Priority Levels**: Choose `High`, `Medium`, or `Low` priority when adding a task, shown with a colored left border (red for High, orange for Medium, blue for Low).
- **Due Dates & Overdue Highlighting**: Optional date and time picker; uncompleted overdue tasks highlight their due date in red.
- **Minute Reminder Alerts**: Checks every 60 seconds for due, uncompleted tasks, plays a short Web Audio API beep, and displays an in-page notification banner once per task.
- **Filter, Search, and Sort**: Filter by `All`, `Active`, or `Completed`, search as you type, and sort by `Newest`, `Oldest`, `Due Date`, or `Custom Order`.
- **Drag-and-Drop Reordering**: Drag tasks up or down to reorder them and persist the new order in `localStorage`.
- **Clear Completed & Export**: Remove all finished tasks in one click or export the task list as `todo-list.txt`.
- **Persistent Browser Storage**: Saves tasks, categories, and sort preference in `localStorage`.

## Project Structure

```text
.
|-- index.html
|-- style.css
|-- app.js
`-- README.md
```

## Deploy on Vercel

1. Push this repository to GitHub.
2. Import the repository in Vercel.
3. Keep the default settings (**Framework Preset**: `Other`, **Build Command**: empty, **Output Directory**: empty / `.`) and click **Deploy**.
