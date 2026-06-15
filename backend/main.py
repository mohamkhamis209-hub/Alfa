from __future__ import annotations

import json
import os
import secrets
import subprocess
import tempfile
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from supabase import create_client, Client

# ---------- البيئة والمسارات ----------
BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
UPLOAD_DIR = DATA_DIR / "uploads"
DATA_DIR.mkdir(exist_ok=True)
UPLOAD_DIR.mkdir(exist_ok=True)

# ---------- Supabase ----------
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")
if not SUPABASE_URL or not SUPABASE_KEY:
    raise RuntimeError("❌ SUPABASE_URL و SUPABASE_KEY يجب أن تكون موجودة في .env")

supabase_client: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

# ---------- FastAPI ----------
app = FastAPI(title="أكاديمية المهندس محمد API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------- دوال مساعدة للتعامل مع Supabase ----------
def supabase_rows(table: str, filters: list[tuple] = None, order_by: str = None, desc: bool = True) -> list[dict]:
    """
    تنفيذ استعلام select مع مرشحات وترتيب.
    filters: list of (column, operator, value)  # operator مثل 'eq', 'neq', 'gt', إلخ.
    """
    query = supabase_client.table(table).select("*")
    if filters:
        for col, op, val in filters:
            query = query.filter(col, op, val)
    if order_by:
        query = query.order(order_by, desc=desc)
    res = query.execute()
    if res.error:
        raise HTTPException(500, f"Supabase error: {res.error.message}")
    return res.data

def supabase_row(table: str, filters: list[tuple]) -> dict | None:
    """إرجاع أول سطر مطابق أو None"""
    rows = supabase_rows(table, filters, order_by=None)
    return rows[0] if rows else None

# ---------- نماذج Pydantic (نفس الأصل) ----------
class StudentIn(BaseModel):
    name: str
    grade: str = ""
    phone: str = ""
    status: Literal["active", "blocked"] = "active"
    blocked_message: str = ""

class LoginIn(BaseModel):
    code: str
    fingerprint: str

class DeviceDecision(BaseModel):
    status: Literal["approved", "rejected"]

class Question(BaseModel):
    text: str
    answer: str
    media_url: str | None = None
    media_type: Literal["image", "video"] | None = None

class ExamIn(BaseModel):
    title: str
    description: str = ""
    questions: list[Question]

class NotificationIn(BaseModel):
    title: str
    body: str = ""

class RunCodeIn(BaseModel):
    language: Literal["python"] = "python"
    code: str

# ---------- Telegram (بدون تغيير) ----------
def send_telegram_message(text: str) -> dict:
    token = os.getenv("TELEGRAM_BOT_TOKEN")
    channel_id = os.getenv("TELEGRAM_CHANNEL_ID")
    if not token or not channel_id:
        return {"enabled": False, "message": "Telegram env vars are not configured"}
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    payload = urllib.parse.urlencode({"chat_id": channel_id, "text": text}).encode()
    with urllib.request.urlopen(url, data=payload, timeout=10) as response:
        return json.loads(response.read().decode())

# ---------- نقاط النهاية (Endpoints) ----------
@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "platform": "أكاديمية المهندس محمد"}

@app.get("/api/students")
def list_students() -> list[dict]:
    # استخدم id كترتيب افتراضي (أضف created_at لترتيب زمني حقيقي)
    return supabase_rows("students", order_by="id", desc=True)

@app.post("/api/students")
def create_student(payload: StudentIn) -> dict:
    student_id = secrets.token_hex(8)
    code = f"ENG-{secrets.token_hex(2).upper()}-{secrets.randbelow(9000) + 1000}"
    new_student = {
        "id": student_id,
        "name": payload.name,
        "grade": payload.grade,
        "phone": payload.phone,
        "code": code,
        "device_fingerprint": None,
        "status": payload.status,
        "blocked_message": payload.blocked_message,
    }
    res = supabase_client.table("students").insert(new_student).execute()
    if res.error:
        raise HTTPException(500, f"فشل إنشاء الطالب: {res.error.message}")
    return supabase_row("students", [("id", "eq", student_id)])

@app.put("/api/students/{student_id}")
def update_student(student_id: str, payload: StudentIn) -> dict:
    updates = {
        "name": payload.name,
        "grade": payload.grade,
        "phone": payload.phone,
        "status": payload.status,
        "blocked_message": payload.blocked_message,
    }
    res = supabase_client.table("students").update(updates).eq("id", student_id).execute()
    if res.error:
        raise HTTPException(500, f"فشل تحديث الطالب: {res.error.message}")
    updated = supabase_row("students", [("id", "eq", student_id)])
    if not updated:
        raise HTTPException(404, "Student not found")
    return updated

@app.delete("/api/students/{student_id}")
def delete_student(student_id: str) -> dict:
    res = supabase_client.table("students").delete().eq("id", student_id).execute()
    if res.error:
        raise HTTPException(500, f"فشل حذف الطالب: {res.error.message}")
    return {"deleted": True}

@app.post("/api/auth/student")
def student_login(payload: LoginIn) -> dict:
    student = supabase_row("students", [("code", "eq", payload.code)])
    if not student:
        raise HTTPException(401, "Invalid code")
    if student["status"] == "blocked":
        return {"status": "blocked", "message": student["blocked_message"] or "تم إيقاف حسابك من المشرف"}
    if not student["device_fingerprint"]:
        # ربط البصمة لأول مرة
        supabase_client.table("students").update({"device_fingerprint": payload.fingerprint}).eq("id", student["id"]).execute()
        student["device_fingerprint"] = payload.fingerprint
        return {"status": "allowed", "student": student}
    if student["device_fingerprint"] == payload.fingerprint:
        return {"status": "allowed", "student": student}
    # طلب جهاز جديد
    request_id = secrets.token_hex(8)
    new_request = {
        "id": request_id,
        "student_id": student["id"],
        "student_name": student["name"],
        "new_fingerprint": payload.fingerprint,
        "status": "pending",
    }
    supabase_client.table("device_requests").insert(new_request).execute()
    send_telegram_message(f"طلب جهاز جديد للطالب: {student['name']}")
    return {"status": "approval_required", "request_id": request_id}

@app.get("/api/devices/requests")
def list_device_requests() -> list[dict]:
    return supabase_rows("device_requests", order_by="created_at", desc=True)

@app.post("/api/devices/requests/{request_id}")
def decide_device_request(request_id: str, payload: DeviceDecision) -> dict:
    req = supabase_row("device_requests", [("id", "eq", request_id)])
    if not req:
        raise HTTPException(404, "Request not found")
    # تحديث حالة الطلب
    supabase_client.table("device_requests").update({"status": payload.status}).eq("id", request_id).execute()
    if payload.status == "approved":
        # تحديث بصمة الطالب
        supabase_client.table("students").update({"device_fingerprint": req["new_fingerprint"]}).eq("id", req["student_id"]).execute()
    return {"status": payload.status}

@app.post("/api/files")
async def upload_file(
    title: str = Form(...),
    description: str = Form(""),
    type: str = Form(...),
    assigned_student_id: str = Form(""),
    hidden_student_id: str = Form(""),
    file: UploadFile = File(...)
) -> dict:
    file_id = secrets.token_hex(8)
    safe_name = f"{file_id}_{Path(file.filename or 'file').name}"
    target = UPLOAD_DIR / safe_name
    target.write_bytes(await file.read())
    new_file = {
        "id": file_id,
        "title": title,
        "description": description,
        "type": type,
        "local_path": str(target),
        "assigned_student_id": assigned_student_id or None,
        "hidden_student_ids_json": json.dumps([hidden_student_id] if hidden_student_id else []),
        "telegram_file_id": None,
    }
    supabase_client.table("files").insert(new_file).execute()
    return supabase_row("files", [("id", "eq", file_id)])

@app.get("/api/files")
def list_files() -> list[dict]:
    return supabase_rows(
        "files",
        order_by="created_at", desc=True,
        # يمكنك اختيار الأعمدة التي تريدها، هنا نأخذ الكل
    )

@app.post("/api/exams")
def create_exam(payload: ExamIn) -> dict:
    exam_id = secrets.token_hex(8)
    new_exam = {
        "id": exam_id,
        "title": payload.title,
        "description": payload.description,
        "questions_json": json.dumps([q.model_dump() for q in payload.questions], ensure_ascii=False),
    }
    supabase_client.table("exams").insert(new_exam).execute()
    return {"id": exam_id, **payload.model_dump()}

@app.get("/api/exams")
def list_exams() -> list[dict]:
    exams = supabase_rows("exams", order_by="created_at", desc=True)
    for exam in exams:
        exam["questions"] = json.loads(exam.pop("questions_json"))
    return exams

@app.post("/api/notifications")
def create_notification(payload: NotificationIn) -> dict:
    notification_id = secrets.token_hex(8)
    new_notif = {
        "id": notification_id,
        "title": payload.title,
        "body": payload.body,
    }
    supabase_client.table("notifications").insert(new_notif).execute()
    send_telegram_message(f"{payload.title}\n{payload.body}")
    return supabase_row("notifications", [("id", "eq", notification_id)])

@app.get("/api/notifications")
def list_notifications() -> list[dict]:
    return supabase_rows("notifications", order_by="created_at", desc=True)

@app.post("/api/code/run")
def run_code(payload: RunCodeIn) -> dict:
    with tempfile.NamedTemporaryFile("w", suffix=".py", delete=False, encoding="utf-8") as temp:
        temp.write(payload.code)
        temp_path = temp.name
    try:
        completed = subprocess.run(["python", temp_path], capture_output=True, text=True, timeout=4, check=False)
        return {"output": completed.stdout, "error": completed.stderr, "returncode": completed.returncode}
    except subprocess.TimeoutExpired:
        return {"output": "", "error": "انتهت مهلة تشغيل الكود", "returncode": 124}
    finally:
        Path(temp_path).unlink(missing_ok=True)