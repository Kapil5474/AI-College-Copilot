import hashlib, hmac, os, re, secrets
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from .database import Token, User, get_db

router = APIRouter(prefix="/api/auth")

class Login(BaseModel):
    email: str = Field(max_length=200)
    password: str = Field(min_length=8, max_length=128)

class Register(Login):
    name: str = Field(min_length=2, max_length=60)

def hash_pw(password, salt=None):
    salt = salt or os.urandom(16)
    return salt.hex() + ":" + hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 600_000).hex()

def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()

def issue(db, user):
    token = secrets.token_urlsafe(32)
    db.add(Token(token=digest(token), user_id=user.id))
    db.commit()
    return {"token": token, "name": user.name}

def current_user(authorization: str = Header(""), db=Depends(get_db)):
    row = db.get(Token, digest(authorization.removeprefix("Bearer ")))
    if not row:
        raise HTTPException(401, "Please log in again.")
    return db.get(User, row.user_id)

@router.post("/register")
def register(body: Register, db=Depends(get_db)):
    email = body.email.strip().lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(400, "Enter a valid email address.")
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(409, "That email is already registered.")
    user = User(name=body.name.strip(), email=email, password=hash_pw(body.password))
    db.add(user)
    db.commit()
    return issue(db, user)

@router.post("/login")
def login(body: Login, db=Depends(get_db)):
    user = db.scalar(select(User).where(User.email == body.email.strip().lower()))
    if not user or not hmac.compare_digest(
            user.password, hash_pw(body.password, bytes.fromhex(user.password.split(":")[0]))):
        raise HTTPException(401, "Wrong email or password.")
    return issue(db, user)

@router.post("/logout")
def logout(authorization: str = Header(""), db=Depends(get_db)):
    row = db.get(Token, digest(authorization.removeprefix("Bearer ")))
    if row:
        db.delete(row)
        db.commit()
    return {"ok": True}
