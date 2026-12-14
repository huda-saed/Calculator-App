# Calculator App

A modern calculator built with plain HTML, CSS, and JavaScript. No frameworks, no build step, no dependencies.

## Features

- Addition, subtraction, multiplication, and division
- Percentage calculations (`50%` = 0.5, `200 + 10%` = 220, `200 − 10%` = 180)
- **AC** (clear all) and **delete** (remove last digit)
- Decimal numbers, with floating-point rounding (`0.1 + 0.2` = 0.3)
- Live result preview while you type
- Calculation history saved in `localStorage` (latest 50), with **Clear history**
- Click a history entry to reuse its result, or copy it with the copy icon
- Dark and light themes, saved in `localStorage` (first visit follows your system setting)
- Full keyboard support
- Copy the current result with the **Copy** button or `Ctrl/Cmd + C`
- Clear error messages ("Cannot divide by zero", "Incomplete expression", ...)
- Responsive layout: side-by-side on desktop, history bottom sheet on mobile
- Expressions are parsed by a custom parser. `eval()` is never used.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `0`–`9` | Enter digits |
| `.` or `,` | Decimal point |
| `+` `-` `*` `/` | Add, subtract, multiply, divide (`x` also multiplies) |
| `%` | Percent |
| `Enter` or `=` | Calculate |
| `Backspace` | Delete last digit |
| `Esc` or `Delete` | Clear all (AC) |
| `Ctrl/Cmd + C` | Copy result (when no text is selected) |

## Project structure

```
Calculator-App/
├── index.html   # Page structure
├── style.css    # Styles, themes, responsive layout
├── script.js    # Calculator engine, state, and UI logic
└── README.md
```

## Run it locally

### Option 1: VS Code + Live Server (recommended)

1. Install [Visual Studio Code](https://code.visualstudio.com/).
2. Open the **Extensions** panel (`Ctrl+Shift+X`), search for **Live Server** (by Ritwick Dey), and install it.
3. Choose **File → Open Folder…** and select the `Calculator-App` folder.
4. Right-click `index.html` and choose **Open with Live Server** (or click **Go Live** in the bottom-right status bar).
5. Your browser opens at `http://127.0.0.1:5500` and reloads automatically when you save changes.

### Option 2: No tools

Double-click `index.html` to open it in any modern browser. Everything works from `file://`, except that Copy uses a fallback method outside secure contexts.

## Upload to GitHub

### Option 1: Git command line

1. Create a new empty repository on [github.com/new](https://github.com/new) named `Calculator-App`. Leave "Add a README" unchecked.
2. In a terminal, from inside the `Calculator-App` folder, run:

```bash
git init
git add .
git commit -m "Add calculator app"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/Calculator-App.git
git push -u origin main
```

Replace `YOUR-USERNAME` with your GitHub username.

### Option 2: Upload in the browser

1. Create a new repository on GitHub.
2. Click **uploading an existing file**.
3. Drag in `index.html`, `style.css`, `script.js`, and `README.md` (the files, not the folder).
4. Click **Commit changes**.

### Option 3: VS Code

1. Open the folder in VS Code and click the **Source Control** icon.
2. Click **Initialize Repository**, type a message, and click **Commit**.
3. Click **Publish Branch** and choose a public or private repository.

## Publish it as a website (optional)

1. In your GitHub repository, open **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Choose branch `main` and folder `/ (root)`, then click **Save**.
4. After a minute, your calculator is live at `https://YOUR-USERNAME.github.io/Calculator-App/`.

## Browser support

Current versions of Chrome, Edge, Firefox, and Safari, on desktop and mobile.

## License

Free to use, modify, and share.
