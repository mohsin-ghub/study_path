import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, ImageFont

import main
from modules.parser import parse_syllabus

NOTES = """Unit 1: Energy
- Kinetic energy depends on motion.
- Potential energy depends on position.
- Heat moves between objects.
Unit 2: Forces
- Acceleration depends on force.
- Friction slows moving objects.
- Gravity attracts massive bodies."""


class StudyTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        db = patch.object(main, "DB", Path(tmp.name) / "test.sqlite3")
        db.start()
        self.addCleanup(db.stop)
        self.client = TestClient(main.app)
        self.addCleanup(self.client.close)

    def create(self, days=4, text=NOTES):
        self.state = self.client.post("/generate-plan", json={
            "syllabus_text": text, "days_left": days, "hours_per_day": 1
        }).json()
        self.headers = {"X-Plan-Key": self.state["key"]}
        return self.state

    def change(self, action, topic=1, answers=None):
        response = self.client.post("/progress", headers=self.headers, json={
            "version": self.state["version"], "action": action,
            "topic_id": topic, "answers": answers or []})
        self.assertEqual(response.status_code, 200, response.text)
        self.state = response.json()
        return self.state

    def test_large_plan(self):
        text = "\n".join(f"Chapter {i}: Mechanics\n" + "Study momentum. " * 25 for i in range(150))
        result = self.create(text=text)
        self.assertEqual(result["notes"], text.strip())
        self.assertEqual(len(result["topics"]), 60)
        self.assertIn("Mechanics", result["topics"][-1]["title"])

    def test_headings(self):
        topics = parse_syllabus("Start here\n" + NOTES)
        self.assertEqual([t.title for t in topics], ["Introduction", "Energy", "Forces"])
        self.assertEqual(len(topics[1].subtopics), 3)

    def test_calendar(self):
        for n in (1, 2, 3, 7, 365):
            for text in ("Unit 1: Physics", NOTES):
                days = self.create(n, text)["plan"]
                self.assertEqual([d["day"] for d in days], list(range(1, n+1)))
                for day in days:
                    self.assertEqual(sum(b["minutes"] for b in day["blocks"]), 60)
                self.assertEqual(days[-1]["is_revision"], n >= 3)

    def test_quiz(self):
        before = self.create()
        quiz = before["topics"][1]["quiz"]
        self.assertNotIn("answer", quiz[0])
        weak = self.change("quiz", 2, ["wrong"] * len(quiz))
        self.assertEqual(weak["topics"][1]["score"], 0)
        self.assertEqual(weak["plan"][0]["blocks"][0]["id"], 2)
        def minutes(state):
            return sum(b["minutes"] for d in state["plan"][:-1] for b in d["blocks"] if b["id"] == 2)
        self.assertGreater(minutes(weak), minutes(before))
        answers = weak["feedback"]["answers"]
        review = self.change("quiz", 2, answers[:-1] + ["wrong"])
        self.assertEqual(review["topics"][1]["status"], "Review")
        mastered = self.change("quiz", 2, answers)
        self.assertEqual(mastered["topics"][1]["status"], "Mastered")
        self.assertEqual(minutes(mastered), 0)
        self.assertEqual(self.client.get("/plan", headers=self.headers).json()["topics"], mastered["topics"])

    def test_missed_and_history(self):
        self.create()
        day = self.change("miss", 2)["plan"][0]
        self.assertEqual(day["blocks"][0]["id"], 2)
        later = self.change("advance")
        self.assertEqual(later["plan"][0], day)
        self.assertEqual(later["today"], 2)
        self.assertEqual(later["topics"][1]["status"], "Missed")
        self.assertEqual(self.change("complete")["topics"][0]["status"], "Completed")

    def test_isolation(self):
        self.create()
        old = self.headers
        self.change("complete")
        self.assertEqual(self.create()["topics"][0]["status"], "New")
        self.client.delete("/plan", headers=old)
        self.assertEqual(self.client.get("/plan", headers=old).status_code, 404)
        self.assertEqual(self.client.get("/plan", headers=self.headers).status_code, 200)

    def test_validation(self):
        self.create()
        for payload, status in [({"action":"advance","version":0},409),
                                ({"action":"quiz","version":1,"topic_id":1},422)]:
            self.assertEqual(self.client.post("/progress", headers=self.headers, json=payload).status_code, status)
        self.assertEqual(self.client.post("/upload-image", files={"file":("bad.png",b"invalid","image/png")}).status_code,422)

    def test_ocr(self):
        font_path = Path("C:/Windows/Fonts/arial.ttf")
        if not font_path.exists():
            self.skipTest("Windows OCR smoke test")
        image = Image.new("RGB", (640,120), "white")
        ImageDraw.Draw(image).text((20,20), "Study Physics", font=ImageFont.truetype(str(font_path),52), fill="black")
        stream = io.BytesIO()
        image.save(stream, format="PNG")
        response = self.client.post("/upload-image", files={"file":("test.png",stream.getvalue(),"image/png")})
        if response.status_code == 503:
            self.skipTest("Tesseract unavailable")
        self.assertIn("Physics", response.json()["text"])
