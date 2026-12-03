# PromptCrafter AI: Reverse Engineer Any Photo

**Upload any image, get the AI prompt behind it, edit it, and generate your own version.**

PromptCrafter AI looks at a reference image and works out a detailed prompt that would recreate it: the colours, background, camera angle, tone, aspect ratio and any text in the picture. Every part of that prompt is editable, so you can change the colours, swap the background or rewrite the text, then copy the finished prompt into your favourite image generator to make your own version.

---

## ✨ Features

- **Several ways to add an image**
  - Upload a file
  - Choose from your gallery
  - Paste straight from the clipboard (`Ctrl + V` / `Cmd + V`)
  - Fetch from an image URL
- **Optional instructions**: add your own notes to steer the analysis (e.g. "make it suitable for a poster").
- **Extracted colour palette**: the main colours with their names and hex codes, each one editable.
- **Editable attributes**: change the background, camera angle, tone and aspect ratio.
- **Text in image**: any text found in the image is pulled out so you can rewrite it.
- **Live generated prompt**: the final prompt updates as you edit, ready to copy with one click.
- **Reliable AI backend**: Gemini calls run on the server, with automatic retries and fallback models if a model is busy or rate-limited.

---

## 🧠 How it works

```
Image ──► Express server (/api/analyze-image) ──► Google Gemini
                                                    │
        Editable prompt template ◄── structured JSON (colours, attributes, text)
                 │
                 ▼
        Copy prompt ──► use in any image generator
```

1. The browser sends the image (as base64) to the server.
2. The server asks Gemini to analyse it and return structured data: a prompt template, a colour palette, attributes and any text in the image.
3. The app turns that data into an editor. Your edits are written back into the prompt as you make them.

Model fallback order: `gemini-3.8-flash` → `gemini-2.5-flash` → `gemini-3.1-flash-lite`

---

## 🛠️ Tech stack

| Layer      | Tools                                             |
|------------|---------------------------------------------------|
| Frontend   | React 19, TypeScript, Vite 6, Tailwind CSS 4      |
| UI / Motion| lucide-react icons, Motion animations             |
| Backend    | Node.js, Express (`server.ts`, run with `tsx`)    |
| AI         | Google Gemini via `@google/genai`                 |

---

## 🚀 Getting started

### Prerequisites

- Node.js 18 or later (or [Bun](https://bun.sh))
- A Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey)

### 1. Clone the repository

```bash
git clone https://github.com/vatkararvind/reverse-engineer-any-photo.git
cd reverse-engineer-any-photo
```

### 2. Install dependencies

```bash
npm install
# or
bun install
```

### 3. Add your API key

Copy the example environment file and add your key:

```bash
cp .env.example .env
```

```env
GEMINI_API_KEY=your_gemini_api_key_here
APP_URL=http://localhost:3000
```

> ⚠️ Never commit your `.env` file. Your API key stays on the server and is never sent to the browser.

### 4. Run the app

```bash
npm run dev
```

Open **http://localhost:3000** in your browser.

---

## 📜 Available scripts

| Command           | What it does                                  |
|-------------------|-----------------------------------------------|
| `npm run dev`     | Starts the Express + Vite dev server on port 3000 |
| `npm run build`   | Builds the frontend for production            |
| `npm start`       | Runs the server                               |
| `npm run preview` | Previews the production build                 |
| `npm run lint`    | Type-checks the project with TypeScript       |
| `npm run clean`   | Deletes the `dist` folder                     |

---

## 📁 Project structure

```
reverse-engineer-any-photo/
├── server.ts                  # Express server and Gemini API endpoint
├── index.html
├── src/
│   ├── App.tsx                # Main app layout and state
│   ├── main.tsx               # React entry point
│   ├── index.css
│   ├── components/
│   │   ├── ImageInput.tsx     # Upload, paste, URL and gallery input
│   │   └── PromptEditor.tsx   # Colours, attributes, text and final prompt
│   └── services/
│       └── gemini.ts          # Client call to /api/analyze-image
├── .env.example
├── metadata.json
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## ☁️ Deploying

This project was created from the Google AI Studio app template, so you can deploy it straight from AI Studio to Cloud Run. AI Studio supplies `GEMINI_API_KEY` and `APP_URL` automatically from its Secrets panel.

To host it somewhere else, run it on any Node.js platform and set the `GEMINI_API_KEY` environment variable there.

---

## 💡 Tips for best results

- Use clear, good-quality reference images.
- Use the optional prompt box to say what you want, e.g. "focus on the lighting" or "make it a product shot".
- Change one attribute at a time to see how it affects the prompt.

---

## 🏷️ Topics

`gemini-api` · `generative-ai` · `image-to-prompt` · `prompt-engineering`

---

## 👤 Author

**Dr Arvind Vatkar** · [@vatkararvind](https://github.com/vatkararvind)

If you find this useful, please ⭐ star the repo!
