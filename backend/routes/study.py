import uuid
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from .. import config
from ..auth import current_user
from ..database import Enrollment, Message, Note, PYQPaper, Quiz, Task, get_db
from ..services import ai, pdf

router = APIRouter(prefix="/api")

def mine(db, model, user):
    return db.scalars(select(model).where(model.user_id == user.id).order_by(model.id)).all()

def owned(db, model, item_id, user):
    item = db.get(model, item_id)
    if not item or item.user_id != user.id:
        raise HTTPException(404, "Not found.")
    return item

class TaskIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    due: str = Field("", pattern=r"^(\d{4}-\d{2}-\d{2})?$")

class Text(BaseModel):
    text: str = Field(min_length=1, max_length=2000)

class QuizIn(BaseModel):
    topic: str = Field("", max_length=200)
    note_id: int | None = None

class Answers(BaseModel):
    answers: list[int]

def task_out(t):
    return {"id": t.id, "title": t.title, "due": t.due, "done": t.done}

COURSES = [
    {"id": "python-foundations", "title": "Python Foundations", "category": "Programming", "level": "Beginner", "duration": "6 weeks", "lessons": 32, "description": "Build confidence with Python syntax, problem solving and small projects.", "color": "violet"},
    {"id": "dsa-essentials", "title": "Data Structures & Algorithms", "category": "Computer Science", "level": "Intermediate", "duration": "8 weeks", "lessons": 45, "description": "Learn core data structures, algorithm patterns and complexity analysis.", "color": "blue"},
    {"id": "dbms-mastery", "title": "DBMS Mastery", "category": "Computer Science", "level": "Beginner", "duration": "4 weeks", "lessons": 24, "description": "Understand SQL, normalization, transactions and database design.", "color": "cyan"},
    {"id": "operating-systems", "title": "Operating Systems", "category": "Computer Science", "level": "Intermediate", "duration": "5 weeks", "lessons": 28, "description": "Explore processes, threads, scheduling, memory and file systems.", "color": "orange"},
    {"id": "cloud-native", "title": "Cloud & Cloud Native Basics", "category": "Cloud", "level": "Beginner", "duration": "5 weeks", "lessons": 26, "description": "Get started with cloud concepts, containers and observability.", "color": "green"},
    {"id": "web-development", "title": "Modern Web Development", "category": "Development", "level": "Beginner", "duration": "7 weeks", "lessons": 38, "description": "Create responsive web interfaces and connect them to APIs.", "color": "pink"},
]

@router.get("/courses")
def courses(user=Depends(current_user), db=Depends(get_db)):
    enrolled = {e.course_id for e in mine(db, Enrollment, user)}
    return {"courses": [{**c, "enrolled": c["id"] in enrolled} for c in COURSES]}

@router.post("/courses/{course_id}/enroll")
def enroll(course_id: str, user=Depends(current_user), db=Depends(get_db)):
    if not any(c["id"] == course_id for c in COURSES):
        raise HTTPException(404, "Course not found.")
    existing = db.scalar(select(Enrollment).where(Enrollment.user_id == user.id, Enrollment.course_id == course_id))
    if not existing:
        db.add(Enrollment(user_id=user.id, course_id=course_id))
        db.commit()
    return {"ok": True, "course_id": course_id}

@router.get("/pyq")
def list_pyq(user=Depends(current_user), db=Depends(get_db)):
    papers = mine(db, PYQPaper, user)
    return {"papers": [{"id": p.id, "title": p.title, "subject": p.subject, "uploaded": p.created.isoformat(),
                         "analysis": analyze_pyq(p.text)} for p in papers]}

def analyze_pyq(text: str):
    import re
    lines = [re.sub(r"^\s*(?:Q(?:uestion)?\s*)?\d+[.)]\s*", "", line).strip() for line in text.splitlines()]
    questions = [line for line in lines if len(line) > 18 and ("?" in line or re.match(r"^(define|explain|describe|derive|compare|discuss|what|why|how|write|state|list)\b", line, re.I))]
    words = re.findall(r"[A-Za-z][A-Za-z-]{3,}", text.lower())
    stop = {"what","which","when","where","there","their","these","those","with","from","this","that","explain","define","describe","write","state","list","following","question","answer","using","about","into","your","have","will","shall","does","doesn"}
    from collections import Counter
    topics = [{"topic": w.title(), "mentions": n} for w, n in Counter(w for w in words if w not in stop).most_common(8)]
    return {"question_count": len(questions), "questions": questions[:20], "keyword_frequency": topics,
            "note": "Keyword frequency is estimated from text in this uploaded paper; repeated topics across multiple years require multiple papers."}

@router.post("/pyq")
def upload_pyq(file: UploadFile = File(), subject: str = Form(min_length=1, max_length=60),
               user=Depends(current_user), db=Depends(get_db)):
    raw = file.file.read(config.MAX_PDF + 1)
    extracted = pdf.extract(raw)
    paper = PYQPaper(user_id=user.id, title=(file.filename or "Question paper")[:120], subject=subject, text=extracted)
    db.add(paper); db.commit(); db.refresh(paper)
    return {"id": paper.id, "title": paper.title, "subject": paper.subject, "analysis": analyze_pyq(extracted)}

@router.delete("/pyq/{item_id}")
def delete_pyq(item_id: int, user=Depends(current_user), db=Depends(get_db)):
    db.delete(owned(db, PYQPaper, item_id, user)); db.commit()
    return {"ok": True}

@router.get("/overview")
def overview(user=Depends(current_user), db=Depends(get_db)):
    return {
        "demo": not config.API_KEY,
        "activity": sorted(
            [{"kind": kind, "title": getattr(x, field), "at": x.created.isoformat()}
             for model, kind, field in ((Task, "Task added", "title"), (Note, "Note uploaded", "title"),
                                        (Quiz, "Quiz created", "topic"))
             for x in mine(db, model, user)], key=lambda a: a["at"], reverse=True),
        "tasks": [task_out(t) for t in mine(db, Task, user)],
        "notes": [{"id": n.id, "title": n.title, "subject": n.subject} for n in mine(db, Note, user)],
        "quizzes": [{"topic": q.topic, "score": q.score, "total": len(q.questions)}
                    for q in mine(db, Quiz, user) if q.score is not None],
        "chat": [{"role": m.role, "content": m.content} for m in mine(db, Message, user)],
    }

@router.post("/tasks")
def add_task(body: TaskIn, user=Depends(current_user), db=Depends(get_db)):
    task = Task(user_id=user.id, **body.model_dump())
    db.add(task)
    db.commit()
    return task_out(task)

@router.patch("/tasks/{item_id}")
def toggle(item_id: int, user=Depends(current_user), db=Depends(get_db)):
    task = owned(db, Task, item_id, user)
    task.done = not task.done
    db.commit()
    return task_out(task)

@router.delete("/tasks/{item_id}")
def remove_task(item_id: int, user=Depends(current_user), db=Depends(get_db)):
    db.delete(owned(db, Task, item_id, user))
    db.commit()
    return {"ok": True}

@router.post("/notes")
def upload(file: UploadFile = File(), subject: str = Form(min_length=1, max_length=60),
           user=Depends(current_user), db=Depends(get_db)):
    data = file.file.read(config.MAX_PDF + 1)
    text = pdf.extract(data)
    name = f"{uuid.uuid4().hex}.pdf"
    (config.UPLOADS / name).write_bytes(data)
    note = Note(user_id=user.id, title=(file.filename or "Note")[:120],
                subject=subject, filename=name, text=text)
    db.add(note)
    db.commit()
    return {"id": note.id}

@router.get("/notes/{item_id}/file")
def note_file(item_id: int, user=Depends(current_user), db=Depends(get_db)):
    note = owned(db, Note, item_id, user)
    return FileResponse(config.UPLOADS / note.filename, media_type="application/pdf")

@router.post("/notes/{item_id}/summary")
def summary(item_id: int, user=Depends(current_user), db=Depends(get_db)):
    return {"summary": ai.summarize(owned(db, Note, item_id, user).text)}

@router.delete("/notes/{item_id}")
def remove_note(item_id: int, user=Depends(current_user), db=Depends(get_db)):
    note = owned(db, Note, item_id, user)
    (config.UPLOADS / note.filename).unlink(missing_ok=True)
    db.delete(note)
    db.commit()
    return {"ok": True}

@router.post("/chat")
def chat(body: Text, user=Depends(current_user), db=Depends(get_db)):
    if config.API_KEY:
        history = [{"role": m.role, "content": m.content} for m in mine(db, Message, user)[-10:]]
        reply = ai.ask([{"role": "system", "content": "You are a clear, patient study tutor."},
                        *history, {"role": "user", "content": body.text}])
    else:
        reply = ("DEMO MODE: no AI model is connected, so I can't answer this. "
                 "Add LLM_API_KEY to your .env file and restart the server.")
    db.add_all([Message(user_id=user.id, role="user", content=body.text),
                Message(user_id=user.id, role="assistant", content=reply)])
    db.commit()
    return {"reply": reply}

@router.delete("/chat")
def clear_chat(user=Depends(current_user), db=Depends(get_db)):
    db.execute(delete(Message).where(Message.user_id == user.id))
    db.commit()
    return {"ok": True}

@router.post("/quizzes")
def new_quiz(body: QuizIn, user=Depends(current_user), db=Depends(get_db)):
    note = owned(db, Note, body.note_id, user) if body.note_id else None
    topic = body.topic.strip() or (note.title if note else "")
    if not topic:
        raise HTTPException(400, "Enter a topic or choose a note.")
    quiz = Quiz(user_id=user.id, topic=topic, score=None,
                questions=ai.make_quiz(topic, note.text if note else ""))
    db.add(quiz)
    db.commit()
    return {"id": quiz.id, "questions": [{"q": i["q"], "options": i["options"]} for i in quiz.questions]}

@router.post("/quizzes/{item_id}/submit")
def submit(item_id: int, body: Answers, user=Depends(current_user), db=Depends(get_db)):
    quiz = owned(db, Quiz, item_id, user)
    if quiz.score is not None or len(body.answers) != len(quiz.questions):
        raise HTTPException(400, "Answer every question once.")
    quiz.score = sum(a == i["answer"] for a, i in zip(body.answers, quiz.questions))
    db.commit()
    return {"score": quiz.score, "results": quiz.questions}
