# Tasks — A Premium To-Do List

A polished, modern productivity app built with **HTML, CSS, and Vanilla JavaScript** — no frameworks, no build step. The original to-do list has been refactored into a portfolio-quality application while keeping the core behaviour intact.

## ✨ Features

### Task management
- Add, edit, delete, and mark tasks as complete
- Press **Enter** to add a task
- Auto-clear the input after adding
- Prevent empty submissions
- Inline edit with **Save / Cancel** (or Enter / Esc)
- Undo delete via toast notification

### Task information
- Title (required) and optional description
- Priority: **High / Medium / Low**
- Due date with friendly labels (Today, Tomorrow, Overdue, etc.)
- Category / tag (with autocomplete from existing categories)
- Creation date shown on each card

### Search, filter & sort
- Live search across title, description, and category
- Filter by status (All / Active / Done) and priority (High / Medium / Low)
- Sort by date created, due date, alphabetical, or priority

### Dashboard
- Total / Completed / Remaining counts
- Completion percentage with animated progress bar

### Persistence
- All tasks are saved to **Local Storage** and restored on refresh
- Theme preference is also remembered

### UI / UX
- Modern minimalist layout with glassmorphism
- Light / Dark mode (toggle button or press **T**)
- Smooth animations for adding, removing, completing, and reordering
- Beautiful empty states tailored to context
- Toast notifications with optional actions
- Drag-and-drop reordering of tasks
- Custom scrollbar, soft shadows, rounded corners, gradient accents
- Fully responsive (desktop, tablet, mobile)
- Accessible: semantic HTML, ARIA labels, keyboard navigation, focus states

### Keyboard shortcuts
- `N` — focus the new task input
- `/` — focus the search box
- `T` — toggle dark / light theme
- `Esc` — cancel edit, clear search, or collapse the extra fields

## 📁 Project structure

```
.
├── index.html      # Semantic markup with ARIA, template, and SVG icons
├── style.css       # CSS variables, glassmorphism, light/dark themes, animations
├── main.js         # Modular vanilla JS, event delegation, localStorage
└── README.md
```

## 🚀 Run it

It's a static project — open `index.html` in any modern browser. No build step, no dependencies.

```bash
# or serve locally
python3 -m http.server 8000
# then visit http://localhost:8000
```
