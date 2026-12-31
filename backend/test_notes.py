import io
import os
import unittest
from unittest.mock import patch
from zipfile import ZipFile

import httpx
from fastapi.testclient import TestClient
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

from main import app


class NotesTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def upload(self, name, data):
        return self.client.post("/upload-notes", files={"file": (name, data)})

    @staticmethod
    def pdf_bytes(text):
        pdf = PdfWriter()
        page = pdf.add_blank_page(400, 400)
        font = DictionaryObject({NameObject("/Type"): NameObject("/Font"),
                                 NameObject("/Subtype"): NameObject("/Type1"),
                                 NameObject("/BaseFont"): NameObject("/Helvetica")})
        page["/Resources"][NameObject("/Font")] = DictionaryObject({NameObject("/F1"): font})
        stream = DecodedStreamObject()
        stream.set_data(b"BT /F1 12 Tf 30 350 Td (" + text.encode("ascii") + b") Tj ET")
        page[NameObject("/Contents")] = stream
        data = io.BytesIO()
        pdf.write(data)
        return data.getvalue()

    def test_pdf(self):
        text = "Inertia is resistance to a change of motion. " * 800 + "Final paragraph."
        self.assertEqual(self.upload("notes.PDF", self.pdf_bytes(text)).json()["text"], text)

    def test_word(self):
        data = io.BytesIO()
        with ZipFile(data, "w") as doc:
            doc.writestr("[Content_Types].xml", """<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
              <Override PartName="/word/document.xml"
                ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
            </Types>""")
            doc.writestr("word/document.xml", """<?xml version="1.0"?>
            <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
              <w:body><w:p><w:r><w:t>Light waves</w:t></w:r></w:p></w:body>
            </w:document>""")
        self.assertEqual(self.upload("notes.docx", data.getvalue()).json(), {"text": "Light waves"})

    def test_reject_bad_files(self):
        for name in ("notes.doc", "bad.pdf", "file.docx"):
            self.assertEqual(self.upload(name, b"not valid").status_code, 422)
        self.assertEqual(self.upload("script.js", b"invalid").status_code, 415)

    @patch("modules.notes.httpx.post")
    @patch("modules.notes.gemini_settings", return_value=(None, "test"))
    def test_no_fallback(self, settings, post):
        data = {"notes": "Gravity attracts matter.", "question": "Summarize"}
        self.assertEqual(self.client.post("/chat", json=data).status_code, 503)
        self.assertEqual(self.client.post("/chat", json={**data, "cloud":False}).status_code, 422)
        post.assert_not_called()

    @patch("modules.notes.gemini_settings", return_value=("test", "model"))
    @patch("modules.notes.generate", side_effect=["first", "last", "combined"])
    def test_long_chat(self, generate, settings):
        text = "Study matter. " * 20000 + "End of document."
        r = self.client.post("/chat", json={"notes":text, "question":"Summarize"})
        self.assertEqual(r.json(), {"answer":"combined"})
        calls = generate.call_args_list
        self.assertEqual("".join(c.args[3] for c in calls[:-1]), text)
        self.assertIn("last", calls[-1].args[3])

    @patch.dict(os.environ, GEMINI_API_KEY="example")
    @patch("modules.notes.httpx.post")
    def test_chat(self, post):
        post.return_value = httpx.Response(200, request=httpx.Request("POST", "https://example.org"),
            json={"candidates":[{"content":{"parts":[{"text":"It is a force."}]}}]})
        data = {"notes":"Gravity attracts matter.", "question":"Explain it",
                "history":[{"question":"What is this about?", "answer":"Gravity"}]}
        self.assertEqual(self.client.post("/chat", json=data).json()["answer"], "It is a force.")
        self.assertIn("Gravity attracts", str(post.call_args.kwargs["json"]))
        self.assertIn("What is this about?", str(post.call_args.kwargs["json"]))
        post.return_value = httpx.Response(429)
        self.assertEqual(self.client.post("/chat", json=data).status_code, 429)
