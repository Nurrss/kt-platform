"""Сквозная проверка API: учитель → вопросы → тест по шаблону ЕНТ → группа → экзамен →
студенты сдают → результаты → безопасность. Запуск: python3 scripts/e2e_api.py (API на :5231)."""
import json, os, random, ssl, subprocess, urllib.request, urllib.error
from datetime import datetime, timedelta, timezone

# По умолчанию — локальный API. Для проверки продакшен-сборки:
#   KT_URL=https://localhost:8443 KT_INSECURE=1 KT_DB_CONTAINER=ktprod-db-1 python3 scripts/e2e_api.py
U = os.environ.get("KT_URL", "http://localhost:5231")
DB_CONTAINER = os.environ.get("KT_DB_CONTAINER", "kt-postgres")
SSL = ssl._create_unverified_context() if os.environ.get("KT_INSECURE") else None
ok_count = 0

def call(method, path, body=None, token=None, headers=None):
    req = urllib.request.Request(U + path, method=method, data=json.dumps(body).encode() if body is not None else None)
    req.add_header("Content-Type", "application/json")
    if token: req.add_header("Authorization", "Bearer " + token)
    for k, v in (headers or {}).items(): req.add_header(k, v)
    try:
        with urllib.request.urlopen(req, context=SSL) as r:
            raw = r.read(); return r.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        raw = e.read(); return e.code, json.loads(raw) if raw else None

def check(cond, msg):
    global ok_count
    if not cond: raise SystemExit("FAIL: " + msg)
    ok_count += 1; print("  ok -", msg)

def must(status, body, expected=(200, 201)):
    if status not in (expected if isinstance(expected, tuple) else (expected,)):
        raise SystemExit(f"unexpected {status}: {body}")
    return body

sfx = random.randint(10000, 99999)
def teacher(name):
    return must(*call("POST", "/api/auth/register-teacher", {"fullName": name, "email": f"{name}{sfx}@t.kz", "password": "Teacher123", "organizationName": f"Колледж {name} {sfx}"}))["accessToken"]

print("1. Учитель, предметы, 60+ вопросов")
T = teacher("t1"); T2 = teacher("t2")
gen = must(*call("POST", "/api/subjects", {"name": "Электротехника (общепроф)"}, T))["id"]
spec = must(*call("POST", "/api/subjects", {"name": "Электрические машины (спец)"}, T))["id"]

def q(subject, qtype, i):
    opts = [{"text": f"верный {i}", "isCorrect": True}, {"text": f"неверный A{i}", "isCorrect": False},
            {"text": f"неверный B{i}", "isCorrect": False}, {"text": f"неверный C{i}", "isCorrect": False}]
    if qtype == "multiple": opts[1]["isCorrect"] = True; opts[1]["text"] = f"верный2 {i}"
    body = {"type": qtype, "language": "ru", "difficulty": "medium", "text": f"{qtype} вопрос {i}", "options": opts}
    if qtype == "situational": body["context"] = f"Кейс {i}: двигатель перегревается..."
    return must(*call("POST", "/api/questions", {"subjectId": subject, "question": body}, T))

bank = {}
for i in range(20): r = q(gen, "single", f"g{i}"); bank[r["id"]] = r
for i in range(20): r = q(spec, "single", f"s{i}"); bank[r["id"]] = r
for i in range(10): r = q(spec, "multiple", f"m{i}"); bank[r["id"]] = r
for i in range(10): r = q(spec, "situational", f"c{i}"); bank[r["id"]] = r
# Импорт учителя одобряется сразу (черновики — только у ИИ); вопрос на другом языке не попадёт в русский тест
imp = must(*call("POST", "/api/questions/import", {"subjectId": spec, "questions": [{"type": "single", "language": "en", "difficulty": "easy", "text": "ENGLISH", "options": [{"text": "a", "isCorrect": True}, {"text": "b", "isCorrect": False}]}]}, T))
check(must(*call("GET", f"/api/questions/{imp['ids'][0]}", token=T))["status"] == "approved", "импортированный вопрос сразу одобрен")
check(len(bank) == 60, "создано 60 вопросов на русском")

print("2. Тест по шаблону ЕНТ")
tpl = must(*call("GET", "/api/test-templates", token=T))
check(tpl[0]["key"] == "ent-shortened" and tpl[0]["maxScore"] == 70, "шаблон ent-shortened, 70 баллов")
st, err = call("POST", "/api/tests/from-template", {"templateKey": "ent-shortened", "title": "X", "language": "kz", "sections": [{"key": "general-professional", "subjectId": gen}, {"key": "special", "subjectId": spec}]}, T)
check(st == 400 and "special" in err["errors"], f"нет вопросов на казахском → 400 с описанием: {err['errors']['special'][0][:90]}...")
test = must(*call("POST", "/api/tests/from-template", {"templateKey": "ent-shortened", "title": "Пробное ЕНТ №1", "language": "ru", "sections": [{"key": "general-professional", "subjectId": gen}, {"key": "special", "subjectId": spec}]}, T))
items = [i for s in test["sections"] for i in s["items"]]
check(len(items) == 60 and test["maxScore"] == 70 and test["durationMinutes"] == 120, "тест: 60 вопросов, 70 баллов, 120 мин")
check(all(i["text"] != "ENGLISH" for i in items), "вопрос на другом языке не попал в тест")

print("3. Группа и студенты")
grp = must(*call("POST", "/api/groups", {"name": "ЭМ-22"}, T))["id"]
creds = must(*call("POST", f"/api/groups/{grp}/students", {"fullNames": ["Айбек Сериков", "Дана Нурланова", "Ерлан Касымов", "  "]}, T))
check(len(creds) == 3 and all(c["login"].startswith("st") and len(c["password"]) == 8 for c in creds), f"3 студента, логины {[c['login'] for c in creds]}")
groups = must(*call("GET", "/api/groups", token=T))
check(groups[0]["studentCount"] == 3, "в группе 3 студента")

print("4. Экзамен (снимок теста)")
now = datetime.now(timezone.utc)
exam = must(*call("POST", "/api/exams", {"testId": test["id"], "groupId": grp, "startsAt": (now - timedelta(minutes=1)).isoformat(), "endsAt": (now + timedelta(hours=3)).isoformat()}, T))
check(exam["state"] == "open" and exam["questionCount"] == 60, "экзамен открыт, 60 вопросов")
# Правим вопрос в банке ПОСЛЕ назначения — экзамен не должен измениться
edited_id = items[0]["questionId"]; orig = bank[edited_id]
must(*call("PUT", f"/api/questions/{edited_id}", {"subjectId": orig["subjectId"], "question": {**{k: orig[k] for k in ("type", "language", "difficulty", "options")}, "text": "ИЗМЕНЁН ПОСЛЕ НАЗНАЧЕНИЯ"}}, T))

print("5. Студент 1 сдаёт на максимум")
login = lambda c: must(*call("POST", "/api/auth/login", {"login": c["login"], "password": c["password"]}))["accessToken"]
S1, S2, S3 = (login(c) for c in creds)
my = must(*call("GET", "/api/my/exams", token=S1))
check(len(my) == 1 and my[0]["attemptId"] is None, "студент видит экзамен, ещё не начинал")
view = must(*call("POST", f"/api/my/exams/{exam['id']}/start", token=S1))
raw = json.dumps(view)
check("isCorrect" not in raw, "правильные ответы НЕ отправляются студенту")
qs = [qq for s in view["sections"] for qq in s["questions"]]
check(len(qs) == 60, "студент получил 60 вопросов")
order = {"single": 0, "multiple": 1, "situational": 2}
spec_types = [order[x["type"]] for x in view["sections"][1]["questions"]]
check(spec_types == sorted(spec_types), "вопросы идут блоками как в ЕНТ: один ответ → несколько → ситуационные")
check(next(x for x in qs if x["id"] == edited_id)["text"] != "ИЗМЕНЁН ПОСЛЕ НАЗНАЧЕНИЯ", "правка банка не изменила экзамен (снимок)")
view2 = must(*call("POST", f"/api/my/exams/{exam['id']}/start", token=S1))
check(view2["id"] == view["id"] and [x["id"] for s in view2["sections"] for x in s["questions"]] == [x["id"] for x in qs], "повторный старт = та же попытка и тот же порядок")

single = next(x for x in qs if x["type"] == "single")
st, _ = call("PUT", f"/api/my/attempts/{view['id']}/answers", {"questionId": single["id"], "optionIds": [o["id"] for o in single["options"][:2]]}, S1)
check(st == 400, "два варианта в single → 400")
st, _ = call("PUT", f"/api/my/attempts/{view['id']}/answers", {"questionId": "00000000-0000-0000-0000-000000000001", "optionIds": []}, S1)
check(st == 400, "чужой вопрос → 400")

def answer(token, attempt, question, correct=True):
    ids = [o["id"] for o in question["options"] if o["text"].startswith("верный") == correct]
    if question["type"] != "multiple": ids = ids[:1]
    return must(*call("PUT", f"/api/my/attempts/{attempt}/answers", {"questionId": question["id"], "optionIds": ids}, token))

for x in qs: last = answer(S1, view["id"], x)
check(last["answeredCount"] == 60, "сохранено 60 ответов")
res = must(*call("POST", f"/api/my/attempts/{view['id']}/finish", token=S1))
check(res["score"] == 70 and res["passed"] and [s["score"] for s in res["sections"]] == [20, 50], f"результат 70/70, сдал, разделы {[s['score'] for s in res['sections']]}")
st, _ = call("PUT", f"/api/my/attempts/{view['id']}/answers", {"questionId": qs[0]["id"], "optionIds": []}, S1)
check(st == 400, "ответ после завершения → 400")

print("6. Студент 2: много баллов в спец, мало в общепроф")
v = must(*call("POST", f"/api/my/exams/{exam['id']}/start", token=S2))
gen_qs, spec_qs = v["sections"][0]["questions"], v["sections"][1]["questions"]
for x in gen_qs[:3]: answer(S2, v["id"], x)              # 3 балла < минимум 5
for x in spec_qs: answer(S2, v["id"], x)                 # 50 баллов
m = next(x for x in spec_qs if x["type"] == "multiple")  # одна ошибка в multiple: только один верный
must(*call("PUT", f"/api/my/attempts/{v['id']}/answers", {"questionId": m["id"], "optionIds": [o["id"] for o in m["options"] if o["text"].startswith("верный ")]}, S2))
res2 = must(*call("POST", f"/api/my/attempts/{v['id']}/finish", token=S2))
check(res2["score"] == 52 and not res2["passed"], f"52 балла (≥25), но не сдал: общепроф {res2['sections'][0]['score']} < 5")

print("7. Студент 3: начал и пропал → время вышло")
v3 = must(*call("POST", f"/api/my/exams/{exam['id']}/start", token=S3))
answer(S3, v3["id"], v3["sections"][1]["questions"][0])
subprocess.run(["docker", "exec", DB_CONTAINER, "psql", "-U", "kt", "-d", "kt_platform", "-qc",
    f"update attempts set deadline = now() - interval '1 hour' where id = '{v3['id']}'"], check=True)
st, e = call("PUT", f"/api/my/attempts/{v3['id']}/answers", {"questionId": v3["sections"][1]["questions"][1]["id"], "optionIds": []}, S3)
check(st == 400 and "Время вышло" in e["title"], "ответ после дедлайна → 400 «Время вышло», попытка закрыта")
v3b = must(*call("GET", f"/api/my/attempts/{v3['id']}", token=S3))
check(v3b["status"] == "finished" and v3b["result"]["score"] in (1, 2), f"автозавершение, засчитан сохранённый ответ: {v3b['result']['score']} балл")

print("8. Результаты для учителя")
r = must(*call("GET", f"/api/exams/{exam['id']}/results", token=T))
check(r["summary"] == {"students": 3, "started": 3, "finished": 3, "passed": 1, "averageScore": r["summary"]["averageScore"]}, f"сводка: {r['summary']}")
check({row["fullName"]: row["score"] for row in r["rows"]}["Айбек Сериков"] == 70, "в таблице Айбек — 70")

print("9. Безопасность и защита данных")
check(call("GET", f"/api/exams/{exam['id']}/results", token=T2)[0] == 404, "учитель другого колледжа не видит результаты")
check(call("GET", "/api/questions", token=S1)[0] == 403, "студент не может открыть банк вопросов")
check(call("GET", f"/api/my/attempts/{v['id']}", token=S1)[0] == 404, "студент не видит чужую попытку")
check(call("GET", "/api/my/exams", token=T)[0] == 403, "учитель не может зайти в кабинет студента")
check(call("DELETE", f"/api/tests/{test['id']}", token=T)[0] == 409, "нельзя удалить тест с экзаменом")
check(call("DELETE", f"/api/groups/{grp}", token=T)[0] == 409, "нельзя удалить группу со студентами")
check(call("DELETE", f"/api/exams/{exam['id']}", token=T)[0] == 409, "нельзя удалить экзамен с попытками")

print("10. Сброс пароля")
new = must(*call("POST", f"/api/groups/{grp}/students/{creds[0]['id']}/reset-password", token=T))
check(call("POST", "/api/auth/login", {"login": creds[0]["login"], "password": creds[0]["password"]})[0] == 401, "старый пароль не работает")
check(call("POST", "/api/auth/login", {"login": new["login"], "password": new["password"]})[0] == 200, "новый пароль работает")
me = must(*call("GET", "/api/auth/me", token=login(new)))
check(me["roles"] == ["Student"] and me["groupId"] == grp, "/me студента: роль Student, группа ЭМ-22")

print("11. Админ платформы")
admin_login = os.environ.get("KT_ADMIN_LOGIN", "admin@kt.local")
admin_password = os.environ.get("KT_ADMIN_PASSWORD", "Admin12345")
st, admin = call("POST", "/api/auth/login", {"login": admin_login, "password": admin_password})
if st != 200:
    print("  (пропущено: нет админа; задайте KT_ADMIN_LOGIN / KT_ADMIN_PASSWORD)")
else:
    A = admin["accessToken"]
    stats = must(*call("GET", "/api/admin/stats", token=A))
    check(stats["organizations"] >= 2 and stats["students"] >= 3, f"сводка платформы: {stats['organizations']} колледжей, {stats['students']} студентов")
    check(call("GET", "/api/admin/stats", token=T)[0] == 403, "учитель не видит админку")
    sid = creds[1]["id"]
    S2b = login(creds[1])
    must(*call("POST", f"/api/admin/users/{sid}/block", token=A))
    check(call("GET", "/api/my/exams", token=S2b)[0] == 401, "заблокированный студент выкинут сразу (старый токен не работает)")
    check(call("POST", "/api/auth/login", {"login": creds[1]["login"], "password": creds[1]["password"]})[0] == 403, "заблокированный не может войти")
    must(*call("POST", f"/api/admin/users/{sid}/unblock", token=A))
    check(call("POST", "/api/auth/login", {"login": creds[1]["login"], "password": creds[1]["password"]})[0] == 200, "после разблокировки вход работает")

print("12. Мастер экзамена, разбор, статистика вопросов")
lib = must(*call("GET", "/api/exams/library", token=T))
now = datetime.now(timezone.utc)
quick = must(*call("POST", "/api/exams/quick", {"title": "Мастер", "packKey": lib[0]["key"], "newGroupName": "Мастер-группа",
    "newStudentNames": ["Ученик Один", "Ученик Два"], "startsAt": (now - timedelta(minutes=1)).isoformat(),
    "endsAt": (now + timedelta(hours=2)).isoformat()}, T))
check(quick["exam"]["maxScore"] == 70 and len(quick["newStudents"]) == 2, "мастер: экзамен из банка ЕНТ + новая группа из 2 студентов")
Q = login(quick["newStudents"][0])
qv = must(*call("POST", f"/api/my/exams/{quick['exam']['id']}/start", token=Q))
first = qv["sections"][0]["questions"][0]
must(*call("PUT", f"/api/my/attempts/{qv['id']}/answers", {"questionId": first["id"], "optionIds": [first["options"][0]["id"]]}, Q))
must(*call("POST", f"/api/my/attempts/{qv['id']}/finish", token=Q))
rv = must(*call("GET", f"/api/my/attempts/{qv['id']}", token=Q))
check(len(rv["review"]["questions"]) == 60 and rv["review"]["topics"], "разбор: 60 вопросов и темы")
check(all(q["correctOptionIds"] is None for q in rv["review"]["questions"]), "ключи не видны, пока экзамен идёт")
stats = must(*call("GET", f"/api/exams/{quick['exam']['id']}/questions", token=T))
check(stats["attempts"] == 1 and len(stats["questions"]) == 60, "статистика вопросов по завершённым попыткам")
check(call("GET", f"/api/exams/{quick['exam']['id']}/questions", token=T2)[0] == 404, "чужой колледж не видит статистику")

print("13. Ограничение частоты входа")
ip = {"X-Forwarded-For": f"203.0.113.{random.randint(1, 254)}"}
codes = [call("POST", "/api/auth/login", {"login": "nobody", "password": "x"}, headers=ip)[0] for _ in range(101)]
check(codes[0] == 401 and codes[-1] == 429, "после 100 попыток входа с одного IP за минуту — 429")

print("14. Колледж: владелец приглашает коллегу")
org = must(*call("GET", "/api/organization", token=T))
check(org["isOwner"] and len(org["teachers"]) == 1, "зарегистрировавшийся учитель — владелец своего колледжа")
invite = must(*call("POST", "/api/organization/invite", token=T))
check(must(*call("GET", f"/api/auth/invites/{invite['token']}"))["organizationName"] == org["name"], "по ссылке видно, в какой колледж приглашают")
check(call("GET", "/api/auth/invites/wrong-token")[0] == 404, "неверная ссылка → 404")
C = must(*call("POST", "/api/auth/register-teacher", {"fullName": "Коллега", "email": f"colleague{sfx}@t.kz", "password": "Teacher123", "inviteToken": invite["token"]}))["accessToken"]
check({g["id"] for g in must(*call("GET", "/api/groups", token=C))} == {g["id"] for g in must(*call("GET", "/api/groups", token=T))}, "коллега видит те же группы")
corg = must(*call("GET", "/api/organization", token=C))
check(not corg["isOwner"] and corg["inviteExpiresAt"] is None, "коллега — не владелец и не видит ссылку")
check(call("POST", "/api/organization/invite", token=C)[0] == 403, "коллега не может приглашать")
colleague_id = next(m["id"] for m in corg["teachers"] if m["isMe"])
must(*call("POST", f"/api/organization/teachers/{colleague_id}/disable", token=T))
check(call("GET", "/api/groups", token=C)[0] == 401, "отключённый коллега выкинут сразу")
check(call("POST", "/api/auth/login", {"login": f"colleague{sfx}@t.kz", "password": "Teacher123"})[0] == 403, "отключённый не может войти")
must(*call("POST", f"/api/organization/teachers/{colleague_id}/enable", token=T))
must(*call("DELETE", "/api/organization/invite", token=T), expected=204)
st, e = call("POST", "/api/auth/register-teacher", {"fullName": "Поздно", "email": f"late{sfx}@t.kz", "password": "Teacher123", "inviteToken": invite["token"]})
check(st == 400, "после отзыва ссылка не работает")

print("15. Журнал действий")
log = must(*call("GET", "/api/organization/audit?pageSize=100", token=T))
actions = [e["action"] for e in log["items"]]
for a in ["question.created", "test.created", "group.created", "students.added", "exam.created", "invite.created", "teacher.joined", "teacher.disabled", "invite.revoked"]:
    check(a in actions, f"в журнале есть {a}")
check(log["items"][0]["createdAt"] >= log["items"][-1]["createdAt"], "свежие записи сверху")
check(call("GET", "/api/organization/audit", token=C)[0] == 403, "журнал видит только владелец")
check(must(*call("GET", "/api/organization/audit", token=T2))["total"] < log["total"], "у другого колледжа свой журнал")

print("16. Выход со страницы экзамена: учитель решает")
now = datetime.now(timezone.utc)
px = must(*call("POST", "/api/exams/quick", {"title": "Контроль", "packKey": lib[0]["key"], "newGroupName": "Контроль",
    "newStudentNames": ["Первый", "Второй"], "startsAt": (now - timedelta(minutes=1)).isoformat(),
    "endsAt": (now + timedelta(hours=2)).isoformat(), "lockOnLeave": True, "allowCalculator": True}, T))
P1, P2 = login(px["newStudents"][0]), login(px["newStudents"][1])
pv = must(*call("POST", f"/api/my/exams/{px['exam']['id']}/start", token=P1))
check(pv["allowCalculator"] and pv["lockOnLeave"] and not pv["isLocked"], "экзамен с калькулятором и контролем выхода")
pq = pv["sections"][0]["questions"][0]
lv = must(*call("POST", f"/api/my/attempts/{pv['id']}/leave", {"how": "tab"}, P1))
check(lv["isLocked"], "ушёл со страницы → экзамен приостановлен")
check(call("PUT", f"/api/my/attempts/{pv['id']}/answers", {"questionId": pq["id"], "optionIds": [pq["options"][0]["id"]]}, P1)[0] == 400, "пока ждёт решения — отвечать нельзя")
check(call("POST", f"/api/my/attempts/{pv['id']}/finish", token=P1)[0] == 400, "и завершить самому нельзя")
must(*call("POST", f"/api/my/attempts/{pv['id']}/explain", {"note": "Позвонила мама"}, P1))
check(next(e for e in must(*call("GET", "/api/exams", token=T)) if e["id"] == px["exam"]["id"])["waitingCount"] == 1, "в списке экзаменов видно: 1 ждёт решения")
row = next(r for r in must(*call("GET", f"/api/exams/{px['exam']['id']}/results", token=T))["rows"] if r["attemptId"] == pv["id"])
check(row["isLocked"] and row["studentNote"] == "Позвонила мама" and row["leaveCount"] == 1, "учитель видит объяснение ученика")
must(*call("POST", f"/api/exams/{px['exam']['id']}/attempts/{pv['id']}/allow", token=T), expected=204)
must(*call("PUT", f"/api/my/attempts/{pv['id']}/answers", {"questionId": pq["id"], "optionIds": [pq["options"][0]["id"]]}, P1))
check(True, "после разрешения ученик продолжает отвечать")
pv2 = must(*call("POST", f"/api/my/exams/{px['exam']['id']}/start", token=P2))
must(*call("POST", f"/api/my/attempts/{pv2['id']}/leave", {"how": "window"}, P2))
must(*call("POST", f"/api/exams/{px['exam']['id']}/attempts/{pv2['id']}/expel", token=T), expected=204)
ex = must(*call("GET", f"/api/my/attempts/{pv2['id']}", token=P2))
check(ex["status"] == "finished" and ex["expelled"], "удалённый с экзамена: попытка завершена с пометкой")
check(call("GET", f"/api/exams/{px['exam']['id']}/results", token=T2)[0] == 404, "чужой учитель не видит попытки")
check(call("POST", f"/api/exams/{px['exam']['id']}/attempts/{pv['id']}/expel", token=T2)[0] == 404, "и не может удалить чужого ученика")
noLock = must(*call("POST", "/api/exams/quick", {"title": "Без контроля", "packKey": lib[0]["key"], "newGroupName": "Без контроля",
    "newStudentNames": ["Третий"], "startsAt": (now - timedelta(minutes=1)).isoformat(), "endsAt": (now + timedelta(hours=2)).isoformat(),
    "lockOnLeave": False}, T))
P3 = login(noLock["newStudents"][0])
nv = must(*call("POST", f"/api/my/exams/{noLock['exam']['id']}/start", token=P3))
check(not must(*call("POST", f"/api/my/attempts/{nv['id']}/leave", {"how": "tab"}, P3))["isLocked"], "без контроля выхода уход не блокирует")

print(f"\nВСЕ ПРОВЕРКИ ПРОШЛИ: {ok_count}")
