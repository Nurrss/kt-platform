"""Нагрузочный тест: N студентов одновременно входят, начинают экзамен, отвечают на все вопросы, завершают.
Худший случай — вся группа стартует в одну минуту (так и бывает в 9:00).

    KT_URL=http://localhost:5231 python3 scripts/load_test.py 50

Создаёт отдельного учителя load-<время>@kt.test с группой и экзаменом из банка ЕНТ (данные остаются в базе).
Печатает время ответа (p50/p95/max) по типам запросов и число ошибок."""
import json, os, random, ssl, sys, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

U = os.environ.get("KT_URL", "http://localhost:5231").rstrip("/")
N = int(sys.argv[1]) if len(sys.argv) > 1 else 30
SSL = ssl.create_default_context(cafile=os.environ.get("SSL_CERT_FILE")) if U.startswith("https") else None
timings: dict[str, list[float]] = {}
errors: list[str] = []


def call(method, path, body=None, token=None, kind=None):
    req = urllib.request.Request(U + path, method=method, data=json.dumps(body).encode() if body is not None else None)
    req.add_header("Content-Type", "application/json")
    if token: req.add_header("Authorization", "Bearer " + token)
    started = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=120, context=SSL) as r:
            raw = r.read(); result = json.loads(raw) if raw else None
    except Exception as e:  # noqa: BLE001 — считаем любую ошибку
        errors.append(f"{kind or path}: {getattr(e, 'code', e)}"); result = None
    if kind: timings.setdefault(kind, []).append(time.perf_counter() - started)
    return result


def student(cred):
    token = (call("POST", "/api/auth/login", {"login": cred["login"], "password": cred["password"]}, kind="login") or {}).get("accessToken")
    if not token: return
    exam = (call("GET", "/api/my/exams", token=token, kind="my exams") or [{}])[0]
    view = call("POST", f"/api/my/exams/{exam.get('id')}/start", token=token, kind="start")
    if not view: return
    for q in [q for s in view["sections"] for q in s["questions"]]:
        time.sleep(random.uniform(0.1, 0.6))  # «думает» над вопросом
        k = 2 if q["type"] == "multiple" else 1
        call("PUT", f"/api/my/attempts/{view['id']}/answers",
             {"questionId": q["id"], "optionIds": [o["id"] for o in random.sample(q["options"], k)]}, token, kind="answer")
    call("POST", f"/api/my/attempts/{view['id']}/finish", token=token, kind="finish")


sfx = int(time.time())
teacher = call("POST", "/api/auth/register-teacher", {"fullName": "Нагрузочный тест", "email": f"load-{sfx}@kt.test", "password": f"Load{sfx}x"})
if not teacher: raise SystemExit(f"Не удалось зарегистрировать учителя: {errors}")
T = teacher["accessToken"]
pack = call("GET", "/api/exams/library", token=T)[0]["key"]
now = datetime.now(timezone.utc)
quick = call("POST", "/api/exams/quick", {"title": f"Нагрузка {N}", "packKey": pack, "newGroupName": f"LOAD-{sfx}",
                                         "newStudentNames": [f"Студент {i + 1}" for i in range(N)],
                                         "startsAt": (now - timedelta(minutes=1)).isoformat(),
                                         "endsAt": (now + timedelta(hours=3)).isoformat()}, T)
print(f"{U}: {N} студентов, экзамен {quick['exam']['questionCount']} вопросов")
print(f"Учитель для просмотра результатов: load-{sfx}@kt.test / Load{sfx}x")

started = time.perf_counter()
with ThreadPoolExecutor(max_workers=N) as pool:
    list(pool.map(student, quick["newStudents"]))
total = time.perf_counter() - started

results = call("GET", f"/api/exams/{quick['exam']['id']}/results", token=T, kind="teacher results")
print(f"\nГотово за {total:.0f} с; завершили {results['summary']['finished']} из {N}; ошибок: {len(errors)}")
print(f"{'запрос':<16}{'кол-во':>8}{'p50, мс':>10}{'p95, мс':>10}{'max, мс':>10}")
for kind, values in timings.items():
    v = sorted(values)
    pick = lambda p: v[min(len(v) - 1, int(len(v) * p))] * 1000
    print(f"{kind:<16}{len(v):>8}{pick(0.5):>10.0f}{pick(0.95):>10.0f}{v[-1] * 1000:>10.0f}")
for e in errors[:10]: print("  !", e)
