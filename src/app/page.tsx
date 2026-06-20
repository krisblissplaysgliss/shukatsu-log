"use client";

import { useEffect, useMemo, useState } from "react";

type Company = {
  id: number;
  name: string;
  industry: string;
  businessDetail: string;
  position: string;
  employmentType: string;
  applicationRoute: string;
  esDate: string;
  esDeadline: string;
  aptitudeTest: string;
  firstInterview: string;
  secondInterview: string;
  thirdInterview: string;
  fourthInterview: string;
  finalInterview: string;
  finalResult: string;
  jobPossible: string;
  memo: string;
  tags: string[];
};

type CalendarEvent = {
  id: string;
  companyId: number;
  companyName: string;
  type: string;
  date: string;
};

const STORAGE_KEY = "shukatsu-log-companies";

const emptyForm: Omit<Company, "id"> = {
  name: "",
  industry: "",
  businessDetail: "",
  position: "",
  employmentType: "",
  applicationRoute: "",
  esDate: "",
  esDeadline: "",
  aptitudeTest: "",
  firstInterview: "",
  secondInterview: "",
  thirdInterview: "",
  fourthInterview: "",
  finalInterview: "",
  finalResult: "",
  jobPossible: "",
  memo: "",
  tags: [],
};

const activeButton =
  "rounded-full bg-[#8E5A64] px-4 py-2 text-sm text-white";

const inactiveButton =
  "rounded-full border border-[#E5D3D6] px-4 py-2 text-sm text-[#8E5A64]";

function normalizeDateToSlash(value: string): string {
  const v = String(value || "").trim();
  if (!v) return "";
  if (v === "無") return "";

  // 2026年6月18日 → 2026/06/18
  const match = v.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
  if (match) {
    return `${match[1]}/${String(Number(match[2])).padStart(2, "0")}/${String(Number(match[3])).padStart(2, "0")}`;
  }

  // 2026/6/18 → 2026/06/18
  const slash = v.match(/(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (slash) {
    return `${slash[1]}/${String(Number(slash[2])).padStart(2, "0")}/${String(Number(slash[3])).padStart(2, "0")}`;
  }

  return v;
}

function isWithinNextDays(dateString: string, days: number): boolean {
  const normalized = normalizeDateToSlash(dateString);
  if (!normalized) return false;

  const match = normalized.match(/(\d{4})\/(\d{2})\/(\d{2})/);
  if (!match) return false;

  const eventDate = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  eventDate.setHours(0, 0, 0, 0);

  const diffTime = eventDate.getTime() - today.getTime();
  const diffDays = diffTime / (1000 * 60 * 60 * 24);

  return diffDays >= 0 && diffDays <= days;
}

function getSelectionStatus(company: Company) {
  if (company.jobPossible === "辞退" || company.finalResult === "辞退") {
    return "辞退";
  }
  if (company.finalResult === "合" || company.finalResult === "可" || company.jobPossible === "可") {
    return "合格";
  }
  if (company.finalResult === "否" || company.jobPossible === "否") {
    return "不合格";
  }
  return "選考中";
}

function getDerivedTags(company: Company) {
  const tags = [getSelectionStatus(company)];

  if (company.finalResult === "合" || company.finalResult === "可") {
    tags.push("最終合格");
  }
  if (company.finalResult === "否") {
    tags.push("最終不合格");
  }
  if (company.jobPossible === "可") {
    tags.push("就職可");
  }
  if (company.jobPossible === "否") {
    tags.push("就職否");
  }

  return unique(tags);
}

function getResultStyle(company: Company) {
  if (company.jobPossible === "辞退" || company.finalResult === "辞退") {
    return {
      border: "border-[#BDBDBD]",
      bg: "bg-[#F5F5F5]",
      badge: "bg-[#757575]",
      badgeText: "text-white",
    };
  }
  if (company.finalResult === "合" || company.finalResult === "可" || company.jobPossible === "可") {
    return {
      border: "border-[#2E7D32]",
      bg: "bg-[#E8F5E9]",
      badge: "bg-[#388E3C]",
      badgeText: "text-white",
    };
  }
  if (company.finalResult === "否" || company.jobPossible === "否") {
    return {
      border: "border-[#D32F2F]",
      bg: "bg-[#FFEBEE]",
      badge: "bg-[#C62828]",
      badgeText: "text-white",
    };
  }
  return {
    border: "border-[#BDBDBD]",
    bg: "bg-[#F5F5F5]",
    badge: "bg-[#9E9E9E]",
    badgeText: "text-white",
  };
}

export default function Home() {
  const [activeTab, setActiveTab] = useState("企業一覧");
  const [companies, setCompanies] = useState<Company[]>(() => {
    if (typeof window === "undefined") return [];

    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [isEditing, setIsEditing] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [form, setForm] = useState<Omit<Company, "id">>(emptyForm);
  const [tagInput, setTagInput] = useState("");

  const [keyword, setKeyword] = useState("");
  const [industryFilter, setIndustryFilter] = useState("すべて");
  const [employmentFilter, setEmploymentFilter] = useState("すべて");
  const [routeFilter, setRouteFilter] = useState("すべて");
  const [tagFilter, setTagFilter] = useState("すべて");

  const [calendarMode, setCalendarMode] = useState<"month" | "week">("month");
  const [currentDate, setCurrentDate] = useState(new Date());
  const [showDetailedInterviews, setShowDetailedInterviews] = useState(false);
  const [selectedCalendarDay, setSelectedCalendarDay] = useState<Date | null>(null);
  const [kanbanPages, setKanbanPages] = useState<Record<string, number>>({});

  const tabs = ["ホーム", "企業一覧", "カレンダー", "カンバン", "統計"];

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(companies));
  }, [companies]);

  const industries = useMemo(
    () => unique(companies.map((c) => c.industry)),
    [companies]
  );

  const employments = useMemo(
    () => unique(companies.map((c) => c.employmentType)),
    [companies]
  );

  const routes = useMemo(
    () => unique(companies.map((c) => c.applicationRoute)),
    [companies]
  );

  const allTags = useMemo(
    () => unique(companies.flatMap((c) => [...c.tags, ...getDerivedTags(c)])),
    [companies]
  );

  const filteredCompanies = companies.filter((c) => {
    const industryMatch =
      industryFilter === "すべて" || c.industry === industryFilter;
    const employmentMatch =
      employmentFilter === "すべて" || c.employmentType === employmentFilter;
    const routeMatch =
      routeFilter === "すべて" || c.applicationRoute === routeFilter;
    const companyTags = [...c.tags, ...getDerivedTags(c)];
    const tagMatch = tagFilter === "すべて" || companyTags.includes(tagFilter);

    const keywordMatch =
      keyword.trim() === "" ||
      [
        c.name,
        c.industry,
        c.businessDetail,
        c.position,
        c.employmentType,
        c.applicationRoute,
        c.esDate,
        c.aptitudeTest,
        c.firstInterview,
        c.secondInterview,
        c.thirdInterview,
        c.finalInterview,
        c.finalResult,
        c.jobPossible,
        c.memo,
        ...companyTags,
      ]
        .join(" ")
        .toLowerCase()
        .includes(keyword.toLowerCase());

    return industryMatch && employmentMatch && routeMatch && tagMatch && keywordMatch;
  });

  const stats = {
    total: companies.length,
    offer: companies.filter((c) => c.finalResult === "合" || c.jobPossible === "合").length,
    rejected: companies.filter((c) => c.finalResult === "否" || c.jobPossible === "否").length,
    active: companies.filter(
      (c) => c.finalResult !== "否" && c.jobPossible !== "否" && c.jobPossible !== "辞退"
    ).length,
  };

  const calendarEvents = useMemo<CalendarEvent[]>(() => {
    return companies.flatMap((c) => {
      const events = [
        { type: "ES締切", date: c.esDeadline },
        { type: "ES提出", date: c.esDate },
        { type: "適性検査", date: c.aptitudeTest },
        { type: "1次面接", date: c.firstInterview },
        { type: "2次面接", date: c.secondInterview },
        { type: "3次面接", date: c.thirdInterview },
        { type: "4次面接", date: c.fourthInterview },
        { type: "最終面接", date: c.finalInterview },
      ];

      return events
        .filter((event) => cleanDate(event.date))
        .map((event) => ({
          id: `${c.id}-${event.type}-${event.date}`,
          companyId: c.id,
          companyName: c.name,
          type: event.type,
          date: normalizeDate(event.date),
        }));
    });
  }, [companies]);

  const upcomingEsDeadlines = useMemo(() => {
    return companies
      .filter((c) => isWithinNextDays(c.esDeadline, 7))
      .sort((a, b) => {
        const aDate = normalizeDateToSlash(a.esDeadline);
        const bDate = normalizeDateToSlash(b.esDeadline);
        return aDate.localeCompare(bDate);
      });
  }, [companies]);

  const upcomingInterviews = useMemo(() => {
    const upcoming: (Company & { eventType: string; eventDate: string })[] = [];
    companies.forEach((c) => {
      if (isWithinNextDays(c.aptitudeTest, 7))
        upcoming.push({ ...c, eventType: "適性検査", eventDate: c.aptitudeTest });
      if (isWithinNextDays(c.firstInterview, 7))
        upcoming.push({ ...c, eventType: "1次面接", eventDate: c.firstInterview });
      if (isWithinNextDays(c.secondInterview, 7))
        upcoming.push({ ...c, eventType: "2次面接", eventDate: c.secondInterview });
      if (isWithinNextDays(c.thirdInterview, 7))
        upcoming.push({ ...c, eventType: "3次面接", eventDate: c.thirdInterview });
      if (isWithinNextDays(c.finalInterview, 7))
        upcoming.push({ ...c, eventType: "最終面接", eventDate: c.finalInterview });
    });
    return upcoming.sort((a, b) => normalizeDateToSlash(a.eventDate).localeCompare(normalizeDateToSlash(b.eventDate)));
  }, [companies]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthDays = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const days: (Date | null)[] = [];

    for (let i = 0; i < firstDay.getDay(); i++) days.push(null);
    for (let d = 1; d <= lastDay.getDate(); d++) days.push(new Date(year, month, d));

    return days;
  }, [year, month]);

  const weekDays = useMemo(() => {
    const base = new Date(currentDate);
    const day = base.getDay();
    const sunday = new Date(base);
    sunday.setDate(base.getDate() - day);

    return Array.from({ length: 7 }, (_, i) => {
      const date = new Date(sunday);
      date.setDate(sunday.getDate() + i);
      return date;
    });
  }, [currentDate]);

  function eventsForDate(date: Date) {
    return calendarEvents.filter((event) => event.date === formatDate(date));
  }

  function openNewForm() {
    setSelectedCompany(null);
    setForm(emptyForm);
    setTagInput("");
    setIsEditing(true);
  }

  function openEditForm(company: Company) {
    setSelectedCompany(company);
    setForm({
      name: company.name || "",
      industry: company.industry || "",
      businessDetail: company.businessDetail || "",
      position: company.position || "",
      employmentType: company.employmentType || "",
      applicationRoute: company.applicationRoute || "",
      esDate: company.esDate || "",
      esDeadline: company.esDeadline || "",
      aptitudeTest: company.aptitudeTest || "",
      firstInterview: company.firstInterview || "",
      secondInterview: company.secondInterview || "",
      thirdInterview: company.thirdInterview || "",
      fourthInterview: company.fourthInterview || "",
      finalInterview: company.finalInterview || "",
      finalResult: company.finalResult || "",
      jobPossible: company.jobPossible || "",
      memo: company.memo || "",
      tags: company.tags || [],
    });
    setTagInput("");
    setIsEditing(true);
  }

  function saveCompany() {
    if (!form.name.trim()) {
      alert("企業名を入力してね");
      return;
    }

    const normalizedForm = {
      ...form,
      esDate: normalizeDateToSlash(form.esDate),
      esDeadline: normalizeDateToSlash(form.esDeadline),
      aptitudeTest: normalizeDateToSlash(form.aptitudeTest),
      firstInterview: normalizeDateToSlash(form.firstInterview),
      secondInterview: normalizeDateToSlash(form.secondInterview),
      thirdInterview: normalizeDateToSlash(form.thirdInterview),
      fourthInterview: normalizeDateToSlash(form.fourthInterview),
      finalInterview: normalizeDateToSlash(form.finalInterview),
      jobPossible: form.finalResult === "可" ? form.jobPossible : "",
    };

    const tags = unique([
      ...normalizedForm.tags,
      normalizedForm.industry,
      normalizedForm.employmentType,
      normalizedForm.applicationRoute,
    ]);

    if (selectedCompany) {
      setCompanies((prev) =>
        prev.map((c) =>
          c.id === selectedCompany.id ? { ...c, ...normalizedForm, tags } : c
        )
      );
    } else {
      setCompanies((prev) => [{ id: Date.now(), ...normalizedForm, tags }, ...prev]);
    }

    setIsEditing(false);
    setSelectedCompany(null);
    setForm(emptyForm);
  }

  function deleteCompany(id: number) {
    if (!confirm("この企業を削除しますか？")) return;
    setCompanies((prev) => prev.filter((c) => c.id !== id));
    setIsEditing(false);
  }

  function deleteAllData() {
    if (!confirm("すべての企業データを削除しますか？")) return;
    setCompanies([]);
    localStorage.removeItem(STORAGE_KEY);
  }

  function addTag() {
    const cleaned = tagInput.replace("#", "").trim();
    if (!cleaned) return;
    setForm((prev) => ({ ...prev, tags: unique([...prev.tags, cleaned]) }));
    setTagInput("");
  }

  function removeTag(tag: string) {
    setForm((prev) => ({ ...prev, tags: prev.tags.filter((t) => t !== tag) }));
  }

  function importCSV(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
      const text = String(reader.result);
      const rows = parseCSV(text);

      const headerIndex = rows.findIndex(
        (row) => row.includes("企業名") && row.includes("業界")
      );

      if (headerIndex === -1) {
        alert("ヘッダー行が見つかりませんでした。企業名・業界の列があるCSVを使ってください。");
        return;
      }

      const headers = rows[headerIndex].map((h) => h.trim());
      const dataRows = rows.slice(headerIndex + 1);

      const get = (row: string[], headerName: string) => {
        const index = headers.indexOf(headerName);
        return index >= 0 ? String(row[index] || "").trim() : "";
      };

      const imported: Company[] = dataRows
        .filter((row) => get(row, "企業名"))
        .map((row, index) => {
          const industry = get(row, "業界");
          const employmentType = get(row, "雇用形態");
          const applicationRoute = get(row, "応募経路");

          const esDeadlineHeader = headers.some((h) => h === "ES締切") ? "ES締切" : headers.some((h) => h === "ES締切日") ? "ES締切日" : "";
          const fourthInterviewHeader = headers.some((h) => h === "4次面接") ? "4次面接" : "";
          const finalInterviewHeader = headers.some((h) => h === "最終面接") ? "最終面接" : "";

          return {
            id: Date.now() + index,
            name: get(row, "企業名"),
            industry,
            businessDetail: get(row, "事業詳細"),
            position: get(row, "ポジション"),
            employmentType,
            applicationRoute,
            esDate: normalizeDateToSlash(cleanImportedValue(get(row, "ES提出"))),
            esDeadline: normalizeDateToSlash(cleanImportedValue(esDeadlineHeader ? get(row, esDeadlineHeader) : "")),
            aptitudeTest: normalizeDateToSlash(cleanImportedValue(get(row, "適性検査"))),
            firstInterview: normalizeDateToSlash(cleanImportedValue(get(row, "1次面接"))),
            secondInterview: normalizeDateToSlash(cleanImportedValue(get(row, "2次面接"))),
            thirdInterview: normalizeDateToSlash(cleanImportedValue(get(row, "3次面接"))),
            fourthInterview: normalizeDateToSlash(cleanImportedValue(fourthInterviewHeader ? get(row, fourthInterviewHeader) : "")),
            finalInterview: normalizeDateToSlash(cleanImportedValue(finalInterviewHeader ? get(row, finalInterviewHeader) : "")),
            finalResult: cleanImportedValue(get(row, "最終結果")),
            jobPossible: cleanImportedValue(get(row, "就職可否")),
            memo: "",
            tags: unique([industry, employmentType, applicationRoute]),
          };
        });

      setCompanies((prev) => [...imported, ...prev]);
      alert(`${imported.length}件インポートしました`);
    };

    reader.readAsText(file);
    e.target.value = "";
  }

  function exportCSV() {
    const header = [
      "企業名",
      "業界",
      "事業詳細",
      "ポジション",
      "雇用形態",
      "応募経路",
      "ES提出",
      "ES締切",
      "適性検査",
      "1次面接",
      "2次面接",
      "3次面接",
      "4次面接",
      "最終面接",
      "最終結果",
      "就職可否",
      "メモ",
      "タグ",
    ];

    const rows = companies.map((c) => [
      c.name,
      c.industry,
      c.businessDetail,
      c.position,
      c.employmentType,
      c.applicationRoute,
      c.esDate,
      c.esDeadline,
      c.aptitudeTest,
      c.firstInterview,
      c.secondInterview,
      c.thirdInterview,
      c.fourthInterview,
      c.finalInterview,
      c.finalResult,
      c.jobPossible,
      c.memo,
      c.tags.join("|"),
    ]);

    const csv = [header, ...rows]
      .map((row) => row.map(csvEscape).join(","))
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "shukatsu-log.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="min-h-screen bg-[#F8F1F2] text-[#3B2B2F]">
      <div className="mx-auto flex min-h-screen max-w-7xl">
        <aside className="hidden min-w-[16rem] w-64 border-r border-[#E5D3D6] bg-[#FFFDF9] p-6 md:block">
          <div className="mb-10">
            <h1 className="text-3xl font-bold text-[#8E5A64]">就活ログ</h1>
            <p className="mt-2 text-sm text-[#7A666B]">就活の足跡を残す。</p>
          </div>

          <nav className="space-y-3 text-sm">
            {tabs.map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`w-full whitespace-nowrap rounded-full px-4 py-2 text-left transition ${
                  activeTab === tab
                    ? "bg-[#F8F1F2] font-semibold text-[#8E5A64]"
                    : "text-[#7A666B] hover:bg-[#F8F1F2]"
                }`}
              >
                {tab}
              </button>
            ))}
          </nav>
        </aside>

        <section className="flex-1 p-6 md:p-10">
          <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm text-[#B37A84]">Job Hunting Archive</p>
              <h2 className="mt-2 text-4xl font-bold text-[#8E5A64]">{activeTab}</h2>
              <p className="mt-3 text-[#7A666B]">
                面接も、ESも、不合格も、全部ここに残していく。
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <label className="cursor-pointer rounded-full border border-[#E5D3D6] bg-[#FFFDF9] px-5 py-3 text-sm text-[#8E5A64]">
                CSVインポート
                <input type="file" accept=".csv" onChange={importCSV} className="hidden" />
              </label>
              <button onClick={exportCSV} className="rounded-full border border-[#E5D3D6] bg-[#FFFDF9] px-5 py-3 text-sm text-[#8E5A64]">
                CSVエクスポート
              </button>
              <button onClick={deleteAllData} className="rounded-full border border-[#E5D3D6] bg-[#FFFDF9] px-5 py-3 text-sm text-[#8E5A64]">
                全データ削除
              </button>
              <button onClick={openNewForm} className="rounded-full bg-[#8E5A64] px-5 py-3 text-sm font-semibold text-white shadow-sm">
                ＋企業を追加
              </button>
            </div>
          </header>

          {activeTab === "ホーム" && (
            <>
              <div className="grid gap-4 md:grid-cols-4">
                <StatCard label="総応募数" value={stats.total} />
                <StatCard label="進行中" value={stats.active} />
                <StatCard label="内定候補" value={stats.offer} />
                <StatCard label="不合格" value={stats.rejected} />
              </div>

              {upcomingEsDeadlines.length > 0 && (
                <section className="mt-8 rounded-3xl border border-[#E5D3D6] bg-[#FFFDF9] p-6">
                  <h3 className="text-xl font-bold text-[#8E5A64]">📋 ES締切が近い企業</h3>
                  <CompanyGrid companies={upcomingEsDeadlines} onEdit={openEditForm} onDelete={deleteCompany} />
                </section>
              )}

              {upcomingInterviews.length > 0 && (
                <section className="mt-8 rounded-3xl border border-[#E5D3D6] bg-[#FFFDF9] p-6">
                  <h3 className="text-xl font-bold text-[#8E5A64]">📅 今週の選考予定</h3>
                  <div className="mt-4 space-y-3">
                    {upcomingInterviews.map((item) => (
                      <div key={`${item.id}-${item.eventType}`} className="rounded-2xl border border-[#E5D3D6] bg-[#FFFDF9] p-4">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="text-sm font-bold text-[#8E5A64]">{item.name}</p>
                            <p className="mt-1 text-sm text-[#7A666B]">{item.eventType}</p>
                            <p className="mt-1 text-xs text-[#B37A84]">{normalizeDateToSlash(item.eventDate)}</p>
                          </div>
                          <button onClick={() => openEditForm(item)} className="rounded-full bg-[#8E5A64] px-3 py-1 text-xs font-semibold text-white">
                            編集
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {activeTab === "企業一覧" && (
            <>
              <div className="mb-6 grid gap-3 md:grid-cols-5">
                <input value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="検索" className="rounded-full border border-[#E5D3D6] bg-[#FFFDF9] px-4 py-2 text-sm" />
                <FilterSelect value={industryFilter} setValue={setIndustryFilter} label="業界" options={industries} />
                <FilterSelect value={employmentFilter} setValue={setEmploymentFilter} label="雇用形態" options={employments} />
                <FilterSelect value={routeFilter} setValue={setRouteFilter} label="応募経路" options={routes} />
                <FilterSelect value={tagFilter} setValue={setTagFilter} label="タグ" options={allTags} prefix="#" />
              </div>

              <CompanyGrid companies={filteredCompanies} onEdit={openEditForm} onDelete={deleteCompany} />
            </>
          )}

          {activeTab === "カレンダー" && (
            <CalendarView
              year={year}
              month={month}
              calendarMode={calendarMode}
              setCalendarMode={setCalendarMode}
              currentDate={currentDate}
              setCurrentDate={setCurrentDate}
              monthDays={monthDays}
              weekDays={weekDays}
              eventsForDate={eventsForDate}
              onEdit={openEditForm}
              selectedCalendarDay={selectedCalendarDay}
              setSelectedCalendarDay={setSelectedCalendarDay}
              calendarEvents={calendarEvents}
              companies={companies}
            />
          )}

          {activeTab === "カンバン" && <Kanban companies={companies} onEdit={openEditForm} kanbanPages={kanbanPages} setKanbanPages={setKanbanPages} />}

          {activeTab === "統計" && (
            <div className="grid gap-4 md:grid-cols-4">
              <StatCard label="総応募数" value={stats.total} />
              <StatCard label="進行中" value={stats.active} />
              <StatCard label="内定候補" value={stats.offer} />
              <StatCard label="不合格" value={stats.rejected} />
            </div>
          )}
        </section>
      </div>

      {isEditing && (
        <CompanyModal
          form={form}
          setForm={setForm}
          selectedCompany={selectedCompany}
          tagInput={tagInput}
          setTagInput={setTagInput}
          addTag={addTag}
          removeTag={removeTag}
          saveCompany={saveCompany}
          close={() => setIsEditing(false)}
          deleteCompany={deleteCompany}
          showDetailedInterviews={showDetailedInterviews}
          setShowDetailedInterviews={setShowDetailedInterviews}
        />
      )}
    </main>
  );
}

function CalendarView({
  year,
  month,
  calendarMode,
  setCalendarMode,
  currentDate,
  setCurrentDate,
  monthDays,
  weekDays,
  eventsForDate,
  onEdit,
  selectedCalendarDay,
  setSelectedCalendarDay,
  calendarEvents,
  companies,
}: {
  year: number;
  month: number;
  calendarMode: "month" | "week";
  setCalendarMode: (mode: "month" | "week") => void;
  currentDate: Date;
  setCurrentDate: (date: Date) => void;
  monthDays: (Date | null)[];
  weekDays: Date[];
  eventsForDate: (date: Date) => CalendarEvent[];
  onEdit: (company: Company) => void;
  selectedCalendarDay: Date | null;
  setSelectedCalendarDay: (date: Date | null) => void;
  calendarEvents: CalendarEvent[];
  companies: Company[];
}) {
  return (
    <div className="rounded-3xl border border-[#E5D3D6] bg-[#FFFDF9] p-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xl font-bold text-[#8E5A64]">
          {year}年{month + 1}月
        </h3>

        <div className="flex flex-wrap gap-2">
          <button onClick={() => setCalendarMode("month")} className={calendarMode === "month" ? activeButton : inactiveButton}>月表示</button>
          <button onClick={() => setCalendarMode("week")} className={calendarMode === "week" ? activeButton : inactiveButton}>週表示</button>
          <button
            onClick={() =>
              setCurrentDate(
                calendarMode === "month"
                  ? new Date(year, month - 1, 1)
                  : new Date(year, month, currentDate.getDate() - 7)
              )
            }
            className={inactiveButton}
          >
            前へ
          </button>
          <button
            onClick={() =>
              setCurrentDate(
                calendarMode === "month"
                  ? new Date(year, month + 1, 1)
                  : new Date(year, month, currentDate.getDate() + 7)
              )
            }
            className={inactiveButton}
          >
            次へ
          </button>
        </div>
      </div>

      {calendarMode === "month" && (
        <div className="grid grid-cols-7 gap-2">
          {["日", "月", "火", "水", "木", "金", "土"].map((day) => (
            <div key={day} className="text-center text-sm font-bold text-[#8E5A64]">{day}</div>
          ))}

          {monthDays.map((date, index) => {
            const events = date ? eventsForDate(date) : [];

            return (
              <div
                key={index}
                onClick={() => date && setSelectedCalendarDay(date)}
                className="min-h-28 cursor-pointer rounded-2xl border border-[#E5D3D6] bg-[#FFFDF9] p-2 hover:bg-[#F5F5F5]"
              >
                {date && (
                  <>
                    <p className="text-sm font-bold text-[#8E5A64]">{date.getDate()}</p>
                    <div className="mt-2 space-y-1">
                      {events.slice(0, 3).map((event) => (
                        <div key={event.id} className="rounded-xl bg-[#F8F1F2] px-2 py-1 text-xs">
                          <p className="font-semibold text-[#8E5A64]">{event.type}</p>
                          <p className="truncate">{event.companyName}</p>
                        </div>
                      ))}
                      {events.length > 3 && (
                        <p
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedCalendarDay(date);
                          }}
                          className="cursor-pointer text-xs font-semibold text-[#8E5A64]"
                        >
                          ＋{events.length - 3}件
                        </p>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {calendarMode === "week" && (
        <div className="grid gap-3 md:grid-cols-7">
          {weekDays.map((date) => {
            const events = eventsForDate(date);
            return (
              <div key={date.toISOString()} className="min-h-64 rounded-2xl border border-[#E5D3D6] bg-[#FFFDF9] p-3">
                <p className="font-bold text-[#8E5A64]">{date.getMonth() + 1}/{date.getDate()}</p>
                <p className="text-xs text-[#7A666B]">{["日", "月", "火", "水", "木", "金", "土"][date.getDay()]}曜日</p>
                <div className="mt-3 space-y-2">
                  {events.length === 0 && <p className="text-xs text-[#7A666B]">予定なし</p>}
                  {events.map((event) => {
                    const company = companies.find((c) => c.id === event.companyId);
                    return (
                      <div key={event.id} className="flex items-start justify-between gap-2 rounded-xl bg-[#F8F1F2] p-2 text-xs">
                        <div>
                          <p className="font-bold text-[#8E5A64]">{event.type}</p>
                          <p className="mt-1 text-[#7A666B]">{event.companyName}</p>
                        </div>
                        {company && (
                          <button
                            onClick={() => onEdit(company)}
                            className="rounded-full bg-[#8E5A64] px-2 py-1 text-xs font-semibold text-white whitespace-nowrap"
                          >
                            編集
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedCalendarDay && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/30 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-[#FFFDF9] p-6 shadow-xl">
            <div className="mb-6 flex items-center justify-between">
              <h3 className="text-2xl font-bold text-[#8E5A64]">
                {selectedCalendarDay.getMonth() + 1}月{selectedCalendarDay.getDate()}日の予定
              </h3>
              <button onClick={() => setSelectedCalendarDay(null)} className="text-2xl">✕</button>
            </div>

            {(() => {
              const selectedDate = formatDate(selectedCalendarDay);
              const dayEvents = calendarEvents.filter((e) => e.date === selectedDate);
              if (dayEvents.length === 0) {
                return <p className="text-center text-[#7A666B]">この日の予定はありません</p>;
              }
              return (
                <div className="space-y-3">
                  {dayEvents.map((event) => {
                    const company = companies.find((c) => c.id === event.companyId);
                    return (
                      <div key={event.id} className="flex items-center justify-between rounded-2xl border border-[#E5D3D6] bg-[#F8F1F2] p-4">
                        <div>
                          <p className="font-bold text-[#3B2B2F]">{event.companyName}</p>
                          <p className="mt-1 text-sm text-[#8E5A64]">{event.type}</p>
                        </div>
                        {company && (
                          <button
                            onClick={() => {
                              onEdit(company);
                              setSelectedCalendarDay(null);
                            }}
                            className="rounded-full bg-[#8E5A64] px-4 py-2 text-xs font-semibold text-white"
                          >
                            編集
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}

function CompanyModal({
  form,
  setForm,
  selectedCompany,
  tagInput,
  setTagInput,
  addTag,
  removeTag,
  saveCompany,
  close,
  deleteCompany,
  showDetailedInterviews,
  setShowDetailedInterviews,
}: {
  form: Omit<Company, "id">;
  setForm: (form: Omit<Company, "id">) => void;
  selectedCompany: Company | null;
  tagInput: string;
  setTagInput: (value: string) => void;
  addTag: () => void;
  removeTag: (tag: string) => void;
  saveCompany: () => void;
  close: () => void;
  deleteCompany: (id: number) => void;
  showDetailedInterviews: boolean;
  setShowDetailedInterviews: (show: boolean) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-[#FFFDF9] p-6 shadow-xl">
        <div className="mb-6 flex items-center justify-between">
          <h3 className="text-2xl font-bold text-[#8E5A64]">{selectedCompany ? "企業を編集" : "企業を追加"}</h3>
          <button onClick={close}>✕</button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Input label="企業名" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
          <Input label="雇用形態" value={form.employmentType} onChange={(v) => setForm({ ...form, employmentType: v })} />
          <Input label="業界" value={form.industry} onChange={(v) => setForm({ ...form, industry: v })} />
          <Input label="ポジション" value={form.position} onChange={(v) => setForm({ ...form, position: v })} />
          <Input label="応募経路" value={form.applicationRoute} onChange={(v) => setForm({ ...form, applicationRoute: v })} />
          <Input label="事業詳細" value={form.businessDetail} onChange={(v) => setForm({ ...form, businessDetail: v })} />
          <Input label="ES提出" value={form.esDate} onChange={(v) => setForm({ ...form, esDate: v })} />
          <Input label="ES締切" value={form.esDeadline} onChange={(v) => setForm({ ...form, esDeadline: v })} />
          <Input label="適性検査" value={form.aptitudeTest} onChange={(v) => setForm({ ...form, aptitudeTest: v })} />
          <Input label="1次面接" value={form.firstInterview} onChange={(v) => setForm({ ...form, firstInterview: v })} />
        </div>

        <div className="mt-4">
          <button
            type="button"
            onClick={() => setShowDetailedInterviews(!showDetailedInterviews)}
            className="mb-4 text-sm font-semibold text-[#8E5A64]"
          >
            {showDetailedInterviews ? "▼" : "▶"} 追加の面接日程を表示
          </button>
          {showDetailedInterviews && (
            <div className="grid gap-4 md:grid-cols-2">
              <Input label="2次面接" value={form.secondInterview} onChange={(v) => setForm({ ...form, secondInterview: v })} />
              <Input label="3次面接" value={form.thirdInterview} onChange={(v) => setForm({ ...form, thirdInterview: v })} />
              <Input label="4次面接" value={form.fourthInterview} onChange={(v) => setForm({ ...form, fourthInterview: v })} />
              <Input label="最終面接" value={form.finalInterview} onChange={(v) => setForm({ ...form, finalInterview: v })} />
            </div>
          )}
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="text-sm">
            <span className="mb-1 block text-[#7A666B]">最終結果</span>
            <select value={form.finalResult} onChange={(e) => setForm({ ...form, finalResult: e.target.value, jobPossible: e.target.value === "可" ? form.jobPossible : "" })} className="w-full rounded-2xl border border-[#E5D3D6] bg-white px-4 py-3 outline-none">
              <option value="">未定</option>
              <option value="可">可</option>
              <option value="否">否</option>
              <option value="辞退">辞退</option>
            </select>
          </label>
          {form.finalResult === "可" && (
            <label className="text-sm">
              <span className="mb-1 block text-[#7A666B]">就職可否</span>
              <select value={form.jobPossible} onChange={(e) => setForm({ ...form, jobPossible: e.target.value })} className="w-full rounded-2xl border border-[#E5D3D6] bg-white px-4 py-3 outline-none">
                <option value="">未定</option>
                <option value="可">可</option>
                <option value="否">否</option>
                <option value="辞退">辞退</option>
              </select>
            </label>
          )}
        </div>

        <label className="mt-4 block text-sm">
          <span className="mb-1 block text-[#7A666B]">メモ</span>
          <textarea value={form.memo} onChange={(e) => setForm({ ...form, memo: e.target.value })} className="min-h-20 w-full rounded-2xl border border-[#E5D3D6] bg-white px-4 py-3 outline-none" />
        </label>

        <div className="mt-4">
          <p className="mb-2 text-sm text-[#7A666B]">タグ</p>
          <div className="mb-3 flex flex-wrap gap-2">
            {form.tags.map((tag) => (
              <button key={tag} onClick={() => removeTag(tag)} className="rounded-full bg-[#F8F1F2] px-3 py-1 text-xs text-[#8E5A64]">
                #{tag} ✕
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input value={tagInput} onChange={(e) => setTagInput(e.target.value)} placeholder="タグを入力" className="flex-1 rounded-2xl border border-[#E5D3D6] bg-white px-4 py-3 outline-none" />
            <button onClick={addTag} className="rounded-2xl bg-[#B37A84] px-5 py-3 text-sm font-semibold text-white">追加</button>
          </div>
        </div>

        <div className="mt-6 flex justify-between gap-3">
          {selectedCompany && (
            <button onClick={() => deleteCompany(selectedCompany.id)} className="rounded-full border border-[#E5D3D6] px-5 py-3 text-sm text-[#8E5A64]">削除</button>
          )}
          <div className="ml-auto flex gap-3">
            <button onClick={close} className="rounded-full border border-[#E5D3D6] px-5 py-3 text-sm">キャンセル</button>
            <button onClick={saveCompany} className="rounded-full bg-[#8E5A64] px-5 py-3 text-sm font-semibold text-white">保存</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CompanyGrid({
  companies,
  onEdit,
  onDelete,
}: {
  companies: Company[];
  onEdit: (company: Company) => void;
  onDelete: (id: number) => void;
}) {
  if (companies.length === 0) {
    return <div className="mt-5 rounded-3xl border border-dashed border-[#E5D3D6] bg-[#FFFDF9] p-8 text-center text-[#7A666B]">まだ企業がありません。</div>;
  }

  return (
    <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {companies.map((c) => {
        const resultStyle = getResultStyle(c);

        return (
          <div key={c.id} className={`rounded-3xl border ${resultStyle.border} ${resultStyle.bg} p-5 shadow-sm`}>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex-1">
                <h3 className="text-xl font-bold text-[#3B2B2F]">{c.name}</h3>
                <p className="mt-1 text-sm font-semibold text-[#8E5A64]">{c.employmentType || "雇用形態未入力"}</p>
                <p className="mt-1 text-sm text-[#7A666B]">{c.industry || "業界未入力"}</p>
              </div>
              {(c.finalResult || c.jobPossible) && (
                <div className="flex flex-col items-end gap-1">
                  {c.finalResult && <span className={`rounded-full ${resultStyle.badge} ${resultStyle.badgeText} px-3 py-1 text-xs font-semibold`}>最終: {c.finalResult}</span>}
                  {c.jobPossible && <span className={`rounded-full ${resultStyle.badge} ${resultStyle.badgeText} px-3 py-1 text-xs font-semibold`}>就職: {c.jobPossible}</span>}
                </div>
              )}
            </div>

            <p className="text-sm text-[#7A666B]">{c.position || "ポジション未入力"} / {c.applicationRoute || "応募経路未入力"}</p>
            {c.esDeadline && <p className="mt-1 text-sm text-[#B37A84]">📋 ES締切: {c.esDeadline}</p>}
            {c.esDate && <p className="mt-1 text-sm text-[#B37A84]">✓ ES提出: {c.esDate}</p>}
            {(c.firstInterview || c.secondInterview || c.thirdInterview || c.finalInterview) && (
              <p className="mt-1 text-sm text-[#7A666B]">
                面接:{" "}
                {[c.firstInterview && "1次", c.secondInterview && "2次", c.thirdInterview && "3次", c.finalInterview && "最終"]
                  .filter(Boolean)
                  .join(" / ") || "-"}
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-1">
              {c.tags.slice(0, 3).map((tag) => (
                <span key={tag} className="rounded-full bg-[#F8F1F2] px-2 py-1 text-xs text-[#8E5A64]">
                  #{tag}
                </span>
              ))}
              {c.tags.length > 3 && <span className="text-xs text-[#7A666B]">+{c.tags.length - 3}</span>}
            </div>

            <div className="mt-4 flex gap-2">
              <button onClick={() => onEdit(c)} className="rounded-full bg-[#8E5A64] px-4 py-2 text-xs font-semibold text-white">
                編集
              </button>
              <button onClick={() => onDelete(c.id)} className="rounded-full border border-[#E5D3D6] px-4 py-2 text-xs text-[#8E5A64]">
                削除
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Kanban({
  companies,
  onEdit,
  kanbanPages,
  setKanbanPages,
}: {
  companies: Company[];
  onEdit: (company: Company) => void;
  kanbanPages: Record<string, number>;
  setKanbanPages: (pages: Record<string, number>) => void;
}) {
  const isRealDate = (value: string) => !!cleanDate(value);

  const getStatus = (c: Company): string => {
    if (c.jobPossible === "可") return "就職予定";
    if (c.jobPossible === "辞退") return "辞退";
    if (c.jobPossible === "否") return "就職否";
    if (c.finalResult === "可" || c.finalResult === "合") return "最終合格";
    if (c.finalResult === "否") return "不合格";
    if (isRealDate(c.finalInterview)) return "最終面接";
    if (isRealDate(c.fourthInterview)) return "4次面接";
    if (isRealDate(c.thirdInterview)) return "3次面接";
    if (isRealDate(c.secondInterview)) return "2次面接";
    if (isRealDate(c.firstInterview)) return "1次面接";
    if (isRealDate(c.aptitudeTest)) return "適性検査";
    if (isRealDate(c.esDate)) return "ES提出済";
    if (isRealDate(c.esDeadline)) return "ES締切前";
    return "未応募";
  };

  const order = [
    "就職予定",
    "最終合格",
    "辞退",
    "不合格",
    "最終面接",
    "4次面接",
    "3次面接",
    "2次面接",
    "1次面接",
    "適性検査",
    "ES提出済",
    "ES締切前",
    "未応募",
  ];

  const groups = Array.from(new Set(companies.map(getStatus))).sort((a, b) => order.indexOf(a) - order.indexOf(b));

  const itemsPerPage = 10;

  return (
    <div className="overflow-x-auto">
      <div className="flex min-w-max gap-4">
        {groups.map((group) => {
          const groupCompanies = companies.filter((c) => getStatus(c) === group);
          const currentPage = kanbanPages[group] || 0;
          const totalPages = Math.ceil(groupCompanies.length / itemsPerPage);
          const startIdx = currentPage * itemsPerPage;
          const endIdx = startIdx + itemsPerPage;
          const pageCompanies = groupCompanies.slice(startIdx, endIdx);

          return (
            <section key={group} className="w-72 rounded-3xl border border-[#E5D3D6] bg-[#FFFDF9] p-4">
              <h3 className="mb-4 font-bold text-[#8E5A64]">{group}</h3>
              <div className="space-y-3">
                {pageCompanies.map((c) => {
                  const resultStyle = getResultStyle(c);
                  return (
                    <div key={c.id} className={`rounded-2xl border ${resultStyle.border} ${resultStyle.bg} p-3 text-sm`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <p className="font-bold">{c.name}</p>
                          <p className="mt-1 text-xs text-[#7A666B]">{c.employmentType} / {c.industry}</p>
                        </div>
                        <button
                          onClick={() => onEdit(c)}
                          className="rounded-full bg-[#8E5A64] px-2 py-1 text-xs font-semibold text-white whitespace-nowrap"
                        >
                          編集
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              {totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between gap-2">
                  <button
                    onClick={() => setKanbanPages({ ...kanbanPages, [group]: Math.max(0, currentPage - 1) })}
                    disabled={currentPage === 0}
                    className="rounded-full border border-[#E5D3D6] px-3 py-1 text-xs disabled:opacity-50"
                  >
                    前へ
                  </button>
                  <p className="text-xs text-[#7A666B]">
                    {currentPage + 1} / {totalPages}
                  </p>
                  <button
                    onClick={() => setKanbanPages({ ...kanbanPages, [group]: Math.min(totalPages - 1, currentPage + 1) })}
                    disabled={currentPage === totalPages - 1}
                    className="rounded-full border border-[#E5D3D6] px-3 py-1 text-xs disabled:opacity-50"
                  >
                    次へ
                  </button>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function FilterSelect({
  value,
  setValue,
  label,
  options,
  prefix = "",
}: {
  value: string;
  setValue: (v: string) => void;
  label: string;
  options: string[];
  prefix?: string;
}) {
  return (
    <select value={value} onChange={(e) => setValue(e.target.value)} className="rounded-full border border-[#E5D3D6] bg-[#FFFDF9] px-4 py-2 text-sm">
      <option value="すべて">{label}すべて</option>
      {options.map((option) => (
        <option key={option} value={option}>{prefix}{option}</option>
      ))}
    </select>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-3xl border border-[#E5D3D6] bg-[#FFFDF9] p-5 shadow-sm">
      <p className="text-sm text-[#7A666B]">{label}</p>
      <p className="mt-3 text-3xl font-bold text-[#8E5A64]">{value}</p>
    </div>
  );
}

function Input({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="text-sm">
      <span className="mb-1 block text-[#7A666B]">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} className="w-full rounded-2xl border border-[#E5D3D6] bg-white px-4 py-3 outline-none focus:border-[#8E5A64]" />
    </label>
  );
}

function unique(items: (string | undefined | null)[]) {
  return Array.from(new Set(items.map((item) => String(item || "").trim()).filter(Boolean)));
}

function cleanDate(value: string | undefined | null) {
  const v = String(value || "").trim();
  if (!v) return "";
  if (v === "無") return "";
  return v;
}

function cleanImportedValue(value: string) {
  const normalized = String(value || "").trim();
  if (!normalized || normalized === "無" || normalized === "-") return "";
  return normalized;
}

function normalizeDate(value: string) {
  const v = cleanDate(value);

  const match = v.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
  if (match) {
    return `${match[1]}年${Number(match[2])}月${Number(match[3])}日`;
  }

  const slash = v.match(/(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (slash) {
    return `${slash[1]}年${Number(slash[2])}月${Number(slash[3])}日`;
  }

  return v;
}

function formatDate(date: Date) {
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}

function csvEscape(value: string) {
  return `"${String(value || "").replaceAll(`"`, `""`)}"`;
}

function parseCSV(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (char === `"` && inQuotes && next === `"`) {
      cell += `"`;
      i++;
    } else if (char === `"`) {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (cell || row.length) {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
      }
      if (char === "\r" && next === "\n") i++;
    } else {
      cell += char;
    }
  }

  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}