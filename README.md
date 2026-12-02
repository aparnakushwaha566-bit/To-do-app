# To-Do List Web App

A full-stack To-Do List web application built with Node.js, Express, and vanilla HTML, CSS, and JavaScript, using `tasks.json` for persistent file storage.

## Features

- **Create, Edit, Complete, and Delete Tasks**: Add tasks via the form or by pressing `Enter` (empty titles are rejected), toggle completion with strikethrough styling, double-click a task title to edit inline (`Enter` saves, `Escape` cancels), or delete individual tasks.
- **Categories & Custom Categories**: Assign categories (`Task`, `Study`, `Travel`, `Work`, `Personal`), create custom categories, and filter tasks by category.
- **Priority Levels**: Choose `High`, `Medium`, or `Low` priority when adding a task, shown with a colored left border (red for High, orange for Medium, blue for Low).
- **Due Dates & Overdue Highlighting**: Optional date and time picker; uncompleted overdue tasks highlight their due date in red.
- **Minute Reminder Alerts**: Checks every 60 seconds for due, uncompleted tasks, plays a short Web Audio API beep, and displays an in-page notification banner once per task.
- **Filter, Search, and Sort**: Filter by `All`, `Active`, or `Completed`, search as you type, and sort by `Newest`, `Oldest`, `Due Date`, or `Custom Order`.
- **Drag-and-Drop Reordering**: Drag tasks up or down to reorder them and persist the new order to the server.
- **Clear Completed & Export**: Remove all finished tasks in one click or export the task list as `todo-list.txt`.

## Project Structure

```text
.
|-- public/
|   |-- index.html
|   |-- style.css
|   `-- app.js
|-- package.json
|-- server.js
|-- tasks.json
`-- README.md
```

## API Endpoints

- `GET /api/tasks` — Return all stored tasks.
- `POST /api/tasks` — Create a new task (`title`, `category`, `priority`, optional `dueDate`). Returns `400` if `title` is empty.
- `PUT /api/tasks/reorder` — Save a new task order (`{ ids: [...] }`).
- `PUT /api/tasks/:id` — Update a task's `title`, `category`, `priority`, `dueDate`, `done`, or `reminded` status.
- `DELETE /api/tasks/completed` — Delete all completed tasks.
- `DELETE /api/tasks/:id` — Delete a task by `id`.

## Getting Started

1. Initialize and install Express (if not already installed):

   ```bash
   npm init -y
   npm install express
   ```

2. Start the server:

   ```bash
   node server.js
   ```

   Or using the npm script:

   ```bash
   npm run dev
   ```

3. Open `http://localhost:3000` in your browser.
