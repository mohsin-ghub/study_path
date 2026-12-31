"""Allocate exact minute budgets across the remaining calendar."""

def allocate(items, minutes):
    """Give each feasible item a minute, then use largest remainders."""
    if not items:
        return []
    pool = minutes - len(items)
    total = sum(weight for _, weight in items)
    quotas = [pool * w / total for _, w in items]
    blocks = [1 + int(q) for q in quotas]
    order = sorted(range(len(items)), key=lambda i: quotas[i] % 1, reverse=True)
    for i in order[:minutes - sum(blocks)]:
        blocks[i] += 1
    return [(item[0], n) for item, n in zip(items, blocks)]


def schedule(state):
    today, end = state["today"], state["total_days"]
    minutes = state["minutes"]
    past = state["plan"][:today - 1]
    if today > end:
        return
    missed = {b["id"] for day in past for b in day["blocks"]}
    queue = []
    for topic in state["topics"]:
        i = topic["id"]
        score = topic["score"]
        if topic["status"] in ("Mastered", "Completed"):
            continue
        if score is not None and score < 60:
            priority, factor = 0, 2
        elif topic["status"] == "Missed" or (i in missed and score is None):
            priority, factor = 1, 1.75
            topic["status"] = "Missed"
        elif score is not None:
            priority, factor = 2, 1.25
        else:
            priority, factor = 3, 1
        queue.append((priority, i, topic["weight"] * factor))
    queue.sort()
    remaining = end - today + 1
    reserve = end >= 3 and remaining > 1 and len(queue) <= (remaining-1)*minutes
    count = remaining - int(reserve)
    work = [(i, w) for _, i, w in queue]
    days = list(past)
    if today == end and end >= 3:
        # Retain the revision day and weight it towards unfinished material.
        work += [(t["id"], t["weight"] * .5) for t in state["topics"]
                 if t["status"] in ("Completed", "Mastered")]
    if work:
        blocks = iter(allocate(work, count * minutes))
        i, left = next(blocks)
        for day in range(today, today + count):
            budget = minutes
            sessions = []
            while budget:
                take = min(left, budget)
                sessions.append({"id": i, "minutes": take})
                budget -= take
                left -= take
                if not left:
                    i, left = next(blocks, (None, 0))
            days.append({"day": day, "blocks": sessions, "is_revision": day == end and end >= 3})
    # Keep unused days available for optional spaced review.
    review = sorted(state["topics"], key=lambda t: t["score"] if t["score"] is not None else 75)
    while len(days) < end:
        pairs = [(t["id"], 1) for t in review]
        days.append({"day": len(days)+1, "is_revision": True,
                     "blocks": [{"id": i, "minutes": n} for i, n in allocate(pairs, minutes)]})
    state["plan"] = days
