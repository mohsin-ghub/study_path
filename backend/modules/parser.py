"""Parser module — extract structured topics from raw syllabus text."""

from __future__ import annotations

import re
from typing import List

from pydantic import BaseModel


class Topic(BaseModel):
    id: int
    title: str
    subtopics: List[str]
    weight: float  # relative complexity weight
    content: str  # original text chunk for this topic


# ── Heading / numbering patterns ────────────────────────────────────────

_HEADING_PATTERNS = [
    # "Unit 1: Title" / "Module 2 - Title" / "Chapter 3. Title"
    re.compile(
        r"^(?:unit|module|chapter|section|part)\s*[\d]+[.:)\-\s]*(.+)",
        re.IGNORECASE,
    ),
    # Numeric headings: "1. Title", "1.1 Sub", "2) Title"
    re.compile(r"^(\d+(?:\.\d+)*)[.:)\-\s]+(.+)"),
    # Roman numeral headings: "I. Title", "IV - Title"
    re.compile(r"^((?:I{1,3}|IV|VI{0,3}|IX|X{1,3}))[.:)\-\s]+(.+)", re.IGNORECASE),
    # ALL-CAPS headings (at least 4 chars)
    re.compile(r"^([A-Z][A-Z\s]{3,})$"),
]


def _is_heading(line: str) -> tuple[bool, str]:
    """Return (True, title) if the line looks like a section heading."""
    stripped = line.strip()
    if not stripped:
        return False, ""

    for pat in _HEADING_PATTERNS:
        m = pat.match(stripped)
        if m:
            # Grab the last captured group as the title
            title = m.group(m.lastindex or 0).strip(" .:)-")
            if title:
                return True, title

    return False, ""


def _estimate_weight(content: str, subtopics: list[str]) -> float:
    """Simple weight heuristic based on text length + subtopic count."""
    word_count = len(content.split())
    sub_count = len(subtopics)
    # normalise: base 1 + every 50 words adds 0.5, each subtopic adds 0.5
    return round(1.0 + word_count / 100 + sub_count * 0.5, 2)


def parse_syllabus(text: str, max_topics: int = 100) -> List[Topic]:
    """Parse raw syllabus text into a list of Topic objects."""
    lines = text.splitlines()
    topics: list[Topic] = []
    current_title: str | None = None
    current_lines: list[str] = []
    subtopics: list[str] = []
    topic_id = 0

    def _flush():
        nonlocal topic_id, current_title, current_lines, subtopics
        if current_title and current_lines:
            topic_id += 1
            content = "\n".join(current_lines)
            topics.append(
                Topic(
                    id=topic_id,
                    title=current_title,
                    subtopics=subtopics[:],
                    weight=_estimate_weight(content, subtopics),
                    content=content,
                )
            )
        current_title = None
        current_lines = []
        subtopics = []

    for line in lines:
        is_head, title = _is_heading(line)
        if is_head:
            if not current_title and any(s.strip() for s in current_lines):
                current_title = "Introduction"
            _flush()
            current_title = title
            current_lines.append(line)
        elif current_title is not None:
            current_lines.append(line)
            # Detect subtopic bullets: "- item", "* item", "• item"
            sub_match = re.match(r"^\s*[-*•]\s+(.+)", line)
            if sub_match:
                subtopics.append(sub_match.group(1).strip())
        else:
            # Lines before first heading — treat as a single intro topic
            current_lines.append(line)

    # If we have lines but no heading was ever found, wrap everything
    if not topics and current_title is None and current_lines:
        content = "\n".join(current_lines)
        # Try to split by sentences into rough topics
        sentences = re.split(r"(?<=[.!?])\s+", content)
        chunk_size = max(1, len(sentences) // 5) if len(sentences) > 5 else 1
        for i in range(0, len(sentences), chunk_size):
            topic_id += 1
            chunk = " ".join(sentences[i : i + chunk_size])
            title_candidate = chunk.split(".")[0][:80]
            topics.append(
                Topic(
                    id=topic_id,
                    title=title_candidate.strip(),
                    subtopics=[],
                    weight=_estimate_weight(chunk, []),
                    content=chunk,
                )
            )
    else:
        _flush()

    # If still nothing, return a single generic topic
    if not topics:
        topics.append(
            Topic(
                id=1,
                title="General Study Material",
                subtopics=[],
                weight=1.0,
                content=text,
            )
        )

    if len(topics) <= max_topics:
        return topics

    # PDFs often contain numbered lines and running headers. Keep adjacent
    # sections together so the review day still fits the daily minute budget.
    grouped = []
    for i in range(max_topics):
        group = topics[i * len(topics) // max_topics:(i + 1) * len(topics) // max_topics]
        content = "\n".join(t.content for t in group)
        bullets = [b for t in group for b in t.subtopics]
        title = group[0].title[:80]
        if len(group) > 1:
            title += " – " + group[-1].title[:80]
        grouped.append(Topic(id=i+1, title=title, content=content, subtopics=bullets,
                             weight=_estimate_weight(content, bullets)))
    return grouped
