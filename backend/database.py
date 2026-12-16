from datetime import datetime
from sqlalchemy import JSON, ForeignKey, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker
from .config import DB_URL

engine = create_engine(DB_URL, connect_args={"check_same_thread": False})
Session = sessionmaker(engine, expire_on_commit=False)

class Base(DeclarativeBase):
    pass

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str]
    email: Mapped[str] = mapped_column(unique=True)
    password: Mapped[str]

class Token(Base):
    __tablename__ = "tokens"
    token: Mapped[str] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))

class Owned:
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    created: Mapped[datetime] = mapped_column(default=datetime.now)

class Task(Owned, Base):
    __tablename__ = "tasks"
    title: Mapped[str]
    due: Mapped[str] = mapped_column(default="")
    done: Mapped[bool] = mapped_column(default=False)

class Note(Owned, Base):
    __tablename__ = "notes"
    title: Mapped[str]
    subject: Mapped[str]
    filename: Mapped[str]
    text: Mapped[str]

class Message(Owned, Base):
    __tablename__ = "messages"
    role: Mapped[str]
    content: Mapped[str]

class Quiz(Owned, Base):
    __tablename__ = "quizzes"
    topic: Mapped[str]
    questions: Mapped[list] = mapped_column(JSON)
    score: Mapped[int | None]

class Enrollment(Owned, Base):
    __tablename__ = "enrollments"
    course_id: Mapped[str]

class PYQPaper(Owned, Base):
    __tablename__ = "pyq_papers"
    title: Mapped[str]
    subject: Mapped[str]
    text: Mapped[str]

def init_db():
    Base.metadata.create_all(engine)

def get_db():
    with Session() as db:
        yield db
