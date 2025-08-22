import React, { useEffect, useMemo, useState } from "react";
import { BarChart3, Settings, NotebookPen, Gauge, Calendar, Target, Clock, FileText } from "lucide-react";
import { toast, Toaster } from "sonner";

// =====================
// Constants
// =====================
const NO_SUBJECTS_VALUE = "__NO_SUBJECTS__";
const WEEK_ALL_ID = "__ALL_WEEKS__";
const SEM_ALL_ID = "__ALL_SEMESTERS__";

// =====================
// Utility helpers
// =====================
const fmtDate = (d) => new Date(d).toISOString().slice(0, 10);
const todayISO = () => fmtDate(new Date());
const parseNum = (v) => (v === "" || isNaN(Number(v)) ? 0 : Number(v));
const safeDiv = (a, b) => (b === 0 ? 0 : a / b);
const monthsAgoDate = (d, m) => { const x = new Date(d); x.setMonth(x.getMonth() - m); return x; };
const semesterStartFromEnd = (endISO) => fmtDate(monthsAgoDate(new Date(endISO), 6));

const weekBounds = (isoDate) => {
  const d = new Date(isoDate + 'T00:00:00');
  const day = d.getDay();
  const diffToMon = (day === 0 ? -6 : 1) - day;
  const monday = new Date(d); monday.setDate(d.getDate() + diffToMon);
  const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6);
  const toISO = (x) => x.toISOString().slice(0,10);
  return { start: toISO(monday), end: toISO(sunday) };
};

const formatWeekLabel = ({start, end}) => {
  const s = new Date(start); const e = new Date(end);
  const opts = { day: '2-digit', month: 'short' };
  return `${s.toLocaleDateString(undefined, opts)} -- ${e.toLocaleDateString(undefined, opts)}`;
};

const getWeekNumber = (d) => {
  d = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
};

// =====================
// LocalStorage
// =====================
const LS_KEYS = { goals: "study_goals", logs: "study_logs", onboarded: "study_onboarded" };
const loadLS = (k, fallback) => { try { const raw = localStorage.getItem(k); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; } };
const saveLS = (k, v) => localStorage.setItem(k, JSON.stringify(v));

// =====================
// UI Components
// =====================
const Card = ({ children, className = "" }) => (
  <div className={`bg-white rounded-lg border border-gray-200 shadow-sm ${className}`}>
    {children}
  </div>
);

const CardHeader = ({ children }) => (
  <div className="px-6 py-4 border-b border-gray-200">
    {children}
  </div>
);

const CardTitle = ({ children }) => (
  <h3 className="text-lg font-semibold text-gray-900">
    {children}
  </h3>
);

const CardContent = ({ children, className = "" }) => (
  <div className={`px-6 py-4 ${className}`}>
    {children}
  </div>
);

const Button = ({ children, onClick, variant = "default", size = "default", className = "", ...props }) => {
  const baseClasses = "inline-flex items-center justify-center rounded-md font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none";
  
  const variants = {
    default: "bg-blue-600 text-white hover:bg-blue-700",
    secondary: "bg-gray-100 text-gray-900 hover:bg-gray-200",
    destructive: "bg-red-600 text-white hover:bg-red-700",
    outline: "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
  };
  
  const sizes = {
    default: "px-4 py-2 text-sm",
    sm: "px-3 py-1.5 text-xs"
  };
  
  return (
    <button
      className={`${baseClasses} ${variants[variant]} ${sizes[size]} ${className}`}
      onClick={onClick}
      {...props}
    >
      {children}
    </button>
  );
};

const Input = ({ className = "", ...props }) => (
  <input
    className={`flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    {...props}
  />
);

const Label = ({ children, className = "" }) => (
  <label className={`text-sm font-medium text-gray-700 ${className}`}>
    {children}
  </label>
);

const Select = ({ children, value, onValueChange }) => {
  return (
    <select 
      value={value} 
      onChange={(e) => onValueChange(e.target.value)}
      className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
    >
      {children}
    </select>
  );
};

const SelectItem = ({ children, value, disabled }) => (
  <option value={value} disabled={disabled}>
    {children}
  </option>
);

const Tabs = ({ children, value, onValueChange, className = "" }) => (
  <div className={className}>
    {React.Children.map(children, child => {
      if (React.isValidElement(child)) {
        return React.cloneElement(child, { currentValue: value, onValueChange });
      }
      return child;
    })}
  </div>
);

const TabsList = ({ children, currentValue, onValueChange, className = "" }) => (
  <div className={`tab-list-mobile bg-gray-100 p-1 text-gray-500 rounded-md ${className}`}>
    {React.Children.map(children, child => {
      if (React.isValidElement(child)) {
        return React.cloneElement(child, { currentValue, onValueChange });
      }
      return child;
    })}
  </div>
);

const TabsTrigger = ({ children, value: triggerValue, currentValue, onValueChange, className = "" }) => (
  <button
    className={`inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium ring-offset-white transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 ${
      currentValue === triggerValue 
        ? "bg-white text-gray-950 shadow-sm" 
        : "text-gray-600 hover:text-gray-900"
    } ${className}`}
    onClick={() => onValueChange && onValueChange(triggerValue)}
  >
    {children}
  </button>
);

const TabsContent = ({ children, value: contentValue, currentValue }) => {
  if (currentValue !== contentValue) return null;
  return <div className="mt-2">{children}</div>;
};

// =====================
// Main App Component
// =====================
export default function StudyProgressApp() {
  const [tab, setTab] = useState("dashboard");
  const [goals, setGoals] = useState(loadLS(LS_KEYS.goals, []));
  const [logs, setLogs] = useState(loadLS(LS_KEYS.logs, []));
  const [onboarded, setOnboarded] = useState(loadLS(LS_KEYS.onboarded, false));

  useEffect(() => { if (!onboarded || goals.length === 0) setTab("goals"); }, [onboarded, goals.length]);
  useEffect(() => saveLS(LS_KEYS.goals, goals), [goals]);
  useEffect(() => saveLS(LS_KEYS.logs, logs), [logs]);
  useEffect(() => saveLS(LS_KEYS.onboarded, onboarded), [onboarded]);

  const subjects = useMemo(() => (
    Array.from(new Set(goals.map(g => (g.subject || "").trim()).filter(Boolean))).sort()
  ), [goals]);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <Toaster />
      <header className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-blue-100 flex items-center justify-center">
          <Gauge className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold leading-tight">Study Progress Tracker</h1>
          <p className="text-sm text-gray-600">Monitora obiettivi, inserisci sessioni di studio e controlla gli scostamenti.</p>
        </div>
      </header>

      <Tabs value={tab} onValueChange={setTab} className="w-full">
        <TabsList className="grid grid-cols-2 sm:grid-cols-4 gap-1 w-full overflow-x-auto">
          <TabsTrigger value="goals"><Settings className="mr-2 w-4 h-4"/>Obiettivi</TabsTrigger>
          <TabsTrigger value="input"><NotebookPen className="mr-2 w-4 h-4"/>User Input</TabsTrigger>
          <TabsTrigger value="monitoring"><Target className="mr-2 w-4 h-4"/>Monitoraggio</TabsTrigger>
          <TabsTrigger value="dashboard"><BarChart3 className="mr-2 w-4 h-4"/>Dashboard</TabsTrigger>
        </TabsList>

        <TabsContent value="goals"><GoalsSection {...{goals, setGoals, setTab, setOnboarded}}/></TabsContent>
        <TabsContent value="input"><InputSection {...{logs, setLogs, subjects}}/></TabsContent>
        <TabsContent value="monitoring"><MonitoringView {...{goals, logs}}/></TabsContent>
        <TabsContent value="dashboard"><DashboardView {...{goals, logs}}/></TabsContent>
      </Tabs>
    </div>
  );
}

// =====================
// Goals Section
// =====================
function GoalsSection({ goals, setGoals, setTab, setOnboarded }) {
  const [form, setForm] = useState({ subject: "", hoursTarget: "", pagesTarget: "", semester: "", semesterEnd: todayISO() });

  const addGoal = () => {
    if (!form.subject.trim()) { toast.error("Inserisci la materia"); return; }
    const g = {
      subject: form.subject.trim(),
      hoursTarget: parseNum(form.hoursTarget),
      pagesTarget: parseNum(form.pagesTarget),
      semester: parseNum(form.semester),
      semesterEnd: form.semesterEnd,
    };
    if (!g.hoursTarget && !g.pagesTarget) { toast.error("Inserisci ore/pagine obiettivo"); return; }
    setGoals(prev => {
      const next = [...prev.filter(x => !(x.subject === g.subject && x.semester === g.semester)), g];
      toast.success("Obiettivo caricato nella tabella");
      return next;
    });
    setOnboarded(true);
    setForm({ subject: "", hoursTarget: "", pagesTarget: "", semester: "", semesterEnd: todayISO() });
  };

  const removeGoal = (idx) => setGoals(prev => prev.filter((_, i) => i !== idx));

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Sezione Obiettivi</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <LabeledInput label="Materia" value={form.subject} onChange={(e)=>setForm({...form, subject: e.target.value})} placeholder="Es. Matematica" />
            <LabeledInput type="number" label="Ore obiettivo" value={form.hoursTarget} onChange={(e)=>setForm({...form, hoursTarget: e.target.value})} placeholder="Es. 80" />
            <LabeledInput type="number" label="Pagine obiettivo" value={form.pagesTarget} onChange={(e)=>setForm({...form, pagesTarget: e.target.value})} placeholder="Es. 600" />
            <LabeledInput type="number" label="Semestre (numero)" value={form.semester} onChange={(e)=>setForm({...form, semester: e.target.value})} placeholder="Es. 2" />
            <div className="col-span-1 sm:col-span-2">
              <Label>Data fine semestre</Label>
              <div className="flex items-center gap-2">
                <Input type="date" value={form.semesterEnd} onChange={(e)=>setForm({...form, semesterEnd: e.target.value})} />
                <Calendar className="w-4 h-4 text-gray-400"/>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={addGoal}>Carica</Button>
            <Button variant="secondary" onClick={()=>setTab("dashboard")}>Vai al Pannello</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tabella Obiettivi</CardTitle>
        </CardHeader>
        <CardContent>
          {goals.length === 0 ? (
            <p className="text-sm text-gray-600">Nessun obiettivo ancora. Compila il modulo a sinistra e premi <b>Carica</b>.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-gray-600">
                  <tr>
                    <th className="p-2">Materia</th>
                    <th className="p-2">Semestre</th>
                    <th className="p-2">Ore Obiettivo</th>
                    <th className="p-2">Pagine Obiettivo</th>
                    <th className="p-2">Fine Semestre</th>
                    <th className="p-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {goals.sort((a,b)=>a.subject.localeCompare(b.subject)||a.semester-b.semester).map((g, i)=> (
                    <tr key={`${g.subject}-${g.semester}-${i}`} className="border-b">
                      <td className="p-2 font-medium">{g.subject}</td>
                      <td className="p-2">{g.semester}</td>
                      <td className="p-2">{g.hoursTarget}</td>
                      <td className="p-2">{g.pagesTarget}</td>
                      <td className="p-2">{g.semesterEnd}</td>
                      <td className="p-2 text-right"><Button size="sm" variant="destructive" onClick={()=>removeGoal(i)}>Rimuovi</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function LabeledInput({ label, value, onChange, placeholder, type="text" }) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      <Input type={type} value={value} onChange={onChange} placeholder={placeholder} />
    </div>
  );
}

// =====================
// Input Section
// =====================
function InputSection({ logs, setLogs, subjects }) {
  const [form, setForm] = useState({ subject: "", hours: "", pages: "", date: todayISO() });

  const addLog = () => {
    if (!form.subject) { toast.error("Seleziona una materia"); return; }
    const entry = { subject: form.subject, hours: parseNum(form.hours), pages: parseNum(form.pages), date: form.date };
    if (!entry.hours && !entry.pages) { toast.error("Inserisci ore o pagine studiate"); return; }
    setLogs(prev => [entry, ...prev]);
    toast.success("Sessione caricata nel database");
    setForm({ subject: form.subject, hours: "", pages: "", date: todayISO() });
  };

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Inserimento Dati Studio</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Materia</Label>
              <Select value={form.subject} onValueChange={(v)=>setForm({...form, subject: v})}>
                {subjects.length === 0 ? (
                  <SelectItem value={NO_SUBJECTS_VALUE} disabled>--- Nessuna materia definita ---</SelectItem>
                ) : subjects.map(s => (
                  s ? <SelectItem key={s} value={s}>{s}</SelectItem> : null
                ))}
              </Select>
            </div>
            <LabeledInput type="number" label="Ore studiate" value={form.hours} onChange={(e)=>setForm({...form, hours: e.target.value})} placeholder="Es. 2.5" />
            <LabeledInput type="number" label="Pagine studiate" value={form.pages} onChange={(e)=>setForm({...form, pages: e.target.value})} placeholder="Es. 30" />
            <div>
              <Label>Data</Label>
              <Input type="date" value={form.date} onChange={(e)=>setForm({...form, date: e.target.value})} />
            </div>
          </div>
          <Button onClick={addLog}>Carica</Button>
          <p className="text-xs text-gray-600">I dati vengono salvati in locale (localStorage) sul tuo dispositivo.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Ultimi inserimenti</CardTitle>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="text-sm text-gray-600">Ancora nessuna sessione inserita.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-gray-600">
                  <tr>
                    <th className="p-2">Data</th>
                    <th className="p-2">Materia</th>
                    <th className="p-2">Ore</th>
                    <th className="p-2">Pagine</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.slice(0,10).map((l, i)=> (
                    <tr key={i} className="border-b">
                      <td className="p-2">{l.date}</td>
                      <td className="p-2">{l.subject}</td>
                      <td className="p-2">{l.hours}</td>
                      <td className="p-2">{l.pages}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// =====================
// Dashboard
// =====================
function DashboardView({ goals, logs }) {
  const [dashboardView, setDashboardView] = useState("settimana");
  const [selectedWeekId, setSelectedWeekId] = useState(WEEK_ALL_ID);
  const [selectedSemester, setSelectedSemester] = useState(SEM_ALL_ID);

  // Weeks from logs
  const availableWeeks = useMemo(() => {
    const map = new Map();
    logs.forEach(l => {
      if (!l.date) return;
      const wb = weekBounds(l.date);
      const id = `${wb.start}_${wb.end}`;
      if (!map.has(id)) map.set(id, { id, ...wb, label: formatWeekLabel(wb) });
    });
    return Array.from(map.values()).sort((a,b)=> b.start.localeCompare(a.start));
  }, [logs]);

  // Semesters from goals
  const semesters = useMemo(() => {
    const map = new Map();
    goals.forEach(g => {
      if (g && typeof g.semester !== 'undefined') {
        const start = semesterStartFromEnd(g.semesterEnd);
        const end = g.semesterEnd;
        if (!map.has(String(g.semester))) map.set(String(g.semester), { semester: String(g.semester), start, end });
      }
    });
    return Array.from(map.values()).sort((a,b)=> Number(a.semester) - Number(b.semester));
  }, [goals]);

  // subject -> semester
  const subjectToSemester = useMemo(() => {
    const m = new Map();
    goals.forEach(g => { if (g?.subject) m.set(g.subject, String(g.semester)); });
    return m;
  }, [goals]);

  // Filtered logs
  const getFilteredLogs = () => {
    let filtered = logs;
    if (dashboardView === 'settimana') {
      if (selectedWeekId !== WEEK_ALL_ID) {
        const [start, end] = selectedWeekId.split('_');
        filtered = filtered.filter(s => s.date >= start && s.date <= end);
      }
    }
    if (dashboardView === 'semestre') {
      const bySem = new Map(semesters.map(s => [s.semester, s]));
      if (selectedSemester === SEM_ALL_ID) {
        filtered = filtered.filter(s => {
          const sem = subjectToSemester.get(s.subject);
          const meta = sem ? bySem.get(String(sem)) : null;
          if (!meta) return false;
          return s.date >= meta.start && s.date <= meta.end;
        });
      } else {
        const meta = bySem.get(String(selectedSemester));
        if (!meta) return [];
        filtered = filtered.filter(s => {
          const sem = subjectToSemester.get(s.subject);
          return String(sem) === String(selectedSemester) && s.date >= meta.start && s.date <= meta.end;
        });
      }
    }
    return filtered;
  };

  const calculateStats = (materia = null) => {
    const filtered = getFilteredLogs();
    const relevant = materia ? filtered.filter(s => s.subject === materia) : filtered;
    const totalOre = relevant.reduce((sum, s) => sum + (s.hours||0), 0);
    const totalPagine = relevant.reduce((sum, s) => sum + (s.pages||0), 0);
    const pagineAllOra = totalOre > 0 ? (totalPagine / totalOre).toFixed(2) : 0;
    return { totalOre, totalPagine, pagineAllOra };
  };

  const stats = calculateStats();
  const subjects = Array.from(new Set(goals.map(g=> (g.subject||"").trim()).filter(Boolean)));
  const statsByMateria = Object.fromEntries(subjects.map(m => [m, calculateStats(m)]));

  const WeekFilter = () => (
    <div className="flex flex-wrap gap-2 items-center mb-2">
      <span className="text-sm text-gray-600">Settimane:</span>
      <Button size="sm" variant={selectedWeekId===WEEK_ALL_ID ? 'default' : 'outline'} onClick={()=>setSelectedWeekId(WEEK_ALL_ID)}>Tutte</Button>
      {availableWeeks.map(w => (
        <Button key={w.id} size="sm" variant={selectedWeekId===w.id ? 'default' : 'outline'} onClick={()=>setSelectedWeekId(w.id)}>
          {w.label}
        </Button>
      ))}
    </div>
  );

  const SemesterFilter = () => (
    <div className="flex flex-wrap gap-2 items-center mb-2">
      <span className="text-sm text-gray-600">Semestri:</span>
      <Button size="sm" variant={selectedSemester===SEM_ALL_ID ? 'default' : 'outline'} onClick={()=>setSelectedSemester(SEM_ALL_ID)}>Tutti</Button>
      {semesters.map(s => (
        <Button key={s.semester} size="sm" variant={String(selectedSemester)===String(s.semester) ? 'default' : 'outline'} onClick={()=>setSelectedSemester(String(s.semester))}>
          Semestre {s.semester}
        </Button>
      ))}
    </div>
  );

  useEffect(()=>{
    if (dashboardView === 'settimana') setSelectedSemester(SEM_ALL_ID);
    if (dashboardView === 'semestre') setSelectedWeekId(WEEK_ALL_ID);
  }, [dashboardView]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 mb-2">
        {['settimana', 'semestre', 'materia'].map(view => (
          <Button key={view} onClick={() => setDashboardView(view)} variant={dashboardView === view ? 'default' : 'secondary'} className="capitalize">{view}</Button>
        ))}
      </div>

      {dashboardView === 'settimana' && <WeekFilter />}
      {dashboardView === 'semestre' && <SemesterFilter />}

      {dashboardView !== 'materia' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <Card className="text-center"><CardContent className="pt-6"><Clock className="h-8 w-8 text-blue-500 mx-auto mb-2" /><div className="text-2xl font-bold text-blue-600">{stats.totalOre}</div><div className="text-gray-600">Ore Studiate</div></CardContent></Card>
          <Card className="text-center"><CardContent className="pt-6"><FileText className="h-8 w-8 text-green-500 mx-auto mb-2" /><div className="text-2xl font-bold text-green-600">{stats.totalPagine}</div><div className="text-gray-600">Pagine Studiate</div></CardContent></Card>
          <Card className="text-center"><CardContent className="pt-6"><BarChart3 className="h-8 w-8 text-orange-500 mx-auto mb-2" /><div className="text-2xl font-bold text-orange-600">{stats.pagineAllOra}</div><div className="text-gray-600">Pagine/Ora</div></CardContent></Card>
        </div>
      )}

      {dashboardView === 'materia' && (
        <div className="space-y-4">
          {subjects.map(m => (
            <Card key={m} className="p-6">
              <h4 className="text-lg font-bold mb-4">{m}</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="text-center"><div className="text-xl font-bold text-blue-600">{statsByMateria[m]?.totalOre || 0}</div><div className="text-sm text-gray-600">Ore Studiate</div></div>
                <div className="text-center"><div className="text-xl font-bold text-green-600">{statsByMateria[m]?.totalPagine || 0}</div><div className="text-sm text-gray-600">Pagine Studiate</div></div>
                <div className="text-center"><div className="text-xl font-bold text-orange-600">{statsByMateria[m]?.pagineAllOra || 0}</div><div className="text-sm text-gray-600">Pagine/Ora</div></div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// =====================
// Monitoring
// =====================
function MonitoringView({ goals, logs }) {
  const calculateDeviations = (materia) => {
    const objective = goals.find(o => o.subject === materia);
    if (!objective) return null;
    const now = new Date();
    const endDate = new Date(objective.semesterEnd);
    const giorniRimanenti = Math.ceil((endDate - now) / (1000 * 60 * 60 * 24));
    const sessionsByMateria = logs.filter(s => s.subject === materia);
    const pagineStudiate = sessionsByMateria.reduce((sum, s) => sum + (s.pages||0), 0);
    const pagineRimanenti = (objective.pagesTarget||0) - pagineStudiate;
    return {
      giorniRimanenti: Math.max(0, giorniRimanenti),
      pagineRimanenti: Math.max(0, pagineRimanenti),
      objective
    };
  };

  const subjects = Array.from(new Set(goals.map(g=> (g.subject||"").trim()).filter(Boolean)));

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        {subjects.map((m) => {
          const deviation = calculateDeviations(m);
          if (!deviation) return null;
          const progressPercentage = ((deviation.objective.pagesTarget - deviation.pagineRimanenti) / (deviation.objective.pagesTarget||1) * 100).toFixed(1);
          return (
            <Card key={m} className="p-6">
              <h4 className="text-lg font-bold mb-4">{m}</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-gray-50 p-4 rounded-lg">
                  <div className="flex items-center mb-2"><Calendar className="h-5 w-5 text-blue-500 mr-2" /><span className="font-medium">Tempo Rimanente</span></div>
                  <div className="text-2xl font-bold text-blue-600">{deviation.giorniRimanenti} giorni</div>
                  <div className="text-sm text-gray-600">Fino al {new Date(deviation.objective.semesterEnd).toLocaleDateString()}</div>
                </div>
                <div className="bg-gray-50 p-4 rounded-lg">
                  <div className="flex items-center mb-2"><FileText className="h-5 w-5 text-green-500 mr-2" /><span className="font-medium">Pagine Rimanenti</span></div>
                  <div className="text-2xl font-bold text-green-600">{deviation.pagineRimanenti}</div>
                  <div className="text-sm text-gray-600">su {deviation.objective.pagesTarget} totali</div>
                </div>
              </div>
              <div className="mt-4">
                <div className="flex justify-between items-center mb-2"><span className="text-sm font-medium">Progresso</span><span className="text-sm text-gray-600">{progressPercentage}%</span></div>
                <div className="w-full bg-gray-200 rounded-full h-2"><div className="bg-blue-500 h-2 rounded-full transition-all duration-300" style={{ width: `${Math.min(100, progressPercentage)}%` }} /></div>
              </div>
              {deviation.pagineRimanenti > 0 && deviation.giorniRimanenti > 0 && (
                <div className="mt-4 bg-yellow-50 border border-yellow-200 rounded-lg p-3"><div className="text-sm"><strong>Ritmo necessario:</strong> {(deviation.pagineRimanenti / deviation.giorniRimanenti).toFixed(1)} pagine/giorno</div></div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}