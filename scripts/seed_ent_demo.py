"""Демо для показа: колледж, учитель, банк ЕНТ (backend/.../Library/Packs/ent-kz), тест по шаблону,
группа учеников, открытый на 60 дней экзамен и одна сданная попытка (чтобы были результаты).
Повторный запуск ничего не дублирует.

    KT_URL=https://<сайт> KT_DEMO_PASSWORD=<пароль учителя> python3 scripts/seed_ent_demo.py

Печатает логины учеников (только при первом создании группы)."""
import json, os, pathlib, urllib.request, urllib.error
from datetime import datetime, timedelta, timezone

U = os.environ.get("KT_URL", "http://localhost:3000").rstrip("/")
EMAIL = os.environ.get("KT_DEMO_EMAIL", "demo@kt.kz")
PASSWORD = os.environ["KT_DEMO_PASSWORD"]
BANK = pathlib.Path(__file__).resolve().parent.parent / "backend/src/KtPlatform.Application/Library/Packs/ent-kz"


def call(method, path, body=None, token=None):
    req = urllib.request.Request(U + path, method=method, data=json.dumps(body).encode() if body is not None else None)
    req.add_header("Content-Type", "application/json")
    if token: req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req, timeout=120) as r: raw = r.read(); return json.loads(raw) if raw else None
    except urllib.error.HTTPError as e: raise SystemExit(f"{e.code} {method} {path}: {e.read()[:300]}")


try:
    T = call("POST", "/api/auth/login", {"login": EMAIL, "password": PASSWORD})["accessToken"]
except SystemExit:
    T = call("POST", "/api/auth/register-teacher", {"fullName": "Айгүл Бекова", "email": EMAIL, "password": PASSWORD,
                                                    "organizationName": "Демо колледж"})["accessToken"]

subs = {s["name"]: s["id"] for s in call("GET", "/api/subjects", token=T)}
plan = [("Математика", "matematika.json"), ("Алгоритмдеу және бағдарламалау негіздері", "informatika.json")]
for name, fname in plan:
    if name not in subs:
        subs[name] = call("POST", "/api/subjects", {"name": name}, T)["id"]
    have = call("GET", f"/api/questions?SubjectId={subs[name]}&PageSize=1", token=T)["total"]
    if have == 0:
        questions = json.loads((BANK / fname).read_text(encoding="utf-8"))
        ids = call("POST", "/api/questions/import", {"subjectId": subs[name], "questions": questions}, T)["ids"]
        for qid in ids: call("POST", f"/api/questions/{qid}/approve", token=T)
        print(f"{name}: импортировано и одобрено {len(ids)}")

tests = call("GET", "/api/tests", token=T)
tests = tests["items"] if isinstance(tests, dict) else tests
test = next((t for t in tests if t["title"] == "ҰБТ сынақ №1"), None) or call("POST", "/api/tests/from-template", {
    "templateKey": "ent-shortened", "title": "ҰБТ сынақ №1", "language": "kz",
    "sections": [{"key": "general-professional", "subjectId": subs["Математика"]},
                 {"key": "special", "subjectId": subs["Алгоритмдеу және бағдарламалау негіздері"]}]}, T)

groups = {g["name"]: g["id"] for g in call("GET", "/api/groups", token=T)}
creds = []
if "ИС-22" not in groups:
    groups["ИС-22"] = call("POST", "/api/groups", {"name": "ИС-22"}, T)["id"]
    creds = call("POST", f"/api/groups/{groups['ИС-22']}/students",
                 {"fullNames": ["Айбек Серіков", "Дана Нұрланова", "Ерлан Қасымов", "Мадина Әлиева", "Нұрсұлтан Төлеуов"]}, T)

exams = call("GET", "/api/exams", token=T)
exam = next((e for e in exams if e["testId"] == test["id"] and e["state"] != "closed"), None)
if not exam:
    now = datetime.now(timezone.utc)
    exam = call("POST", "/api/exams", {"testId": test["id"], "groupId": groups["ИС-22"],
                                       "startsAt": (now - timedelta(minutes=1)).isoformat(),
                                       "endsAt": (now + timedelta(days=60)).isoformat()}, T)

# Один ученик сдаёт экзамен по ключам — проверка подсчёта баллов на живой системе.
if creds:
    S = call("POST", "/api/auth/login", {"login": creds[0]["login"], "password": creds[0]["password"]})["accessToken"]
    view = call("POST", f"/api/my/exams/{exam['id']}/start", token=S)
    key = {}
    for name, fname in plan:
        for q in json.loads((BANK / fname).read_text(encoding="utf-8")):
            key[q["text"]] = {o["text"] for o in q["options"] if o["isCorrect"]}
    for section in view["sections"]:
        for q in section["questions"]:
            ids = [o["id"] for o in q["options"] if o["text"] in key[q["text"]]]
            call("PUT", f"/api/my/attempts/{view['id']}/answers", {"questionId": q["id"], "optionIds": ids}, S)
    res = call("POST", f"/api/my/attempts/{view['id']}/finish", token=S)
    print("Попытка по ключам:", json.dumps(res, ensure_ascii=False)[:300])

print(json.dumps({"site": U, "teacher": [EMAIL, PASSWORD], "exam": exam["title"] if "title" in exam else exam["id"],
                  "students": [[c["fullName"] if "fullName" in c else "", c["login"], c["password"]] for c in creds]},
                 ensure_ascii=False, indent=1))
