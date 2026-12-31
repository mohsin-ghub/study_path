"""Local adaptive study planner API."""
import json
import secrets
import sqlite3
from contextlib import closing
from datetime import date
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, Header, HTTPException, UploadFile
from PIL import Image
from pydantic import BaseModel, Field, StringConstraints
from typing import Annotated

from modules.notes import router
from modules.ocr import extract_text_from_image
from modules.parser import parse_syllabus
from modules.planner import schedule
from modules.quiz import generate_quiz, terms
from modules.summary import generate_summary

app = FastAPI(title="Study Path", version="2.0")
app.include_router(router)
DB = Path(__file__).with_name("plans.sqlite3")
Token = Annotated[str, Header(alias="X-Plan-Key", min_length=32, max_length=64)]


class Request(BaseModel):
    syllabus_text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=30000)]
    days_left: int = Field(ge=1, le=365)
    hours_per_day: float = Field(ge=0.5, le=24)


class Update(BaseModel):
    version: int
    action: Literal["quiz", "complete", "miss", "reopen", "advance"]
    topic_id: int | None = None
    answers: list[Annotated[str, Field(max_length=300)]] = Field(default_factory=list, max_length=5)


@app.get("/")
def health():
    return {"status": "ok"}


@app.post("/upload-image")
def upload_image(file: UploadFile):
    if file.content_type not in {"image/png", "image/jpeg", "image/webp"}:
        raise HTTPException(415, "Choose a PNG, JPEG or WebP image.")
    limit = 5 * 1024 * 1024
    data = file.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(413, "Image exceeds 5 MB.")
    try:
        text = extract_text_from_image(data)
    except (ValueError, Image.DecompressionBombError, OSError):
        raise HTTPException(422, "Use a readable image under 12 megapixels.")
    except RuntimeError:
        raise HTTPException(503, "OCR unavailable or timed out. Check Tesseract and English language data.")
    if not text:
        raise HTTPException(422, "No text detected.")
    return {"text": text}


def connect():
    db = sqlite3.connect(DB)
    db.execute("CREATE TABLE IF NOT EXISTS plans (token TEXT PRIMARY KEY, data TEXT NOT NULL)")
    return db


def public(state):
    return {**state, "topics": [
        {**topic, "quiz": [dict(question=q["question"], options=q["options"]) for q in topic["quiz"]]}
        for topic in state["topics"]
    ]}


@app.post("/generate-plan")
def generate_plan(req: Request):
    parsed = parse_syllabus(req.syllabus_text)
    minutes = round(req.hours_per_day * 60)
    if len(parsed) > min(minutes, 100):
        raise HTTPException(422, f"Use at most {min(minutes, 100)} topics to fit daily review.")
    vocabulary = terms(req.syllabus_text)[:400]
    topics = [dict(id=t.id, title=t.title or "Notes", weight=t.weight, subtopics=t.subtopics,
                   summary=generate_summary(t.title, t.content), quiz=generate_quiz(t, vocabulary),
                   status="New", score=None, attempts=0) for t in parsed]
    state = dict(today=1, total_days=req.days_left, minutes=minutes, topics=topics, notes=req.syllabus_text, plan=[],
                 version=1, started=date.today().isoformat())
    schedule(state)
    key = secrets.token_urlsafe(32)
    with closing(connect()) as db, db:
        db.execute("INSERT INTO plans VALUES (?, ?)", (key, json.dumps(state)))
    return {**public(state), "key": key}


def load(db, key):
    db.execute("BEGIN IMMEDIATE")
    row = db.execute("SELECT data FROM plans WHERE token=?", (key,)).fetchone()
    if not row:
        raise HTTPException(404, "Plan no longer available.")
    state = json.loads(row[0])
    elapsed = (date.today() - date.fromisoformat(state["started"])).days + 1
    if min(elapsed, state["total_days"] + 1) > state["today"]:
        state["today"] = min(state["total_days"] + 1, elapsed)
        state["version"] += 1
        schedule(state)
    return state


def save(db, key, state):
    db.execute("UPDATE plans SET data=? WHERE token=?", (json.dumps(state), key))


@app.get("/plan")
def resume(key: Token):
    with closing(connect()) as db, db:
        state = load(db, key)
        save(db, key, state)
        return public(state)


@app.delete("/plan")
def delete(key: Token):
    with closing(connect()) as db, db:
        db.execute("DELETE FROM plans WHERE token=?", (key,))
    return {"deleted": True}


@app.post("/progress")
def progress(key: Token, update: Update):
    with closing(connect()) as db, db:
        state = load(db, key)
        if update.version != state["version"]:
            raise HTTPException(409, "Plan changed in another tab. Refresh to continue.")
        if state["today"] > state["total_days"]:
            raise HTTPException(409, "Study period ended. Refresh to see results.")
        feedback = None
        if update.action == "advance":
            state["today"] += 1
        else:
            topic = next((t for t in state["topics"] if t["id"] == update.topic_id), None)
            if not topic:
                raise HTTPException(422, "Unknown topic.")
            if update.action == "quiz":
                quiz = topic["quiz"]
                if not quiz or len(update.answers) != len(quiz):
                    raise HTTPException(422, "Answer every question.")
                correct = [a.strip().casefold() == q["answer"].casefold() for a, q in zip(update.answers, quiz)]
                score = round(100 * sum(correct) / len(quiz))
                status = "Mastered" if score >= 80 else "Review" if score >= 60 else "Practice"
                topic.update(status=status, score=score, attempts=topic["attempts"] + 1)
                feedback = dict(id=topic["id"], correct=correct, answers=[q["answer"] for q in quiz])
            else:
                status = {"complete": "Completed", "miss": "Missed", "reopen": "New"}[update.action]
                topic.update(status=status, score=None)
        state["version"] += 1
        schedule(state)
        save(db, key, state)
        return {**public(state), "feedback": feedback}
