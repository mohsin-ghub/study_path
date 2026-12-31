"""Build reproducible cloze questions from the student's own text."""
import random
import re

STOP = set("chapter module section unit part this that from with into about their the and for are was how can has have which its not".split())


def terms(text):
    return list(dict.fromkeys(w for w in re.findall(r"\b[^\W_]{3,}\b", text.lower()) if w not in STOP))


def generate_quiz(topic, vocabulary):
    rng = random.Random(topic.content)
    questions = []
    used = set()
    lines = re.split(r"\n|(?<=[.!?])\s+", topic.content)
    for line in lines[1:] + lines[:1]:
        line = line.strip(" -*•")[:300]
        candidates = [w for w in terms(line) if w not in used]
        if not candidates:
            continue
        answer = max(candidates, key=len)
        used.add(answer)
        prompt = re.sub(r"\b" + re.escape(answer) + r"\b", "____", line, flags=re.I)
        others = [word for word in vocabulary if word not in terms(line)]
        options = rng.sample(others, min(3, len(others))) + [answer] if others else []
        rng.shuffle(options)
        questions.append(dict(question=prompt, answer=answer, options=options))
        if len(questions) == 5:
            break
    return questions
