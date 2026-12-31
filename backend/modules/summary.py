"""Summary module — extractive summarisation of topic content (rule-based)."""

from __future__ import annotations

import re
from collections import Counter
from typing import List


# Common English stop words to ignore during scoring
_STOP_WORDS = frozenset(
    "a an the is are was were be been being have has had do does did "
    "will would shall should may might can could of in to for on with "
    "at by from as into through during before after above below and or "
    "but not nor so yet both either neither each every all any few more "
    "most other some such no only own same than too very it its this "
    "that these those i me my we our you your he him his she her they "
    "them their what which who whom how when where why if then also".split()
)


def _split_sentences(text: str) -> List[str]:
    """Split text into sentences."""
    raw = re.split(r"\n|(?<=[.!?])\s+", text.strip())
    return [s.strip(" -*•") for s in raw if s.strip(" -*•")]


def _tokenize(text: str) -> List[str]:
    """Simple whitespace + punctuation tokenizer, lowercased."""
    return [w.lower() for w in re.findall(r"[a-zA-Z]{2,}", text)]


def _score_sentence(
    sentence: str,
    word_freq: Counter,
    position: int,
    total: int,
) -> float:
    """Score a sentence by keyword frequency + positional bonus."""
    tokens = _tokenize(sentence)
    if not tokens:
        return 0.0

    # Keyword score: average word frequency (excluding stop words)
    meaningful = [t for t in tokens if t not in _STOP_WORDS]
    if not meaningful:
        return 0.0
    keyword_score = sum(word_freq.get(t, 0) for t in meaningful) / len(meaningful)

    # Positional bonus: first and last sentences are more important
    pos_bonus = 0.0
    if position == 0:
        pos_bonus = 2.0
    elif position == total - 1:
        pos_bonus = 1.0
    elif position == 1:
        pos_bonus = 0.5

    # Penalize very long or very short sentences
    length = len(tokens)
    length_penalty = 1.0
    if length < 5:
        length_penalty = 0.5
    elif length > 40:
        length_penalty = 0.7

    return (keyword_score + pos_bonus) * length_penalty


def generate_summary(topic_title: str, content: str, max_points: int = 5) -> List[str]:
    """Return up to *max_points* bullet-point summary sentences for a topic."""
    sentences = _split_sentences(content)
    if not sentences:
        return [f"{topic_title} — no detailed content available."]

    # Build word frequency from the full content
    all_tokens = _tokenize(content)
    meaningful_tokens = [t for t in all_tokens if t not in _STOP_WORDS]
    word_freq = Counter(meaningful_tokens)

    # Score each sentence
    scored = [
        (s, _score_sentence(s, word_freq, i, len(sentences)))
        for i, s in enumerate(sentences)
    ]
    scored.sort(key=lambda x: x[1], reverse=True)

    # Take top sentences, then re-order by original position
    top = scored[: max_points]
    top_sentences = {s for s, _ in top}
    ordered = [s for s in sentences if s in top_sentences]

    return list(dict.fromkeys(ordered))[:max_points] or [sentences[0]]

