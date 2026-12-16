import json, random, re
from collections import Counter
import httpx
from fastapi import HTTPException
from .. import config

def ask(messages):
    try:
        r = httpx.post(f"{config.BASE_URL}/chat/completions", timeout=60,
                       headers={"Authorization": f"Bearer {config.API_KEY}"},
                       json={"model": config.MODEL, "messages": messages})
        r.raise_for_status()
        return r.json()["choices"][0]["message"]["content"]
    except (httpx.HTTPError, KeyError, ValueError):
        raise HTTPException(502, "The AI service failed. Check your key, model and connection.")

def sentences(text):
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+", " ".join(text.split())) if len(s.split()) > 5]

def keywords(text):
    return Counter(w.lower() for w in re.findall(r"[A-Za-z]{5,}", text))

def summarize(text):
    if config.API_KEY:
        return ask([{"role": "user", "content":
            "Summarize these notes with headings Summary, Key points, Definitions:\n" + text[:15000]}])
    s, freq = sentences(text), keywords(text)
    top = sorted(s, key=lambda x: -sum(freq[w] for w in keywords(x)) / len(x.split()))[:5]
    defs = [x for x in s if re.search(r"\b(is|are|refers to|means)\b", x)][:5]
    return ("DEMO MODE (text extraction, not AI)\n\nKey sentences\n- " + "\n- ".join(top)
            + "\n\nPossible definitions\n- " + "\n- ".join(defs or ["None found"]))

def make_quiz(topic, text):
    if config.API_KEY:
        raw = ask([{"role": "user", "content":
            'Write 5 MCQs. Return only a JSON array of {"q":str,"options":[4 str],"answer":0-3,"why":str}.\n'
            f"Topic: {topic}\nMaterial: {text[:12000]}"}])
        try:
            items = json.loads(raw[raw.index("["):raw.rindex("]") + 1])
            assert items and all(len(i["options"]) == 4 and i["answer"] in range(4)
                                 and i["q"] and "why" in i for i in items)
            return items
        except (ValueError, KeyError, TypeError, AssertionError):
            raise HTTPException(502, "The AI returned an invalid quiz. Try again.")
    words = [w for w, _ in keywords(text).most_common(40)]
    items = []
    for s in sentences(text):
        found = [w for w in words if re.search(rf"\b{w}\b", s, re.I)]
        if found and len(words) >= 4:
            key = found[0]
            options = random.sample([w for w in words if w != key], 3) + [key]
            random.shuffle(options)
            items.append({"q": re.sub(rf"\b{key}\b", "_____", s, flags=re.I),
                          "options": options, "answer": options.index(key), "why": s})
        if len(items) == 5:
            break
    if not items:
        raise HTTPException(400, "Demo mode needs a note with a few full sentences. Or add an API key in .env.")
    return items
