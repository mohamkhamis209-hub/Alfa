import Editor from "@monaco-editor/react";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";

type Role = "admin" | "student";
type View = "home" | "videos" | "books" | "exams" | "notifications" | "code" | "profile" | "students" | "devices" | "uploads" | "broadcasts";
type ContentType = "video" | "book" | "image" | "word" | "file";

type Student = {
  id: string;
  name: string;
  grade: string;
  phone: string;
  code: string;
  deviceFingerprint?: string;
  status: "active" | "blocked";
  blockedMessage?: string;
};

type LearningFile = {
  id: string;
  title: string;
  description: string;
  type: ContentType;
  url: string;
  fileName: string;
  createdAt: string;
  assignedStudentId?: string;
  hiddenStudentIds?: string[];
};

type ExamQuestion = {
  id: string;
  text: string;
  answer: string;
  mediaUrl?: string;
  mediaType?: "image" | "video";
};

type Exam = {
  id: string;
  title: string;
  description: string;
  questions: ExamQuestion[];
};

type Notice = {
  id: string;
  title: string;
  body: string;
  mediaUrl?: string;
  mediaType?: "image" | "video";
  createdAt: string;
};

type DeviceRequest = {
  id: string;
  studentId: string;
  studentName: string;
  newFingerprint: string;
  createdAt: string;
  status: "pending" | "approved" | "rejected";
};

type Session = {
  role: Role;
  studentId?: string;
};

const platformName = "أكاديمية المهندس محمد";
const adminUser = "Mohamed";
const adminCode = "25112009";

const nowArabic = () => new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" }).format(new Date());
const makeId = () => Math.random().toString(36).slice(2, 10);
const makeCode = () => `ENG-${Math.random().toString(36).slice(2, 5).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

const storage = {
  get<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  },
  set<T>(key: string, value: T) {
    localStorage.setItem(key, JSON.stringify(value));
  },
};

const fingerprintDevice = async () => {
  const base = [navigator.userAgent, navigator.language, screen.width, screen.height, Intl.DateTimeFormat().resolvedOptions().timeZone].join("|");
  if (crypto.subtle) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(base));
    return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("").slice(0, 22);
  }
  return btoa(base).slice(0, 22);
};

const starterStudents: Student[] = [
  { id: "s-1", name: "أحمد خالد", grade: "الصف الثالث الثانوي", phone: "01000000000", code: "ENG-DEMO-2026", status: "active" },
];

const starterFiles: LearningFile[] = [
  {
    id: "f-1",
    title: "محاضرة تمهيدية في البرمجة",
    description: "فيديو تعريفي بطريقة الدراسة داخل المنصة ومسارات التدريب العملي.",
    type: "video",
    url: "",
    fileName: "intro.mp4",
    createdAt: nowArabic(),
  },
  {
    id: "f-2",
    title: "ملخص أساسيات Python",
    description: "كتاب سريع للمراجعة قبل حل الاختبارات.",
    type: "book",
    url: "",
    fileName: "python-basics.pdf",
    createdAt: nowArabic(),
  },
];

const starterExams: Exam[] = [
  {
    id: "e-1",
    title: "اختبار سريع: المتغيرات",
    description: "خمسة دقائق لقياس فهم أساسيات Python.",
    questions: [
      { id: "q-1", text: "ما ناتج print(2 + 3)؟", answer: "5" },
      { id: "q-2", text: "اكتب اسم الدالة المستخدمة للطباعة في Python.", answer: "print" },
    ],
  },
];

const starterNotices: Notice[] = [
  { id: "n-1", title: "بداية قوية", body: "تم فتح المنصة التجريبية. تابع الفيديوهات ثم حل الاختبار الأول.", createdAt: nowArabic() },
];

const navStudent: { id: View; label: string; icon: string }[] = [
  { id: "home", label: "الرئيسية", icon: "⌂" },
  { id: "videos", label: "الفيديوهات", icon: "▶" },
  { id: "books", label: "الكتب", icon: "▣" },
  { id: "exams", label: "الاختبارات", icon: "✓" },
  { id: "notifications", label: "الإشعارات", icon: "•" },
  { id: "code", label: "محرر الأكواد", icon: "{}" },
  { id: "profile", label: "الملف الشخصي", icon: "ش" },
];

const navAdmin: { id: View; label: string; icon: string }[] = [
  { id: "home", label: "لوحة القيادة", icon: "⌂" },
  { id: "students", label: "الطلاب", icon: "ط" },
  { id: "uploads", label: "المحتوى", icon: "↑" },
  { id: "exams", label: "الاختبارات", icon: "✓" },
  { id: "broadcasts", label: "الإشعارات", icon: "•" },
  { id: "devices", label: "طلبات الأجهزة", icon: "ق" },
];

export default function App() {
  const [students, setStudents] = useState<Student[]>(() => storage.get("academy.students", starterStudents));
  const [files, setFiles] = useState<LearningFile[]>(() => storage.get("academy.files", starterFiles));
  const [exams, setExams] = useState<Exam[]>(() => storage.get("academy.exams", starterExams));
  const [notices, setNotices] = useState<Notice[]>(() => storage.get("academy.notices", starterNotices));
  const [deviceRequests, setDeviceRequests] = useState<DeviceRequest[]>(() => storage.get("academy.devices", []));
  const [session, setSession] = useState<Session | null>(() => storage.get("academy.session", null));
  const [view, setView] = useState<View>("home");
  const [dark, setDark] = useState(() => storage.get("academy.dark", true));
  const [loginMessage, setLoginMessage] = useState("");

  useEffect(() => storage.set("academy.students", students), [students]);
  useEffect(() => storage.set("academy.files", files), [files]);
  useEffect(() => storage.set("academy.exams", exams), [exams]);
  useEffect(() => storage.set("academy.notices", notices), [notices]);
  useEffect(() => storage.set("academy.devices", deviceRequests), [deviceRequests]);
  useEffect(() => storage.set("academy.session", session), [session]);
  useEffect(() => storage.set("academy.dark", dark), [dark]);

  const currentStudent = students.find((student) => student.id === session?.studentId);
  const nav = session?.role === "admin" ? navAdmin : navStudent;

  const handleAdminLogin = (username: string, code: string) => {
    if (username.trim() === adminUser && code.trim() === adminCode) {
      setSession({ role: "admin" });
      setView("home");
      setLoginMessage("");
      return;
    }
    setLoginMessage("بيانات المشرف غير صحيحة.");
  };

  const handleStudentLogin = async (code: string) => {
    const student = students.find((item) => item.code === code.trim());
    if (!student) {
      setLoginMessage("الكود غير صحيح أو الطالب غير مضاف من المشرف.");
      return;
    }
    if (student.status === "blocked") {
      setLoginMessage(student.blockedMessage || "تم إيقاف حسابك من المشرف.");
      return;
    }
    const fingerprint = await fingerprintDevice();
    if (!student.deviceFingerprint) {
      setStudents((items) => items.map((item) => (item.id === student.id ? { ...item, deviceFingerprint: fingerprint } : item)));
      setSession({ role: "student", studentId: student.id });
      setLoginMessage("");
      return;
    }
    if (student.deviceFingerprint === fingerprint) {
      setSession({ role: "student", studentId: student.id });
      setLoginMessage("");
      return;
    }
    setDeviceRequests((items) => [
      { id: makeId(), studentId: student.id, studentName: student.name, newFingerprint: fingerprint, createdAt: nowArabic(), status: "pending" },
      ...items,
    ]);
    setLoginMessage("تم إرسال طلب موافقة لجهازك الجديد إلى المشرف.");
  };

  if (!session) {
    return <LoginScreen onAdminLogin={handleAdminLogin} onStudentLogin={handleStudentLogin} message={loginMessage} dark={dark} setDark={setDark} />;
  }

  if (session.role === "student" && currentStudent?.status === "blocked") {
    return <BlockedScreen student={currentStudent} dark={dark} onLogout={() => setSession(null)} />;
  }

  return (
    <div dir="rtl" className={dark ? "dark" : ""} onContextMenu={(event) => event.preventDefault()}>
      <div className="min-h-screen bg-[#f4f7fb] text-slate-900 transition-colors dark:bg-[#07111f] dark:text-white">
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          <motion.div animate={{ x: [0, -30, 0], y: [0, 20, 0] }} transition={{ duration: 9, repeat: Infinity }} className="absolute -top-24 left-10 h-72 w-72 rounded-full bg-cyan-400/20 blur-3xl" />
          <motion.div animate={{ x: [0, 35, 0], y: [0, -25, 0] }} transition={{ duration: 11, repeat: Infinity }} className="absolute bottom-10 right-1/3 h-80 w-80 rounded-full bg-blue-600/20 blur-3xl" />
        </div>
        <Sidebar nav={nav} view={view} setView={setView} role={session.role} onLogout={() => setSession(null)} />
        <MobileNav nav={nav} view={view} setView={setView} onLogout={() => setSession(null)} />
        <main className="relative min-h-screen p-4 lg:pr-80">
          <Topbar dark={dark} setDark={setDark} notices={notices.length} role={session.role} />
          <motion.div key={view} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="mx-auto max-w-7xl pb-10 pt-5">
            {session.role === "admin" ? (
              <AdminRouter view={view} students={students} setStudents={setStudents} files={files} setFiles={setFiles} exams={exams} setExams={setExams} notices={notices} setNotices={setNotices} deviceRequests={deviceRequests} setDeviceRequests={setDeviceRequests} />
            ) : (
              <StudentRouter view={view} student={currentStudent} files={files} exams={exams} notices={notices} />
            )}
          </motion.div>
        </main>
      </div>
    </div>
  );
}

function LoginScreen({ onAdminLogin, onStudentLogin, message, dark, setDark }: { onAdminLogin: (username: string, code: string) => void; onStudentLogin: (code: string) => void; message: string; dark: boolean; setDark: (value: boolean) => void }) {
  const [mode, setMode] = useState<Role>("student");
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");

  return (
    <div dir="rtl" className={dark ? "dark" : ""}>
      <main className="relative flex min-h-screen overflow-hidden bg-slate-950 text-white">
        <img src="/logo.jpg" alt="شعار المنصة" className="absolute inset-0 h-full w-full object-cover opacity-10" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(34,211,238,.22),transparent_30%),linear-gradient(135deg,#020617,#0f172a_55%,#0e7490)]" />
        <div className="relative mx-auto grid w-full max-w-7xl items-center gap-10 px-5 py-8 lg:grid-cols-[1.08fr_.92fr] lg:px-10">
          <motion.section initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }} className="space-y-7">
            <div className="flex items-center gap-4">
              <img src="/logo.jpg" alt="شعار أكاديمية المهندس محمد" className="h-20 w-20 rounded-3xl border border-white/15 object-cover shadow-2xl" />
              <div>
                <p className="text-sm text-cyan-100">منصة تعليمية عربية آمنة</p>
                <h1 className="text-4xl font-black tracking-tight sm:text-6xl">{platformName}</h1>
              </div>
            </div>
            <p className="max-w-2xl text-xl leading-9 text-slate-200">تعلم البرمجة والهندسة من مكان واحد مع محتوى محمي، اختبارات تفاعلية، محرر أكواد احترافي، ونظام دخول بجهاز واحد لكل طالب.</p>
            <div className="flex flex-wrap gap-3">
              <button onClick={() => setMode("student")} className={`rounded-2xl px-6 py-3 font-bold transition ${mode === "student" ? "bg-cyan-300 text-slate-950" : "bg-white/10 text-white hover:bg-white/15"}`}>دخول الطالب</button>
              <button onClick={() => setMode("admin")} className={`rounded-2xl px-6 py-3 font-bold transition ${mode === "admin" ? "bg-cyan-300 text-slate-950" : "bg-white/10 text-white hover:bg-white/15"}`}>دخول المشرف</button>
              <button onClick={() => setDark(!dark)} className="rounded-2xl bg-white/10 px-6 py-3 font-bold text-white transition hover:bg-white/15">{dark ? "وضع فاتح" : "وضع داكن"}</button>
            </div>
          </motion.section>

          <motion.section initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.55, delay: 0.1 }} className="rounded-[2rem] border border-white/15 bg-white/10 p-5 shadow-2xl shadow-cyan-950/40 backdrop-blur-xl sm:p-8">
            <div className="mb-7 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-black">{mode === "admin" ? "لوحة المشرف" : "بوابة الطالب"}</h2>
                <p className="mt-2 text-sm text-slate-300">{mode === "admin" ? "استخدم بيانات المشرف للوصول الكامل." : "أدخل الكود الذي استلمته من المشرف."}</p>
              </div>
              <img src="/Mohamed.jpg" alt="المهندس محمد" className="h-16 w-16 rounded-2xl object-cover ring-2 ring-cyan-300/70" />
            </div>
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                mode === "admin" ? onAdminLogin(username, code) : onStudentLogin(code);
              }}
            >
              {mode === "admin" && <Input label="اسم المستخدم" value={username} onChange={setUsername} placeholder="اكتب اسم المستخدم" />}
              <Input label="كود الدخول" value={code} onChange={setCode} placeholder="اكتب كود الدخول" />
              {message && <p className="rounded-2xl bg-amber-400/15 p-3 text-sm text-amber-100">{message}</p>}
              <button className="w-full rounded-2xl bg-cyan-300 px-6 py-4 font-black text-slate-950 transition hover:bg-cyan-200">دخول المنصة</button>
            </form>
          </motion.section>
        </div>
      </main>
    </div>
  );
}

function BlockedScreen({ student, dark, onLogout }: { student: Student; dark: boolean; onLogout: () => void }) {
  return (
    <div dir="rtl" className={dark ? "dark" : ""}>
      <main className="grid min-h-screen place-items-center bg-slate-100 p-5 text-slate-900 dark:bg-slate-950 dark:text-white">
        <motion.section initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-xl rounded-[2rem] border border-rose-500/20 bg-white p-7 text-center shadow-2xl dark:bg-white/5">
          <img src="/logo.jpg" alt="الشعار" className="mx-auto h-20 w-20 rounded-3xl object-cover" />
          <h1 className="mt-5 text-3xl font-black">تم إيقاف الحساب</h1>
          <p className="mt-3 text-slate-600 dark:text-slate-300">{student.blockedMessage || "تم إيقاف حسابك مؤقتا. تواصل مع المشرف لمعرفة السبب."}</p>
          <button onClick={onLogout} className="mt-6 rounded-2xl bg-rose-500 px-6 py-3 font-black text-white">العودة لتسجيل الدخول</button>
        </motion.section>
      </main>
    </div>
  );
}

function Sidebar({ nav, view, setView, role, onLogout }: { nav: { id: View; label: string; icon: string }[]; view: View; setView: (view: View) => void; role: Role; onLogout: () => void }) {
  return (
    <aside className="fixed right-0 top-0 z-30 hidden h-screen w-72 border-l border-slate-200/70 bg-white/85 p-4 backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/70 lg:block">
      <div className="mb-8 flex items-center gap-3">
        <img src="/logo.jpg" alt="الشعار" className="h-14 w-14 rounded-2xl object-cover" />
        <div>
          <h2 className="font-black leading-6">{platformName}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{role === "admin" ? "حساب المشرف" : "حساب الطالب"}</p>
        </div>
      </div>
      <nav className="space-y-2">
        {nav.map((item) => (
          <button key={item.id} onClick={() => setView(item.id)} className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-right font-bold transition ${view === item.id ? "bg-cyan-500 text-white shadow-lg shadow-cyan-500/20" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"}`}>
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-slate-100 text-sm text-slate-800 dark:bg-white/10 dark:text-white">{item.icon}</span>
            {item.label}
          </button>
        ))}
      </nav>
      <button onClick={onLogout} className="absolute bottom-5 right-4 left-4 rounded-2xl bg-rose-500/10 px-4 py-3 font-bold text-rose-600 transition hover:bg-rose-500 hover:text-white">تسجيل الخروج</button>
    </aside>
  );
}

function MobileNav({ nav, view, setView, onLogout }: { nav: { id: View; label: string; icon: string }[]; view: View; setView: (view: View) => void; onLogout: () => void }) {
  return (
    <div className="fixed inset-x-3 bottom-3 z-40 rounded-3xl border border-slate-200 bg-white/90 p-2 shadow-2xl backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/90 lg:hidden">
      <div className="flex gap-2 overflow-x-auto pb-1">
        {nav.map((item) => (
          <button key={item.id} onClick={() => setView(item.id)} className={`min-w-fit rounded-2xl px-3 py-2 text-xs font-black ${view === item.id ? "bg-cyan-500 text-white" : "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-200"}`}>
            {item.label}
          </button>
        ))}
        <button onClick={onLogout} className="min-w-fit rounded-2xl bg-rose-500/10 px-3 py-2 text-xs font-black text-rose-600">خروج</button>
      </div>
    </div>
  );
}

function Topbar({ dark, setDark, notices, role }: { dark: boolean; setDark: (value: boolean) => void; notices: number; role: Role }) {
  return (
    <header className="sticky top-3 z-20 mx-auto flex max-w-7xl items-center justify-between gap-3 rounded-3xl border border-slate-200/70 bg-white/85 px-4 py-3 shadow-xl shadow-slate-200/30 backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/75 dark:shadow-black/20">
      <div className="flex items-center gap-3">
        <img src="/Mohamed.jpg" alt="المشرف" className="h-12 w-12 rounded-2xl object-cover" />
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">{role === "admin" ? "أهلا بالمهندس محمد" : "تحت إشراف المهندس محمد"}</p>
          <h1 className="font-black">{platformName}</h1>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button className="relative grid h-11 w-11 place-items-center rounded-2xl bg-slate-100 font-black dark:bg-white/10">
          <span>•</span>
          <span className="absolute -top-1 -left-1 grid h-5 min-w-5 place-items-center rounded-full bg-cyan-400 px-1 text-xs text-slate-950">{notices}</span>
        </button>
        <button onClick={() => setDark(!dark)} className="rounded-2xl bg-slate-900 px-4 py-3 text-sm font-bold text-white dark:bg-cyan-300 dark:text-slate-950">{dark ? "فاتح" : "داكن"}</button>
      </div>
    </header>
  );
}

function AdminRouter(props: { view: View; students: Student[]; setStudents: React.Dispatch<React.SetStateAction<Student[]>>; files: LearningFile[]; setFiles: React.Dispatch<React.SetStateAction<LearningFile[]>>; exams: Exam[]; setExams: React.Dispatch<React.SetStateAction<Exam[]>>; notices: Notice[]; setNotices: React.Dispatch<React.SetStateAction<Notice[]>>; deviceRequests: DeviceRequest[]; setDeviceRequests: React.Dispatch<React.SetStateAction<DeviceRequest[]>> }) {
  if (props.view === "students") return <StudentsAdmin students={props.students} setStudents={props.setStudents} />;
  if (props.view === "uploads") return <UploadsAdmin files={props.files} setFiles={props.setFiles} students={props.students} />;
  if (props.view === "exams") return <ExamsAdmin exams={props.exams} setExams={props.setExams} />;
  if (props.view === "broadcasts") return <NoticesAdmin notices={props.notices} setNotices={props.setNotices} />;
  if (props.view === "devices") return <DevicesAdmin requests={props.deviceRequests} setRequests={props.setDeviceRequests} setStudents={props.setStudents} />;
  return <AdminHome students={props.students} files={props.files} exams={props.exams} notices={props.notices} requests={props.deviceRequests} />;
}

function StudentRouter({ view, student, files, exams, notices }: { view: View; student?: Student; files: LearningFile[]; exams: Exam[]; notices: Notice[] }) {
  const visibleFiles = files.filter((file) => {
    if (file.hiddenStudentIds?.includes(student?.id ?? "")) return false;
    return !file.assignedStudentId || file.assignedStudentId === student?.id;
  });
  if (view === "videos") return <ContentLibrary title="الفيديوهات" files={visibleFiles.filter((file) => file.type === "video")} />;
  if (view === "books") return <ContentLibrary title="الكتب والملفات" files={visibleFiles.filter((file) => file.type !== "video")} />;
  if (view === "exams") return <StudentExams exams={exams} />;
  if (view === "notifications") return <StudentNotices notices={notices} />;
  if (view === "code") return <CodeStudio />;
  if (view === "profile") return <Profile student={student} />;
  return <StudentHome student={student} files={visibleFiles} exams={exams} notices={notices} />;
}

function AdminHome({ students, files, exams, notices, requests }: { students: Student[]; files: LearningFile[]; exams: Exam[]; notices: Notice[]; requests: DeviceRequest[] }) {
  return (
    <Section title="لوحة القيادة" subtitle="إدارة المنصة والطلاب والمحتوى من مكان واحد.">
      <div className="grid gap-4 md:grid-cols-5">
        <Metric label="الطلاب" value={students.length} />
        <Metric label="ملفات تعليمية" value={files.length} />
        <Metric label="اختبارات" value={exams.length} />
        <Metric label="إشعارات" value={notices.length} />
        <Metric label="طلبات أجهزة" value={requests.filter((item) => item.status === "pending").length} />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Panel title="جاهزية Telegram">
          <p className="leading-8 text-slate-600 dark:text-slate-300">تم تجهيز API خلفية للربط مع Telegram Bot وChannel. أضف BOT_TOKEN وCHANNEL_ID في ملف البيئة وسيتم رفع الملفات أو إرسال الإشعارات من الخادم.</p>
        </Panel>
        <Panel title="الحماية المفعلة">
          <p className="leading-8 text-slate-600 dark:text-slate-300">نظام كود فريد لكل طالب، بصمة جهاز، طلب موافقة عند تغيير الجهاز، منع النقر الأيمن، وإخفاء أزرار التحميل الظاهرة داخل عارض المحتوى.</p>
        </Panel>
      </div>
    </Section>
  );
}

function StudentHome({ student, files, exams, notices }: { student?: Student; files: LearningFile[]; exams: Exam[]; notices: Notice[] }) {
  return (
    <Section title={`مرحبا ${student?.name ?? "بالطالب"}`} subtitle="ابدأ من آخر محتوى، ثم انتقل إلى الاختبارات ومحرر الأكواد.">
      <div className="grid gap-4 md:grid-cols-3">
        <Metric label="الفيديوهات" value={files.filter((file) => file.type === "video").length} />
        <Metric label="الكتب" value={files.filter((file) => file.type !== "video").length} />
        <Metric label="الإشعارات" value={notices.length} />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
        <Panel title="المسار المقترح">
          <ol className="space-y-3 text-slate-600 dark:text-slate-300">
            <li>1. شاهد أحدث فيديو تعليمي داخل المنصة.</li>
            <li>2. اقرأ ملخص الدرس من قسم الكتب.</li>
            <li>3. حل اختبار {exams[0]?.title ?? "اليوم"} واحفظ نتيجتك.</li>
            <li>4. طبق الكود داخل محرر VS Code المدمج.</li>
          </ol>
        </Panel>
        <Panel title="آخر إشعار">
          <p className="text-lg font-bold">{notices[0]?.title}</p>
          <p className="mt-3 leading-8 text-slate-600 dark:text-slate-300">{notices[0]?.body}</p>
        </Panel>
      </div>
    </Section>
  );
}

function StudentsAdmin({ students, setStudents }: { students: Student[]; setStudents: React.Dispatch<React.SetStateAction<Student[]>> }) {
  const [query, setQuery] = useState("");
  const [form, setForm] = useState({ name: "", grade: "", phone: "" });
  const [blockMessages, setBlockMessages] = useState<Record<string, string>>({});
  const filtered = students.filter((student) => [student.name, student.grade, student.phone, student.code].join(" ").includes(query));
  const addStudent = () => {
    if (!form.name.trim()) return;
    setStudents((items) => [{ id: makeId(), ...form, code: makeCode(), status: "active" }, ...items]);
    setForm({ name: "", grade: "", phone: "" });
  };
  return (
    <Section title="إدارة الطلاب" subtitle="المشرف فقط ينشئ الطلاب ويصدر لهم أكواد دخول فريدة.">
      <Panel title="إضافة طالب جديد">
        <div className="grid gap-3 md:grid-cols-4">
          <Input label="اسم الطالب" value={form.name} onChange={(value) => setForm({ ...form, name: value })} />
          <Input label="المرحلة" value={form.grade} onChange={(value) => setForm({ ...form, grade: value })} />
          <Input label="الهاتف" value={form.phone} onChange={(value) => setForm({ ...form, phone: value })} />
          <button onClick={addStudent} className="mt-6 rounded-2xl bg-cyan-500 px-4 py-3 font-black text-white">إنشاء كود</button>
        </div>
      </Panel>
      <div className="mt-5"><Input label="بحث" value={query} onChange={setQuery} placeholder="ابحث بالاسم أو الكود" /></div>
      <div className="mt-5 overflow-hidden rounded-3xl border border-slate-200 bg-white dark:border-white/10 dark:bg-white/5">
        {filtered.map((student) => (
          <div key={student.id} className="grid gap-3 border-b border-slate-100 p-4 last:border-b-0 dark:border-white/10 md:grid-cols-[1fr_1fr_1fr_1.2fr_auto] md:items-center">
            <div><p className="font-black">{student.name}</p><p className="text-sm text-slate-500">{student.grade} - {student.status === "blocked" ? "موقوف" : "نشط"}</p></div>
            <p className="font-mono text-sm text-cyan-600 dark:text-cyan-300">{student.code}</p>
            <input className="rounded-2xl border border-slate-200 bg-transparent px-3 py-2 dark:border-white/10" value={student.phone} onChange={(event) => setStudents((items) => items.map((item) => (item.id === student.id ? { ...item, phone: event.target.value } : item)))} />
            <input className="rounded-2xl border border-slate-200 bg-transparent px-3 py-2 dark:border-white/10" value={blockMessages[student.id] ?? student.blockedMessage ?? ""} onChange={(event) => setBlockMessages({ ...blockMessages, [student.id]: event.target.value })} placeholder="رسالة الإيقاف" />
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setStudents((items) => items.map((item) => (item.id === student.id ? { ...item, status: item.status === "blocked" ? "active" : "blocked", blockedMessage: blockMessages[student.id] ?? item.blockedMessage } : item)))} className="rounded-2xl bg-amber-500/10 px-4 py-2 font-bold text-amber-700 dark:text-amber-300">{student.status === "blocked" ? "تفعيل" : "إيقاف"}</button>
              <button onClick={() => setStudents((items) => items.map((item) => (item.id === student.id ? { ...item, deviceFingerprint: undefined } : item)))} className="rounded-2xl bg-cyan-500/10 px-4 py-2 font-bold text-cyan-700 dark:text-cyan-300">تصفير الجهاز</button>
              <button onClick={() => setStudents((items) => items.filter((item) => item.id !== student.id))} className="rounded-2xl bg-rose-500/10 px-4 py-2 font-bold text-rose-600">حذف</button>
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

function UploadsAdmin({ files, setFiles, students }: { files: LearningFile[]; setFiles: React.Dispatch<React.SetStateAction<LearningFile[]>>; students: Student[] }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<ContentType>("video");
  const [visibilityMode, setVisibilityMode] = useState<"all" | "specific" | "hidden">("all");
  const [assignedStudentId, setAssignedStudentId] = useState("");
  const addFile = (file?: File) => {
    if (!file || !title.trim()) return;
    const url = URL.createObjectURL(file);
    setFiles((items) => [
      {
        id: makeId(),
        title,
        description,
        type,
        url,
        fileName: file.name,
        createdAt: nowArabic(),
        assignedStudentId: visibilityMode === "specific" ? assignedStudentId || undefined : undefined,
        hiddenStudentIds: visibilityMode === "hidden" && assignedStudentId ? [assignedStudentId] : [],
      },
      ...items,
    ]);
    setTitle("");
    setDescription("");
    setAssignedStudentId("");
    setVisibilityMode("all");
  };
  return (
    <Section title="رفع المحتوى" subtitle="ارفع فيديوهات، PDF، صور، Word وأي ملفات تعليمية من الهاتف أو الكمبيوتر.">
      <Panel title="ملف جديد">
        <div className="grid gap-3 md:grid-cols-6">
          <Input label="العنوان" value={title} onChange={setTitle} />
          <Input label="الوصف" value={description} onChange={setDescription} />
          <label className="space-y-2 text-sm font-bold">نوع الملف<select value={type} onChange={(event) => setType(event.target.value as ContentType)} className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-3 dark:border-white/10 dark:bg-slate-900"><option value="video">فيديو</option><option value="book">PDF أو كتاب</option><option value="image">صورة</option><option value="word">Word</option><option value="file">ملف آخر</option></select></label>
          <label className="space-y-2 text-sm font-bold">صلاحية الظهور<select value={visibilityMode} onChange={(event) => setVisibilityMode(event.target.value as "all" | "specific" | "hidden")} className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-3 dark:border-white/10 dark:bg-slate-900"><option value="all">يظهر لكل الطلاب</option><option value="specific">يظهر لطالب معين فقط</option><option value="hidden">يختفي عن طالب معين</option></select></label>
          <label className="space-y-2 text-sm font-bold">اختيار الطالب<select value={assignedStudentId} onChange={(event) => setAssignedStudentId(event.target.value)} disabled={visibilityMode === "all"} className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-3 disabled:opacity-50 dark:border-white/10 dark:bg-slate-900"><option value="">اختر طالب</option>{students.map((student) => <option key={student.id} value={student.id}>{student.name}</option>)}</select></label>
          <label className="mt-6 cursor-pointer rounded-2xl bg-cyan-500 px-4 py-3 text-center font-black text-white">اختيار ورفع<input type="file" className="hidden" onChange={(event) => addFile(event.target.files?.[0])} /></label>
        </div>
      </Panel>
      <ContentLibrary title="المحتوى الحالي" files={files} admin onDelete={(id) => setFiles((items) => items.filter((item) => item.id !== id))} />
    </Section>
  );
}

function ExamsAdmin({ exams, setExams }: { exams: Exam[]; setExams: React.Dispatch<React.SetStateAction<Exam[]>> }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const addQuestion = (file?: File) => {
    if (!question.trim()) return;
    const mediaType = file?.type.startsWith("video") ? "video" : file?.type.startsWith("image") ? "image" : undefined;
    setQuestions((items) => [...items, { id: makeId(), text: question, answer, mediaUrl: file ? URL.createObjectURL(file) : undefined, mediaType }]);
    setQuestion("");
    setAnswer("");
  };
  const publish = () => {
    if (!title.trim() || questions.length === 0) return;
    setExams((items) => [{ id: makeId(), title, description, questions }, ...items]);
    setTitle("");
    setDescription("");
    setQuestions([]);
  };
  return (
    <Section title="إدارة الاختبارات" subtitle="أنشئ أسئلة نصية مع صور أو فيديوهات واحفظها للطلاب.">
      <Panel title="اختبار جديد">
        <div className="grid gap-3 md:grid-cols-2"><Input label="عنوان الاختبار" value={title} onChange={setTitle} /><Input label="الوصف" value={description} onChange={setDescription} /></div>
        <div className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr_auto_auto]"><Input label="السؤال" value={question} onChange={setQuestion} /><Input label="الإجابة الصحيحة" value={answer} onChange={setAnswer} /><label className="mt-6 cursor-pointer rounded-2xl bg-slate-100 px-4 py-3 text-center font-bold dark:bg-white/10">وسائط<input type="file" accept="image/*,video/*" className="hidden" onChange={(event) => addQuestion(event.target.files?.[0])} /></label><button onClick={() => addQuestion()} className="mt-6 rounded-2xl bg-cyan-500 px-4 py-3 font-black text-white">إضافة سؤال</button></div>
        <div className="mt-4 space-y-2">{questions.map((item, index) => <p key={item.id} className="rounded-2xl bg-slate-100 p-3 dark:bg-white/10">{index + 1}. {item.text}</p>)}</div>
        <button onClick={publish} className="mt-4 rounded-2xl bg-slate-950 px-6 py-3 font-black text-white dark:bg-cyan-300 dark:text-slate-950">نشر الاختبار</button>
      </Panel>
      <div className="mt-5 grid gap-4 md:grid-cols-2">{exams.map((exam) => <Panel key={exam.id} title={exam.title}><p className="text-slate-500">{exam.description}</p><p className="mt-3 font-bold">{exam.questions.length} أسئلة</p></Panel>)}</div>
    </Section>
  );
}

function NoticesAdmin({ notices, setNotices }: { notices: Notice[]; setNotices: React.Dispatch<React.SetStateAction<Notice[]>> }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const publish = (file?: File) => {
    if (!title.trim()) return;
    const mediaType = file?.type.startsWith("video") ? "video" : file?.type.startsWith("image") ? "image" : undefined;
    setNotices((items) => [{ id: makeId(), title, body, mediaUrl: file ? URL.createObjectURL(file) : undefined, mediaType, createdAt: nowArabic() }, ...items]);
    setTitle("");
    setBody("");
  };
  return (
    <Section title="إرسال الإشعارات" subtitle="أرسل نصا أو صورة أو فيديو لكل الطلاب.">
      <Panel title="إشعار جديد">
        <div className="grid gap-3 md:grid-cols-[1fr_1.3fr_auto_auto]"><Input label="العنوان" value={title} onChange={setTitle} /><Input label="النص" value={body} onChange={setBody} /><label className="mt-6 cursor-pointer rounded-2xl bg-slate-100 px-4 py-3 text-center font-bold dark:bg-white/10">صورة/فيديو<input type="file" accept="image/*,video/*" className="hidden" onChange={(event) => publish(event.target.files?.[0])} /></label><button onClick={() => publish()} className="mt-6 rounded-2xl bg-cyan-500 px-4 py-3 font-black text-white">إرسال نصي</button></div>
      </Panel>
      <StudentNotices notices={notices} />
    </Section>
  );
}

function DevicesAdmin({ requests, setRequests, setStudents }: { requests: DeviceRequest[]; setRequests: React.Dispatch<React.SetStateAction<DeviceRequest[]>>; setStudents: React.Dispatch<React.SetStateAction<Student[]>> }) {
  const decide = (request: DeviceRequest, status: "approved" | "rejected") => {
    setRequests((items) => items.map((item) => (item.id === request.id ? { ...item, status } : item)));
    if (status === "approved") setStudents((items) => items.map((student) => (student.id === request.studentId ? { ...student, deviceFingerprint: request.newFingerprint } : student)));
  };
  return (
    <Section title="طلبات الأجهزة الجديدة" subtitle="راجع محاولات الدخول من أجهزة غير مسجلة ووافق أو ارفض.">
      <div className="space-y-3">{requests.map((request) => <Panel key={request.id} title={request.studentName}><p className="font-mono text-sm text-slate-500">{request.newFingerprint}</p><p className="mt-2 text-sm">{request.createdAt} - {request.status}</p>{request.status === "pending" && <div className="mt-4 flex gap-2"><button onClick={() => decide(request, "approved")} className="rounded-2xl bg-emerald-500 px-4 py-2 font-bold text-white">موافقة</button><button onClick={() => decide(request, "rejected")} className="rounded-2xl bg-rose-500 px-4 py-2 font-bold text-white">رفض</button></div>}</Panel>)}</div>
    </Section>
  );
}

function ContentLibrary({ title, files, admin, onDelete }: { title: string; files: LearningFile[]; admin?: boolean; onDelete?: (id: string) => void }) {
  const [active, setActive] = useState<LearningFile | null>(files[0] ?? null);
  useEffect(() => setActive(files[0] ?? null), [files]);
  return (
    <Section title={title} subtitle="المحتوى يعرض داخل المنصة بدون روابط تحميل مباشرة.">
      <div className="grid gap-5 lg:grid-cols-[.85fr_1.15fr]">
        <div className="space-y-3">{files.map((file) => <button key={file.id} onClick={() => setActive(file)} className={`w-full rounded-3xl border p-4 text-right transition ${active?.id === file.id ? "border-cyan-400 bg-cyan-400/10" : "border-slate-200 bg-white dark:border-white/10 dark:bg-white/5"}`}><p className="font-black">{file.title}</p><p className="mt-2 text-sm text-slate-500">{file.description}</p><p className="mt-3 text-xs text-cyan-600 dark:text-cyan-300">{file.fileName}{file.assignedStudentId ? " - ظاهر لطالب معين فقط" : file.hiddenStudentIds?.length ? " - مخفي عن طالب معين" : " - كل الطلاب"}</p>{admin && <span onClick={(event) => { event.stopPropagation(); onDelete?.(file.id); }} className="mt-3 inline-block rounded-xl bg-rose-500/10 px-3 py-1 text-sm font-bold text-rose-600">حذف</span>}</button>)}</div>
        <Panel title={active?.title ?? "لا يوجد محتوى"}>{active ? <SecureViewer file={active} /> : <p>أضف محتوى جديدا من لوحة المشرف.</p>}</Panel>
      </div>
    </Section>
  );
}

function SecureViewer({ file }: { file: LearningFile }) {
  if (!file.url) return <div className="grid min-h-80 place-items-center rounded-3xl bg-slate-100 text-center dark:bg-slate-900"><p className="max-w-md text-slate-500">هذا عنصر تجريبي. عند رفع ملف من لوحة المشرف سيظهر العارض هنا مباشرة.</p></div>;
  if (file.type === "video") return <video src={file.url} controls controlsList="nodownload noplaybackrate" disablePictureInPicture className="aspect-video w-full rounded-3xl bg-black" />;
  if (file.type === "image") return <img src={file.url} alt={file.title} className="max-h-[70vh] w-full rounded-3xl object-contain" />;
  if (file.type === "book") return <iframe src={`${file.url}#toolbar=0&navpanes=0`} title={file.title} className="h-[70vh] w-full rounded-3xl bg-white" />;
  return <div className="rounded-3xl bg-slate-100 p-6 dark:bg-slate-900"><p className="font-bold">تم حفظ الملف داخل المنصة: {file.fileName}</p><p className="mt-2 text-slate-500">يمكن ربط عرضه الآمن بخادم FastAPI وTelegram Storage.</p></div>;
}

function StudentExams({ exams }: { exams: Exam[] }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [scores, setScores] = useState<Record<string, number>>(() => storage.get("academy.scores", {}));
  const submit = (exam: Exam) => {
    const score = exam.questions.reduce((total, question) => total + (answers[question.id]?.trim().toLowerCase() === question.answer.trim().toLowerCase() ? 1 : 0), 0);
    const next = { ...scores, [exam.id]: score };
    setScores(next);
    storage.set("academy.scores", next);
  };
  return <Section title="الاختبارات" subtitle="حل الاختبارات داخل المنصة واحفظ نتيجتك."><div className="space-y-5">{exams.map((exam) => <Panel key={exam.id} title={exam.title}><p className="text-slate-500">{exam.description}</p><div className="mt-4 space-y-4">{exam.questions.map((question) => <div key={question.id} className="rounded-2xl bg-slate-100 p-4 dark:bg-slate-900"><p className="font-bold">{question.text}</p>{question.mediaUrl && question.mediaType === "image" && <img src={question.mediaUrl} alt="وسائط السؤال" className="mt-3 max-h-64 rounded-2xl object-contain" />}{question.mediaUrl && question.mediaType === "video" && <video src={question.mediaUrl} controls controlsList="nodownload" className="mt-3 w-full rounded-2xl" />}<input value={answers[question.id] ?? ""} onChange={(event) => setAnswers({ ...answers, [question.id]: event.target.value })} className="mt-3 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-cyan-400 dark:border-white/10 dark:bg-slate-950" placeholder="اكتب إجابتك" /></div>)}</div><button onClick={() => submit(exam)} className="mt-4 rounded-2xl bg-cyan-500 px-5 py-3 font-black text-white">حفظ النتيجة</button>{scores[exam.id] !== undefined && <p className="mt-3 font-black text-cyan-600 dark:text-cyan-300">درجتك: {scores[exam.id]} / {exam.questions.length}</p>}</Panel>)}</div></Section>;
}

function StudentNotices({ notices }: { notices: Notice[] }) {
  return <Section title="الإشعارات" subtitle="كل رسائل المشرف النصية والمرئية تظهر هنا."><div className="grid gap-4 md:grid-cols-2">{notices.map((notice) => <Panel key={notice.id} title={notice.title}><p className="text-sm text-slate-500">{notice.createdAt}</p><p className="mt-3 leading-8 text-slate-700 dark:text-slate-300">{notice.body}</p>{notice.mediaUrl && notice.mediaType === "image" && <img src={notice.mediaUrl} alt={notice.title} className="mt-4 rounded-2xl" />}{notice.mediaUrl && notice.mediaType === "video" && <video src={notice.mediaUrl} controls controlsList="nodownload" className="mt-4 w-full rounded-2xl" />}</Panel>)}</div></Section>;
}

function CodeStudio() {
  const [code, setCode] = useState('print("مرحبا من أكاديمية المهندس محمد")\nfor i in range(3):\n    print(i)');
  const [output, setOutput] = useState("جاهز للتشغيل");
  const runCode = async () => {
    setOutput("جاري التشغيل...");
    const apiBase = import.meta.env.VITE_API_URL || "";
    try {
      const response = await fetch(`${apiBase}/api/code/run`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ language: "python", code }) });
      if (response.ok) {
        const data = await response.json();
        setOutput(data.output || data.error || "تم التشغيل بدون مخرجات");
        return;
      }
    } catch {
      const lines = code.split("\n").filter((line) => line.trim().startsWith("print("));
      setOutput(lines.map((line) => line.replace(/^\s*print\((.*)\)\s*$/, "$1").replace(/^['\"]|['\"]$/g, "")).join("\n") || "اربط FastAPI لتشغيل Python الحقيقي.");
    }
  };
  return <Section title="محرر الأكواد" subtitle="واجهة Monaco تشبه VS Code مع دعم Python وتشغيل عبر FastAPI."><div className="overflow-hidden rounded-3xl border border-slate-800 bg-[#0d1117] shadow-2xl"><div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-white"><p className="font-black">academy.py</p><button onClick={runCode} className="rounded-xl bg-cyan-400 px-4 py-2 font-black text-slate-950">تشغيل الكود</button></div><div className="grid lg:grid-cols-[1.3fr_.7fr]"><Editor height="540px" language="python" theme="vs-dark" value={code} onChange={(value) => setCode(value ?? "")} options={{ fontSize: 15, minimap: { enabled: false }, scrollBeyondLastLine: false, fontFamily: "JetBrains Mono, monospace" }} /><pre className="min-h-64 overflow-auto border-t border-white/10 bg-black p-5 text-left font-mono text-sm leading-7 text-cyan-100 lg:border-r lg:border-t-0" dir="ltr">{output}</pre></div></div></Section>;
}

function Profile({ student }: { student?: Student }) {
  return <Section title="الملف الشخصي" subtitle="بيانات الطالب وحالة الجهاز المسجل."><Panel title={student?.name ?? "طالب"}><div className="grid gap-3 md:grid-cols-2"><p>المرحلة: {student?.grade}</p><p>الهاتف: {student?.phone}</p><p className="font-mono">الكود: {student?.code}</p><p>حالة الجهاز: {student?.deviceFingerprint ? "مسجل" : "غير مسجل"}</p><p>حالة الحساب: {student?.status === "blocked" ? "موقوف" : "نشط"}</p><p>رسالة الإيقاف: {student?.blockedMessage || "لا توجد"}</p></div></Panel></Section>;
}

function Section({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return <section><div className="mb-6"><h2 className="text-3xl font-black tracking-tight md:text-5xl">{title}</h2><p className="mt-3 max-w-2xl leading-8 text-slate-600 dark:text-slate-300">{subtitle}</p></div>{children}</section>;
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="rounded-3xl border border-slate-200 bg-white/85 p-5 shadow-xl shadow-slate-200/30 backdrop-blur dark:border-white/10 dark:bg-white/5 dark:shadow-black/20"><h3 className="mb-4 text-xl font-black">{title}</h3>{children}</div>;
}

function Metric({ label, value }: { label: string; value: number }) {
  return <motion.div whileHover={{ y: -4 }} className="rounded-3xl border border-slate-200 bg-white/85 p-5 shadow-xl shadow-slate-200/30 dark:border-white/10 dark:bg-white/5 dark:shadow-black/20"><p className="text-sm text-slate-500 dark:text-slate-400">{label}</p><p className="mt-3 text-4xl font-black text-cyan-600 dark:text-cyan-300">{value}</p></motion.div>;
}

function Input({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string }) {
  return <label className="block space-y-2 text-sm font-bold"><span>{label}</span><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-400 focus:ring-4 focus:ring-cyan-400/10 dark:border-white/10 dark:bg-slate-900 dark:text-white" /></label>;
}