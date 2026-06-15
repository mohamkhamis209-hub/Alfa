# أكاديمية المهندس محمد API

واجهة خلفية جاهزة للتطوير باستخدام FastAPI وSQLite، وتحتوي على إدارة الطلاب، الأجهزة، الملفات، الاختبارات، الإشعارات، وتشغيل Python لمحرر Monaco.

## التشغيل

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

## Telegram

أضف المتغيرات التالية قبل التشغيل لربط الإشعارات بقناة أو بوت Telegram:

```bash
export TELEGRAM_BOT_TOKEN="123:ABC"
export TELEGRAM_CHANNEL_ID="@channel_username"
```

الملفات تخزن محليا داخل `backend/data/uploads` حاليا، ويمكن استبدال طبقة التخزين بإرسال الملفات إلى قناة Telegram وحفظ `telegram_file_id` في قاعدة البيانات.