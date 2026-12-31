# Study Path

Study Path turns PDFs, Word documents, pasted notes or images into a daily study schedule. Take a quiz, mark a topic complete, or record missed work to update your remaining schedule. Runs locally with React, TypeScript, FastAPI and SQLite. Local summaries and passage search work without a key. Gemini chat is optional.

![Study Path workspace with notes and study assistant](docs/workspace.png)

## Start locally

Use Python 3.13, Node.js 24 and npm. For image uploads, install Tesseract with English language data. On Windows, run `winget install --id UB-Mannheim.TesseractOCR -e`. The backend checks PATH and the standard Windows install directory. Text input works without the OCR executable.

From the repository root, start the API in PowerShell.

```powershell
cd backend
npm ci
py -3.13 -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

On macOS or Linux, use `python3.13 -m venv venv` and replace `.\venv\Scripts\python.exe` with `venv/bin/python`.

Open a second terminal from the repository root.

```sh
cd frontend
npm ci
npm run dev
```

Open [Study Path](http://localhost:5173). Vite forwards requests under `/api` to the local backend. [FastAPI docs](http://127.0.0.1:8000/docs) describe the endpoints. A static production build needs the same proxy with the prefix stripped.

## Study assistant

Drop a text PDF (up to 100 pages), DOC or DOCX into **Study material**. The document limit is 10 MiB per file. Additional files append to the editor. For scanned pages use image OCR. Review the text before generating a plan. Word extraction runs through Node.js, so install the backend npm dependencies as shown above.

Select **Summarize my notes** for an extractive summary or type a keyword to find related sentences. These run on the local backend. The chat clears when notes change or the page reloads.

### Optional Gemini chat

1. Get a [Google AI Studio key](https://aistudio.google.com/apikey). Check [free-tier availability and limits](https://ai.google.dev/gemini-api/docs/pricing) for your account.
2. Copy `backend/.env.example` to `backend/.env` if it does not exist. Set `GEMINI_API_KEY` there. Never put a key in the frontend or commit it.
3. Restart FastAPI, reload the page and select **Use Gemini** in the assistant. Try asking for an example or an explanation of a difficult concept.

Only Gemini mode sends the full notes, question and up to four recent Gemini turns to Google. Avoid sensitive information. You can change `GEMINI_MODEL` to another compatible generateContent model. Local mode remains available if the service is unavailable.

## Try a plan

Paste the example below, pick four days and one hour per day, then generate a plan. For better recall questions, include explanatory sentences under each heading.

```text
Unit 1: Mechanics
- Kinetic energy depends on mass and velocity.
- Acceleration measures the rate of change of velocity.
- Friction opposes relative motion between surfaces.

Unit 2: Thermodynamics
- Heat flows from hotter bodies to cooler bodies.
- Evaporation changes a liquid into a gas.
```

1. Open today's topic and read the summary. Take the quiz and submit all answers for grading.
2. Check your score and the next recommended session. **Missed** prioritizes the topic for catch-up. **Mark complete** takes it out of regular study. Both clear its active score. Reopen a completed topic under **Topic results**.
3. Choose **End day** to advance early. Otherwise the calendar catches up when the plan loads on a later server date. Day numbers never move backwards. The final day becomes read-only after you finish it.
4. Use **New plan** to delete the active plan and start again.

## Scheduling rules

The planner weights topics by length and subtopic count. It distributes integer minutes across study days and reserves the last day for revision on plans of three days or longer.

| Latest result | Scheduling decision | Weight multiplier |
| --- | --- | ---: |
| Below 60% | Practice first | 2.00 |
| Missed or left unfinished without a score | Catch up next | 1.75 |
| 60–79% | Review before new material | 1.25 |
| New | Study in syllabus order | 1.00 |
| 80% or higher, or manually completed | Keep for revision only | — |

Each update redistributes the full daily budget starting today. It preserves earlier allocations. There is no elapsed-time tracking. If all topics are complete, remaining days become optional review. The quiz average uses the latest active score per topic. Questions test recall of words from your notes using multiple choice or typed answers. Scores are a study aid, not a prediction of exam performance.

## Data and limits

- The browser saves a random plan key in local storage. The API stores the full text of your notes, quiz answers and progress in `backend/plans.sqlite3`. Clearing browser storage loses the reference and leaves the database record behind.
- Keep the server on loopback. Anyone with a plan key can read, change or delete that plan. There are no user accounts or public hosting safeguards. The database and virtual environments are ignored by Git.
- Input limits are 3–30,000 characters, 1–365 days, 0.5–24 hours per day and up to 100 topics, capped at one topic per available daily minute. OCR supports PNG, JPEG and WebP up to 5 MiB and 12 megapixels, with a 20-second Tesseract timeout.
- The parser and quiz generator work best with English notes. Summaries extract existing sentences. Short headings alone offer little material for questions.

## Verify changes

From `backend` run `venv\Scripts\python.exe -m unittest -v` and `venv\Scripts\python.exe -m pip check`. The OCR smoke test uses Windows Arial and skips when prerequisites are missing. Tests use disposable databases.

From `frontend` run `npm run build` for type checking and bundling, and `npm audit` to review dependency advisories.
