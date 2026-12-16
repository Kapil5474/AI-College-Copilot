import os, tempfile
os.environ["DB_URL"] = "sqlite:///" + tempfile.mkdtemp().replace("\\", "/") + "/t.db"
os.environ["LLM_API_KEY"] = ""
from fastapi.testclient import TestClient
from backend.main import app

def pdf():
    lines = ["A resistor is a component that limits electric current.", "Voltage is the potential difference across a circuit.",
             "Capacitance measures the charge stored for each volt applied."]
    body = "BT /F1 12 Tf 20 700 Td " + " ".join(f"({l}) Tj 0 -20 Td" for l in lines) + " ET"
    objs = ["<</Type/Catalog/Pages 2 0 R>>", "<</Type/Pages/Kids[3 0 R]/Count 1>>",
            "<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>",
            f"<</Length {len(body)}>>\nstream\n{body}\nendstream", "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>"]
    out, offs = "%PDF-1.4\n", []
    for i, o in enumerate(objs, 1):
        offs.append(len(out)); out += f"{i} 0 obj\n{o}\nendobj\n"
    x = len(out)
    out += "xref\n0 6\n0000000000 65535 f \n" + "".join(f"{o:010} 00000 n \n" for o in offs)
    return (out + f"trailer<</Size 6/Root 1 0 R>>\nstartxref\n{x}\n%%EOF").encode()

def test_flow():
    c = TestClient(app)
    r = c.post("/api/auth/register", json={"name": "Asha", "email": "a@b.co", "password": "password123"})
    assert r.status_code == 200
    h = {"Authorization": "Bearer " + r.json()["token"]}
    assert c.post("/api/auth/login", json={"email": "a@b.co", "password": "wrongpass1"}).status_code == 401
    t = c.post("/api/tasks", json={"title": "Revise"}, headers=h).json()["id"]
    assert c.patch(f"/api/tasks/{t}", headers=h).json()["done"]
    assert c.delete(f"/api/tasks/{t}", headers=h).status_code == 200
    up = c.post("/api/notes", data={"subject": "Physics"}, files={"file": ("n.pdf", pdf())}, headers=h)
    assert up.status_code == 200, up.text
    n = up.json()["id"]
    assert c.post("/api/notes", data={"subject": "x"}, files={"file": ("n.pdf", b"no")}, headers=h).status_code == 400
    assert c.post(f"/api/notes/{n}/summary", headers=h).status_code == 200
    assert c.get(f"/api/notes/{n}/file", headers=h).status_code == 200
    q = c.post("/api/quizzes", json={"note_id": n}, headers=h).json()
    a = {"answers": [0] * len(q["questions"])}
    assert c.post(f"/api/quizzes/{q['id']}/submit", json=a, headers=h).status_code == 200
    assert c.post("/api/chat", json={"text": "hi"}, headers=h).status_code == 200
    assert c.delete("/api/chat", headers=h).status_code == 200
    assert c.delete(f"/api/notes/{n}", headers=h).status_code == 200
    catalog = c.get("/api/courses", headers=h)
    assert catalog.status_code == 200 and len(catalog.json()["courses"]) >= 5
    course_id = catalog.json()["courses"][0]["id"]
    assert c.post(f"/api/courses/{course_id}/enroll", headers=h).status_code == 200
    assert next(x for x in c.get("/api/courses", headers=h).json()["courses"] if x["id"] == course_id)["enrolled"]
    pyq = c.post("/api/pyq", data={"subject": "Physics"}, files={"file": ("paper.pdf", pdf())}, headers=h)
    assert pyq.status_code == 200, pyq.text
    assert c.get("/api/pyq", headers=h).json()["papers"]
    assert c.get("/api/overview", headers=h).status_code == 200
    assert c.get("/", headers=h).status_code == 200
    c.post("/api/auth/logout", headers=h)
    assert c.get("/api/overview", headers=h).status_code == 401
