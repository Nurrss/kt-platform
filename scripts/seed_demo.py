"""Демо-данные: учитель demo@kt.kz / Demo12345, 2 предмета, 60+ вопросов, группа ЭМ-22.
Запуск (API и фронт должны работать): python3 scripts/seed_demo.py
Печатает логины и пароли студентов (только при первом создании группы)."""
import json, urllib.request, urllib.error, random
U = "http://localhost:3000"  # через прокси Next.js — заодно проверяем rewrites
def call(method, path, body=None, token=None):
    req = urllib.request.Request(U + path, method=method, data=json.dumps(body).encode() if body is not None else None)
    req.add_header("Content-Type", "application/json")
    if token: req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req) as r: raw = r.read(); return json.loads(raw) if raw else None
    except urllib.error.HTTPError as e: raise SystemExit(f"{e.code} {path}: {e.read()[:300]}")

email = "demo@kt.kz"
try:
    T = call("POST", "/api/auth/login", {"login": email, "password": "Demo12345"})["accessToken"]
except SystemExit:
    T = call("POST", "/api/auth/register-teacher", {"fullName": "Айгуль Бекова", "email": email, "password": "Demo12345", "organizationName": "Алматинский политехнический колледж"})["accessToken"]

subs = {s["name"]: s["id"] for s in call("GET", "/api/subjects", token=T)}
for name in ["Электротехника", "Электрические машины"]:
    if name not in subs: subs[name] = call("POST", "/api/subjects", {"name": name}, T)["id"]
gen, spec = subs["Электротехника"], subs["Электрические машины"]

existing = call("GET", "/api/questions?PageSize=1", token=T)["total"]
if existing < 60:
    units = [("силы тока", "Ампер"), ("напряжения", "Вольт"), ("сопротивления", "Ом"), ("мощности", "Ватт"), ("заряда", "Кулон"), ("ёмкости", "Фарад"), ("индуктивности", "Генри"), ("частоты", "Герц")]
    allu = [u for _, u in units]
    def single(subject, i):
        what, right = units[i % len(units)]
        wrong = random.sample([u for u in allu if u != right], 3)
        opts = [{"text": right, "isCorrect": True}] + [{"text": w, "isCorrect": False} for w in wrong]
        random.shuffle(opts)
        return {"subjectId": subject, "question": {"type": "single", "language": "ru", "difficulty": random.choice(["easy", "medium", "hard"]), "topic": "Единицы СИ",
                "text": f"({i+1}) Единица измерения {what} в системе СИ?", "options": opts, "explanation": f"{what.capitalize()} измеряется в единицах «{right}»."}}
    for i in range(20): call("POST", "/api/questions", single(gen, i), T)
    for i in range(20): call("POST", "/api/questions", single(spec, i + 20), T)
    for i in range(10):
        call("POST", "/api/questions", {"subjectId": spec, "question": {"type": "multiple", "language": "ru", "difficulty": "medium", "topic": "Машины переменного тока",
            "text": f"({i+1}) Какие из перечисленных машин относятся к машинам переменного тока?",
            "options": [{"text": "Асинхронный двигатель", "isCorrect": True}, {"text": "Синхронный генератор", "isCorrect": True}, {"text": "Двигатель постоянного тока последовательного возбуждения", "isCorrect": False}, {"text": "Генератор постоянного тока", "isCorrect": False}, {"text": "Униполярная машина", "isCorrect": False}]}}, T)
    for i in range(10):
        call("POST", "/api/questions", {"subjectId": spec, "question": {"type": "situational", "language": "ru", "difficulty": "hard", "topic": "Эксплуатация",
            "context": f"Ситуация {i+1}. Асинхронный двигатель 5,5 кВт после пуска гудит, но не вращается. Напряжение сети в норме, механическая нагрузка отсутствует.",
            "text": "Какова наиболее вероятная причина?",
            "options": [{"text": "Обрыв одной из фаз питания", "isCorrect": True}, {"text": "Слишком низкая температура в цехе", "isCorrect": False}, {"text": "Неправильное направление вращения", "isCorrect": False}, {"text": "Повышенная частота сети", "isCorrect": False}]}}, T)
    # Два черновика (как будто от ИИ) — для проверки одобрения в интерфейсе
    call("POST", "/api/questions/import", {"subjectId": gen, "questions": [
        {"type": "single", "language": "ru", "difficulty": "easy", "topic": "Закон Ома", "text": "По закону Ома сила тока на участке цепи равна…", "options": [{"text": "I = U / R", "isCorrect": True}, {"text": "I = U · R", "isCorrect": False}, {"text": "I = R / U", "isCorrect": False}, {"text": "I = U + R", "isCorrect": False}]},
        {"type": "single", "language": "kz", "difficulty": "easy", "topic": "Ом заңы", "text": "Тізбек бөлігіндегі ток күші Ом заңы бойынша неге тең?", "options": [{"text": "I = U / R", "isCorrect": True}, {"text": "I = U · R", "isCorrect": False}, {"text": "I = R / U", "isCorrect": False}]}]}, T)

groups = {g["name"]: g for g in call("GET", "/api/groups", token=T)}
creds = []
if "ЭМ-22" not in groups:
    gid = call("POST", "/api/groups", {"name": "ЭМ-22"}, T)["id"]
    creds = call("POST", f"/api/groups/{gid}/students", {"fullNames": ["Айбек Сериков", "Дана Нурланова", "Ерлан Касымов"]}, T)
print(json.dumps({"teacher": [email, "Demo12345"], "students": [[c["login"], c["password"]] for c in creds]}, ensure_ascii=False))
print("questions:", call("GET", "/api/questions?PageSize=1", token=T)["total"])
