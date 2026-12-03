import { store } from '../store.js';
import { openModal, closeModal, showToast } from '../ui.js';
import {
  ICONS,
  escapeHtml,
  normalizeText,
  normalizeUrl,
  formatDateVN,
  getDaysFromToday,
  getTodayISO,
  getGeneration,
  getGenerationBadgeClass,
  copyToClipboard,
  uid
} from '../utils.js';

const DOC_CATEGORIES = [
  'Slide bài giảng',
  'Giáo trình / Đọc thêm',
  'Bài tập / Thảo luận',
  'Biểu mẫu Viện SĐH',
  'Thời khóa biểu',
  'Video / Ghi hình',
  'Khác'
];

const COLOR_PALETTE = ['indigo', 'teal', 'amber', 'rose', 'violet', 'sky'];
const DAY_NAMES_VN = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
const DAY_SHORT_VN = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const SHIFT_META = {
  1: { label: 'Ca 1', time: '07:30 – 11:30' },
  2: { label: 'Ca 2', time: '13:30 – 17:30' },
  3: { label: 'Ca 3', time: '17:20 – 20:00' }
};

function toLocalISO(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseLocalISO(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function getMondayOfWeek(iso) {
  const d = parseLocalISO(iso);
  const dow = d.getDay(); // 0=Sun, 1=Mon..6=Sat
  const diff = dow === 0 ? -6 : 1 - dow;
  d.setDate(d.getDate() + diff);
  return toLocalISO(d);
}

function addDaysISO(iso, days) {
  const d = parseLocalISO(iso);
  d.setDate(d.getDate() + days);
  return toLocalISO(d);
}

function getWeekdayLabel(iso) {
  return DAY_NAMES_VN[parseLocalISO(iso).getDay()] || '';
}

function formatDayShort(iso) {
  const parts = String(iso).split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : iso;
}

const todayInit = getTodayISO();
const acadState = {
  tab: 'courses',          // 'courses' | 'documents' | 'groups'
  schedView: 'week',       // 'week' | 'month' | 'list'
  weekStartISO: getMondayOfWeek(todayInit),
  calYear: parseLocalISO(todayInit).getFullYear(),
  calMonth: parseLocalISO(todayInit).getMonth() + 1, // 1..12
  selectedDateISO: null,
  courseFilter: 'all',
  docSearch: '',
  docCourse: 'all',
  docCategory: 'all',
  groupCount: 6,
  groups: null
};

// Flatten all course sessions + exam dates into unified dated schedule entries
function collectAllScheduleEntries(courses) {
  const entries = [];
  courses.forEach((c, idx) => {
    const color = c.color || COLOR_PALETTE[idx % COLOR_PALETTE.length];
    if (Array.isArray(c.sessions)) {
      c.sessions.forEach((ses) => {
        if (!ses.date) return;
        entries.push({
          kind: 'class',
          date: ses.date,
          shift: Number(ses.shift) || 3,
          time: ses.time || (SHIFT_META[ses.shift]?.time || ''),
          periods: ses.periods || '',
          room: ses.room || (ses.isOnline ? 'Online (MS Teams)' : ''),
          isOnline: Boolean(ses.isOnline),
          isDiscussion: Boolean(ses.isDiscussion),
          course: c,
          color
        });
      });
    }
    if (c.examDate) {
      entries.push({
        kind: 'exam',
        date: c.examDate,
        shift: 1,
        time: 'Theo lịch Viện ĐTSĐH',
        periods: 'Thi hết HP',
        room: 'Hội trường TMU',
        isOnline: false,
        isDiscussion: false,
        course: c,
        color: 'exam'
      });
    }
  });

  entries.sort((a, b) => a.date.localeCompare(b.date) || a.shift - b.shift);
  return entries;
}

export function renderAcademics(container) {
  const courses = store.data.courses || [];
  const documents = store.data.documents || [];
  const isAdmin = store.isAdmin;

  if (!acadState.groups) {
    if (Array.isArray(store.data.savedGroups) && store.data.savedGroups.length) {
      acadState.groups = structuredClone(store.data.savedGroups);
      acadState.groupCount = acadState.groups.length;
    } else {
      acadState.groups = generateBalancedGroups(store.students, acadState.groupCount);
    }
  }

  container.innerHTML = `
    <div class="flex justify-between items-center flex-wrap gap-2 mb-3">
      <div class="tabs">
        <button type="button" class="tab-btn ${acadState.tab === 'courses' ? 'active' : ''}" data-acad-tab="courses">
          ${ICONS.calendar} Thời khóa biểu (${courses.length})
        </button>
        <button type="button" class="tab-btn ${acadState.tab === 'documents' ? 'active' : ''}" data-acad-tab="documents">
          ${ICONS.folder} Tài liệu học tập (${documents.length})
        </button>
        <button type="button" class="tab-btn ${acadState.tab === 'groups' ? 'active' : ''}" data-acad-tab="groups">
          ${ICONS.shuffle} Chia nhóm thông minh
        </button>
      </div>

      ${acadState.tab === 'courses' && isAdmin ? `
        <div class="flex gap-2 flex-wrap">
          <button type="button" class="btn btn-soft btn-sm" id="btnImportTmuCsv">${ICONS.upload} Import TKB CSV (TMU)</button>
          <button type="button" class="btn btn-primary btn-sm" id="btnAddCourse">${ICONS.plus} Thêm môn học</button>
        </div>
      ` : ''}
      ${acadState.tab === 'documents' && isAdmin ? `
        <div class="flex gap-2 flex-wrap">
          <button type="button" class="btn btn-primary btn-sm" id="btnAddDocument">${ICONS.plus} Thêm tài liệu</button>
        </div>
      ` : ''}
    </div>

    ${acadState.tab === 'courses'
      ? renderTimetableHub(courses, isAdmin)
      : acadState.tab === 'documents'
        ? renderDocumentsTab(documents, courses, isAdmin)
        : renderSmartGroupsTab(store.students, isAdmin)
    }
  `;

  container.querySelectorAll('[data-acad-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      acadState.tab = btn.dataset.acadTab;
      renderAcademics(container);
    });
  });

  if (acadState.tab === 'courses') {
    bindTimetableHandlers(container, courses);
  } else if (acadState.tab === 'documents') {
    bindDocumentHandlers(container, documents, courses);
  } else {
    bindSmartGroupHandlers(container);
  }
}

function renderTimetableHub(courses, isAdmin) {
  const entries = collectAllScheduleEntries(courses);
  const today = getTodayISO();
  const nextClass = entries.find((e) => e.date >= today && e.kind === 'class') || entries.find((e) => e.date >= today);

  // Legend items
  const legendHtml = `
    <div class="course-legend">
      <div class="legend-items">
        ${courses.map((c, idx) => {
          const color = c.color || COLOR_PALETTE[idx % COLOR_PALETTE.length];
          return `
            <span class="legend-dot-item accent-${color}">
              <span class="legend-dot"></span>
              <span>${escapeHtml(c.shortName || c.name)} (${escapeHtml(c.code)})</span>
            </span>
          `;
        }).join('')}
        <span class="legend-dot-item accent-exam">
          <span class="legend-dot"></span>
          <span>Lịch thi dự kiến</span>
        </span>
      </div>
      <div class="text-muted" style="font-size:0.78rem;">
        Ca 1: <strong>07:30</strong> · Ca 2: <strong>13:30</strong> · Ca 3: <strong>17:20</strong> · 1 tiết = 50 phút
      </div>
    </div>
  `;

  return `
    ${renderNextClassSpotlight(nextClass)}

    <!-- Pro View Switcher & Date Navigation -->
    <div class="sched-controls">
      <div class="tabs" role="tablist" aria-label="Chế độ xem thời khóa biểu">
        <button type="button" class="tab-btn ${acadState.schedView === 'week' ? 'active' : ''}" data-sched-view="week">
          ${ICONS.grid} Lịch Tuần
        </button>
        <button type="button" class="tab-btn ${acadState.schedView === 'month' ? 'active' : ''}" data-sched-view="month">
          ${ICONS.calendar} Lịch Tháng
        </button>
        <button type="button" class="tab-btn ${acadState.schedView === 'list' ? 'active' : ''}" data-sched-view="list">
          ${ICONS.list} Danh sách Môn
        </button>
      </div>

      ${renderPeriodNavigator(entries)}

      <div class="flex gap-2 flex-wrap">
        <button type="button" class="btn btn-zalo btn-sm" id="btnCopyScheduleZalo">
          ${ICONS.copy} ${acadState.schedView === 'week' ? 'Copy TKB tuần này' : 'Copy TKB gửi Zalo'}
        </button>
      </div>
    </div>

    ${legendHtml}

    ${acadState.schedView === 'week'
      ? renderWeeklyView(entries)
      : acadState.schedView === 'month'
        ? renderMonthlyView(entries)
        : renderCoursesListView(courses, isAdmin)
    }
  `;
}

function renderNextClassSpotlight(entry) {
  if (!entry) {
    return `
      <section class="next-class-hero">
        <div class="next-class-inner">
          <div>
            <div class="next-class-kicker">★ LỊCH HỌC LỚP 32BQLKT.N1</div>
            <h2 class="next-class-title">Chưa có buổi học sắp tới được cập nhật</h2>
            <p style="color:#cbd5e1;font-size:0.9rem;margin-top:6px;">Ban Cán Sự có thể thêm môn học mới hoặc Import file CSV TKB của Trường Đại học Thương mại.</p>
          </div>
        </div>
      </section>
    `;
  }

  const days = getDaysFromToday(entry.date);
  const whenText = days === 0 ? 'Hôm nay!' : days === 1 ? 'Ngày mai!' : `Còn ${days} ngày`;
  const c = entry.course;
  const isExam = entry.kind === 'exam';

  return `
    <section class="next-class-hero">
      <div class="next-class-inner">
        <div style="flex:1;min-width:260px;">
          <div class="next-class-kicker">
            ${entry.isOnline ? '<span class="live-dot"></span>' : '📍'}
            <span>${isExam ? 'LỊCH THI SẮP TỚI' : 'BUỔI HỌC TIẾP THEO'} • ${whenText}</span>
          </div>
          <h2 class="next-class-title">${escapeHtml(c.name)}</h2>
          <div class="next-class-meta">
            <span>📅 <strong>${getWeekdayLabel(entry.date)}, ${formatDateVN(entry.date)}</strong></span>
            <span>⏰ <strong>${SHIFT_META[entry.shift]?.label || 'Ca ' + entry.shift}</strong> (${escapeHtml(entry.time)})</span>
            <span>${entry.isOnline ? '💻' : '🏫'} <strong>${escapeHtml(entry.room)}</strong>${entry.periods ? ` · ${escapeHtml(entry.periods)}` : ''}</span>
            <span>👨‍🏫 ${escapeHtml(c.lecturer)}</span>
          </div>
        </div>

        <div class="next-class-actions">
          ${entry.isOnline && c.teamsUrl ? `
            <a class="btn btn-teams btn-sm" href="${escapeHtml(c.teamsUrl)}" target="_blank" rel="noopener">
              ${ICONS.external} Vào lớp MS Teams ngay
            </a>
          ` : ''}
          ${c.teamsUrl ? `
            <button type="button" class="btn btn-outline btn-xs" style="background:rgba(255,255,255,0.12);color:#fff;border-color:rgba(255,255,255,0.28);" data-copy-teams="${escapeHtml(c.id)}">
              ${ICONS.copy} Copy link MS Teams
            </button>
          ` : ''}
        </div>
      </div>
    </section>
  `;
}

function renderPeriodNavigator(entries) {
  if (acadState.schedView === 'week') {
    const start = acadState.weekStartISO;
    const end = addDaysISO(start, 6);
    const examEntry = entries.find((e) => e.kind === 'exam');
    return `
      <div class="sched-nav-group">
        <button type="button" class="btn btn-outline btn-xs" id="btnPrevWeek">&larr; Tuần trước</button>
        <span class="sched-period-label">${formatDayShort(start)} – ${formatDateVN(end)}</span>
        <button type="button" class="btn btn-outline btn-xs" id="btnNextWeek">Tuần sau &rarr;</button>
        <button type="button" class="btn btn-soft btn-xs" id="btnTodayWeek">Tuần này</button>
        ${examEntry ? `<button type="button" class="btn btn-ghost btn-xs" data-jump-week="${escapeHtml(getMondayOfWeek(examEntry.date))}">📝 Tuần thi</button>` : ''}
      </div>
    `;
  }

  if (acadState.schedView === 'month') {
    return `
      <div class="sched-nav-group">
        <button type="button" class="btn btn-outline btn-xs" id="btnPrevMonth">&larr; Tháng trước</button>
        <span class="sched-period-label">Tháng ${acadState.calMonth} / ${acadState.calYear}</span>
        <button type="button" class="btn btn-outline btn-xs" id="btnNextMonth">Tháng sau &rarr;</button>
        <button type="button" class="btn btn-soft btn-xs" id="btnTodayMonth">Tháng này</button>
      </div>
    `;
  }

  return `
    <select class="select select-inline" id="courseStatusFilter" style="min-height:36px;">
      <option value="all" ${acadState.courseFilter === 'all' ? 'selected' : ''}>Tất cả môn học</option>
      <option value="Đang học" ${acadState.courseFilter === 'Đang học' ? 'selected' : ''}>Đang học</option>
      <option value="Sắp học" ${acadState.courseFilter === 'Sắp học' ? 'selected' : ''}>Sắp học</option>
      <option value="Đã hoàn thành" ${acadState.courseFilter === 'Đã hoàn thành' ? 'selected' : ''}>Đã hoàn thành</option>
    </select>
  `;
}

function renderWeeklyView(entries) {
  const today = getTodayISO();
  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(acadState.weekStartISO, i));
  const weekEntries = entries.filter((e) => e.date >= days[0] && e.date <= days[6]);

  const byDayShift = new Map();
  weekEntries.forEach((e) => {
    const key = `${e.date}|${e.shift}`;
    if (!byDayShift.has(key)) byDayShift.set(key, []);
    byDayShift.get(key).push(e);
  });

  // Desktop 7-column x 3-shift matrix
  const desktopMatrix = `
    <div class="week-matrix-wrap">
      <table class="week-matrix">
        <thead>
          <tr>
            <th class="shift-col">Ca học</th>
            ${days.map((iso, i) => `
              <th class="${iso === today ? 'is-today' : ''}">
                <div class="wm-day-name">${DAY_SHORT_VN[i]}</div>
                <div class="wm-day-num">${formatDayShort(iso)}</div>
              </th>
            `).join('')}
          </tr>
        </thead>
        <tbody>
          ${[1, 2, 3].map((shift) => `
            <tr>
              <td class="shift-col">
                <div class="shift-label">${SHIFT_META[shift].label}</div>
                <div class="shift-time">${SHIFT_META[shift].time}</div>
              </td>
              ${days.map((iso) => {
                const cellItems = byDayShift.get(`${iso}|${shift}`) || [];
                return `
                  <td class="${iso === today ? 'is-today' : ''}">
                    <div class="flex" style="flex-direction:column;gap:6px;">
                      ${cellItems.map((item) => renderSessionBlock(item, true)).join('')}
                    </div>
                  </td>
                `;
              }).join('')}
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  // Mobile vertical timeline (shows days with sessions, or an empty state for the week)
  const activeDays = days.filter((iso) => weekEntries.some((e) => e.date === iso));
  const mobileTimeline = `
    <div class="week-mobile-timeline">
      ${activeDays.length === 0
        ? `<div class="empty-state">Tuần ${formatDayShort(days[0])} – ${formatDateVN(days[6])} chưa có lịch học hoặc lịch thi.</div>`
        : activeDays.map((iso) => {
          const dayItems = weekEntries.filter((e) => e.date === iso);
          return `
            <section class="mobile-day-card">
              <div class="mobile-day-head ${iso === today ? 'is-today' : ''}">
                <strong style="color:var(--navy-900);">${getWeekdayLabel(iso)}, ${formatDateVN(iso)}</strong>
                <span class="badge ${iso === today ? 'badge-gold' : 'badge-navy'}">${iso === today ? 'Hôm nay' : `${dayItems.length} buổi`}</span>
              </div>
              <div class="mobile-day-body">
                ${dayItems.map((item) => renderSessionBlock(item, false)).join('')}
              </div>
            </section>
          `;
        }).join('')
      }
    </div>
  `;

  return desktopMatrix + mobileTimeline;
}

function renderSessionBlock(item, compact = false) {
  const c = item.course;
  const isExam = item.kind === 'exam';
  return `
    <div class="session-block accent-${item.color}">
      <div class="session-block-top">
        <span class="session-code">${isExam ? '📝 THI HẾT HP' : escapeHtml(c.code)}</span>
        ${!compact ? `<span class="badge badge-neutral" style="font-size:0.68rem;">${SHIFT_META[item.shift]?.label} (${escapeHtml(item.time)})</span>` : ''}
      </div>
      <div class="session-title">${escapeHtml(compact ? (c.shortName || c.name) : c.name)}</div>
      <div class="session-meta">${escapeHtml(c.lecturer)}</div>
      <div class="session-pills">
        ${item.isOnline
          ? (c.teamsUrl
              ? `<a class="online-pill" href="${escapeHtml(normalizeUrl(c.teamsUrl))}" target="_blank" rel="noopener" style="text-decoration:none;" title="Bấm vào học Online trên MS Teams"><span class="live-dot" style="width:6px;height:6px;"></span>Online</a>`
              : `<span class="online-pill"><span class="live-dot" style="width:6px;height:6px;"></span>Online</span>`)
          : `<span class="room-pill">${escapeHtml(item.room)}</span>`
        }
        ${item.periods ? `<span class="room-pill" style="background:rgba(15,23,42,0.06);">${escapeHtml(item.periods)}</span>` : ''}
        ${item.isDiscussion ? `<span class="tl-pill">Thảo luận</span>` : ''}
      </div>
      ${item.isOnline && c.teamsUrl ? `
        <a class="session-teams-link" href="${escapeHtml(normalizeUrl(c.teamsUrl))}" target="_blank" rel="noopener">
          ${ICONS.external} Vào lớp MS Teams
        </a>
      ` : ''}
    </div>
  `;
}

function renderMonthlyView(entries) {
  const year = acadState.calYear;
  const month = acadState.calMonth; // 1..12
  const today = getTodayISO();

  const firstOfMonth = new Date(year, month - 1, 1);
  const startDow = firstOfMonth.getDay(); // 0=Sun..6=Sat
  const offset = startDow === 0 ? 6 : startDow - 1; // Monday-first offset
  const gridStart = new Date(year, month - 1, 1 - offset);

  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    const iso = toLocalISO(d);
    const inMonth = d.getMonth() + 1 === month;
    cells.push({ iso, dayNum: d.getDate(), inMonth });
  }
  // Trim trailing week if all 7 days belong to next month
  if (cells.slice(35).every((c) => !c.inMonth)) {
    cells.length = 35;
  }

  const byDate = new Map();
  entries.forEach((e) => {
    if (!byDate.has(e.date)) byDate.set(e.date, []);
    byDate.get(e.date).push(e);
  });

  // Auto-select first day with class in this month if none selected
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;
  if (!acadState.selectedDateISO || !acadState.selectedDateISO.startsWith(monthPrefix)) {
    const firstWithClass = entries.find((e) => e.date.startsWith(monthPrefix));
    acadState.selectedDateISO = firstWithClass ? firstWithClass.date : (today.startsWith(monthPrefix) ? today : `${monthPrefix}-01`);
  }

  const selectedEntries = byDate.get(acadState.selectedDateISO) || [];

  return `
    <div class="cal-shell">
      <div class="cal-weekdays">
        ${DAY_SHORT_VN.map((d) => `<div>${d}</div>`).join('')}
      </div>
      <div class="cal-grid">
        ${cells.map((cell) => {
          const dayEvents = byDate.get(cell.iso) || [];
          const isToday = cell.iso === today;
          const isSel = cell.iso === acadState.selectedDateISO;
          return `
            <button
              type="button"
              class="cal-cell ${cell.inMonth ? '' : 'other-month'} ${isToday ? 'is-today' : ''} ${isSel ? 'selected' : ''}"
              data-cal-date="${cell.iso}"
            >
              <span class="cal-day-badge">${cell.dayNum}</span>
              ${dayEvents.length ? `
                <div class="cal-events-list">
                  ${dayEvents.map((ev) => `
                    <span class="cal-pill accent-${ev.color}" title="${escapeHtml(ev.course.name)}">
                      <span class="cal-pill-text">${ev.kind === 'exam' ? '📝 Thi' : `Ca ${ev.shift}`} · ${escapeHtml(ev.course.shortName || ev.course.code)}</span>
                    </span>
                  `).join('')}
                </div>
              ` : ''}
            </button>
          `;
        }).join('')}
      </div>
    </div>

    <!-- Selected Day Detail Panel -->
    <section class="card mt-3">
      <div class="card-header">
        <h3 class="card-title">
          ${ICONS.calendar} Chi tiết ngày ${getWeekdayLabel(acadState.selectedDateISO)}, ${formatDateVN(acadState.selectedDateISO)}
        </h3>
        <span class="badge ${selectedEntries.length ? 'badge-navy' : 'badge-neutral'}">
          ${selectedEntries.length ? `${selectedEntries.length} lịch học / thi` : 'Không có lịch'}
        </span>
      </div>
      <div class="card-body">
        ${selectedEntries.length === 0
          ? `<div class="text-muted" style="font-size:0.9rem;">Ngày này lớp không có lịch học. Bấm vào các ngày có nhãn màu trên lịch để xem chi tiết ca học & link MS Teams.</div>`
          : `<div class="form-grid form-grid-2">${selectedEntries.map((item) => renderSessionBlock(item, false)).join('')}</div>`
        }
      </div>
    </section>
  `;
}

function renderCoursesListView(courses, isAdmin) {
  const filtered = courses.filter((c) => acadState.courseFilter === 'all' || c.status === acadState.courseFilter);
  const today = getTodayISO();

  if (!filtered.length) {
    return `<div class="empty-state">Chưa có môn học nào trong danh mục này.</div>`;
  }

  return `
    <div class="form-grid" style="gap:18px;">
      ${filtered.map((c, idx) => {
        const color = c.color || COLOR_PALETTE[idx % COLOR_PALETTE.length];
        const sessions = Array.isArray(c.sessions) ? c.sessions : [];
        const completedCount = sessions.filter((s) => s.date && s.date < today).length;
        const pct = sessions.length ? Math.round((completedCount / sessions.length) * 100) : 0;
        const daysToExam = getDaysFromToday(c.examDate);

        return `
          <article class="course-pro-card accent-${color}">
            <div class="card-header">
              <div>
                <div class="flex items-center gap-1 flex-wrap mb-1">
                  ${c.hp ? `<span class="badge badge-gold">HP ${c.hp}</span>` : ''}
                  <span class="badge badge-navy">${escapeHtml(c.code)}${c.classCode ? ` • ${escapeHtml(c.classCode)}` : ''}</span>
                  <span class="badge badge-neutral">${c.credits || 2} TC${c.structure ? ` • Cấu trúc (${escapeHtml(c.structure)})` : ''}</span>
                  ${c.examDate && daysToExam !== null && daysToExam >= 0
                    ? `<span class="badge badge-danger">📝 Thi dự kiến: ${formatDateVN(c.examDate)} (còn ${daysToExam} ngày)</span>`
                    : ''}
                </div>
                <h3 style="font-size:1.15rem;color:var(--navy-900);">${escapeHtml(c.name)}</h3>
                <div class="text-muted" style="font-size:0.83rem;margin-top:2px;">
                  GV: <strong>${escapeHtml(c.lecturer)}</strong>
                  ${c.department ? ` • Bộ môn: ${escapeHtml(c.department)}` : ''}
                  ${c.dateRange ? ` • ${escapeHtml(c.dateRange)}` : ''}
                </div>
              </div>
              ${isAdmin ? `
                <div class="flex gap-1">
                  <button type="button" class="btn btn-soft btn-xs" data-edit-course="${escapeHtml(c.id)}">${ICONS.edit} Sửa</button>
                  <button type="button" class="btn btn-ghost btn-xs text-danger" data-del-course="${escapeHtml(c.id)}" title="Xóa môn học" aria-label="Xóa môn học">${ICONS.trash}</button>
                </div>
              ` : ''}
            </div>

            <div class="card-body">
              ${sessions.length ? `
                <div class="mb-3">
                  <div class="flex justify-between items-center mb-1" style="font-size:0.82rem;">
                    <span class="text-secondary">Tiến độ học phần: <strong>${completedCount}/${sessions.length} buổi</strong></span>
                    <span class="text-muted">${pct}%</span>
                  </div>
                  <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
                </div>

                <div class="table-wrap" style="border:1px solid var(--border-color);border-radius:12px;">
                  <table class="data-table" style="min-width:540px;font-size:0.84rem;">
                    <thead>
                      <tr>
                        <th>Ngày học</th>
                        <th>Ca & Giờ</th>
                        <th>Hình thức / Phòng</th>
                        <th>Nội dung</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${sessions.map((s) => `
                        <tr style="${s.isDiscussion ? 'background:#fffbeb;' : ''}">
                          <td class="font-semibold" style="white-space:nowrap;">${getWeekdayLabel(s.date)}, ${formatDateVN(s.date)}</td>
                          <td style="white-space:nowrap;"><strong>Ca ${s.shift}</strong> (${escapeHtml(s.time || SHIFT_META[s.shift]?.time || '')})</td>
                          <td>
                            ${s.isOnline
                              ? (c.teamsUrl
                                  ? `<a class="btn btn-teams btn-xs" href="${escapeHtml(normalizeUrl(c.teamsUrl))}" target="_blank" rel="noopener" title="Bấm để vào lớp học MS Teams">
                                       <span class="live-dot" style="width:6px;height:6px;"></span> Vào MS Teams ${ICONS.external}
                                     </a>`
                                  : `<span class="online-pill"><span class="live-dot" style="width:6px;height:6px;"></span>Online (MS Teams)</span>`)
                              : `<span class="room-pill">${escapeHtml(s.room)}</span>`
                            }
                          </td>
                          <td>
                            ${escapeHtml(s.periods || '')}
                            ${s.isDiscussion ? `<span class="tl-pill" style="margin-left:6px;">Thảo luận</span>` : ''}
                          </td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              ` : `<p class="text-secondary">${escapeHtml(c.schedule || '')}</p>`}

              <div class="flex justify-between items-center flex-wrap gap-2 mt-3" style="padding-top:12px;border-top:1px solid var(--border-color);">
                <div class="text-muted" style="font-size:0.82rem;">${escapeHtml(c.note || '')}</div>
                <div class="flex gap-2 flex-wrap">
                  ${c.teamsUrl ? `
                    <a class="btn btn-teams btn-sm" href="${escapeHtml(c.teamsUrl)}" target="_blank" rel="noopener">
                      ${ICONS.external} Vào lớp MS Teams
                    </a>
                    <button type="button" class="btn btn-outline btn-sm" data-copy-teams="${escapeHtml(c.id)}">
                      ${ICONS.copy} Copy link Teams
                    </button>
                  ` : ''}
                  ${c.driveUrl ? `
                    <a class="btn btn-primary btn-sm" href="${escapeHtml(c.driveUrl)}" target="_blank" rel="noopener">
                      ${ICONS.external} Tài liệu Drive
                    </a>
                  ` : ''}
                </div>
              </div>
            </div>
          </article>
        `;
      }).join('')}
    </div>
  `;
}

function bindTimetableHandlers(container, courses) {
  container.querySelectorAll('[data-sched-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      acadState.schedView = btn.dataset.schedView;
      renderAcademics(container);
    });
  });

  // Week navigation
  container.querySelector('#btnPrevWeek')?.addEventListener('click', () => {
    acadState.weekStartISO = addDaysISO(acadState.weekStartISO, -7);
    renderAcademics(container);
  });
  container.querySelector('#btnNextWeek')?.addEventListener('click', () => {
    acadState.weekStartISO = addDaysISO(acadState.weekStartISO, 7);
    renderAcademics(container);
  });
  container.querySelector('#btnTodayWeek')?.addEventListener('click', () => {
    acadState.weekStartISO = getMondayOfWeek(getTodayISO());
    renderAcademics(container);
  });
  container.querySelectorAll('[data-jump-week]').forEach((btn) => {
    btn.addEventListener('click', () => {
      acadState.weekStartISO = btn.dataset.jumpWeek;
      renderAcademics(container);
    });
  });

  // Month navigation
  container.querySelector('#btnPrevMonth')?.addEventListener('click', () => {
    acadState.calMonth--;
    if (acadState.calMonth < 1) { acadState.calMonth = 12; acadState.calYear--; }
    renderAcademics(container);
  });
  container.querySelector('#btnNextMonth')?.addEventListener('click', () => {
    acadState.calMonth++;
    if (acadState.calMonth > 12) { acadState.calMonth = 1; acadState.calYear++; }
    renderAcademics(container);
  });
  container.querySelector('#btnTodayMonth')?.addEventListener('click', () => {
    const now = parseLocalISO(getTodayISO());
    acadState.calYear = now.getFullYear();
    acadState.calMonth = now.getMonth() + 1;
    acadState.selectedDateISO = getTodayISO();
    renderAcademics(container);
  });
  container.querySelectorAll('[data-cal-date]').forEach((cell) => {
    cell.addEventListener('click', () => {
      acadState.selectedDateISO = cell.dataset.calDate;
      renderAcademics(container);
    });
  });

  // List filter
  container.querySelector('#courseStatusFilter')?.addEventListener('change', (e) => {
    acadState.courseFilter = e.target.value;
    renderAcademics(container);
  });

  // Copy Zalo schedule
  container.querySelector('#btnCopyScheduleZalo')?.addEventListener('click', async () => {
    const txt = acadState.schedView === 'week'
      ? buildWeeklyZalo(courses, acadState.weekStartISO)
      : buildFullTimetableZalo(courses);
    await copyToClipboard(txt);
    showToast('Đã copy Thời khóa biểu & Link MS Teams gửi nhóm Zalo!', 'success');
  });

  container.querySelectorAll('[data-copy-teams]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const c = courses.find((x) => x.id === btn.dataset.copyTeams);
      if (!c || !c.teamsUrl) return;
      await copyToClipboard(`💻 Link MS Teams môn ${c.name} (${c.classCode || c.code}) - GV: ${c.lecturer}:\n${c.teamsUrl}`);
      showToast(`Đã copy link MS Teams môn ${c.name}!`, 'success');
    });
  });

  // Admin CRUD + TMU CSV Import
  container.querySelector('#btnImportTmuCsv')?.addEventListener('click', () => {
    openTmuCsvImportModal(() => renderAcademics(container));
  });

  container.querySelector('#btnAddCourse')?.addEventListener('click', () => {
    openCourseForm(null, () => renderAcademics(container));
  });

  container.querySelectorAll('[data-edit-course]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const c = courses.find((x) => x.id === btn.dataset.editCourse);
      if (c) openCourseForm(c, () => renderAcademics(container));
    });
  });

  container.querySelectorAll('[data-del-course]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!confirm('Xóa môn học này khỏi thời khóa biểu lớp?')) return;
      store.data.courses = store.data.courses.filter((x) => x.id !== btn.dataset.delCourse);
      store.saveData();
      showToast('Đã xóa môn học.', 'success');
      renderAcademics(container);
    });
  });
}

function buildWeeklyZalo(courses, weekStartISO) {
  const endISO = addDaysISO(weekStartISO, 6);
  const entries = collectAllScheduleEntries(courses).filter((e) => e.date >= weekStartISO && e.date <= endISO);
  if (!entries.length) return buildFullTimetableZalo(courses);

  const lines = [
    `📅 LỊCH HỌC TUẦN ${formatDayShort(weekStartISO)} – ${formatDateVN(endISO)} | LỚP 32BQLKT.N1 (TMU)`,
    `⏰ Ca 1: 07h30 | Ca 2: 13h30 | Ca 3: 17h20`,
    `━━━━━━━━━━━━━━━━━━━━━━`
  ];
  entries.forEach((e) => {
    const tag = e.kind === 'exam' ? '📝 THI HẾT HP' : (e.isDiscussion ? '💬 THẢO LUẬN' : '📚 HỌC');
    lines.push(`\n• ${getWeekdayLabel(e.date)} (${formatDateVN(e.date)}) • ${SHIFT_META[e.shift]?.label} (${e.time})`);
    lines.push(`  [${tag}] ${e.course.name} — ${e.course.lecturer}`);
    lines.push(`  📍 ${e.room}${e.periods ? ` (${e.periods})` : ''}`);
    if (e.isOnline && e.course.teamsUrl) lines.push(`  💻 MS Teams: ${e.course.teamsUrl}`);
  });
  return lines.join('\n');
}

function buildFullTimetableZalo(courses) {
  const active = courses.filter((c) => c.status !== 'Đã hoàn thành');
  const list = active.length ? active : courses;
  const lines = [
    `📅 THỜI KHÓA BIỂU LỚP 32BQLKT.N1 (CAO HỌC QLKT 32B - TMU)`,
    `⏰ Ca 1: 07h30 | Ca 2: 13h30 | Ca 3: 17h20 (1 tiết = 50 phút)`,
    `━━━━━━━━━━━━━━━━━━━━━━`
  ];
  list.forEach((c, idx) => {
    lines.push(`\n${idx + 1}️⃣ ${c.name.toUpperCase()} (${c.code}${c.classCode ? ` / ${c.classCode}` : ''} • ${c.credits || 2} TC)`);
    lines.push(`👨‍🏫 GV: ${c.lecturer}`);
    if (c.dateRange) lines.push(`🗓️ Thời gian: ${c.dateRange}`);
    lines.push(`📍 Lịch học: ${c.schedule}`);
    if (c.examDate) lines.push(`📝 Thi dự kiến: ${formatDateVN(c.examDate)}`);
    if (c.teamsUrl) lines.push(`💻 Link MS Teams: ${c.teamsUrl}`);
  });
  return lines.join('\n');
}

// ============================================================
// TMU Official CSV Timetable Parser (auto-filters 32BQLKT.N1)
// ============================================================
function parseCsvRows(text) {
  const cleaned = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') { field += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else field += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ',') { row.push(field.trim()); field = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && next === '\n') i++;
        row.push(field.trim());
        rows.push(row);
        row = [];
        field = '';
      } else field += ch;
    }
  }
  row.push(field.trim());
  rows.push(row);
  return rows;
}

function resolveDateInRange(rangeStr, targetWeekday) {
  // targetWeekday: 0=Sun, 1=Mon, ..., 6=Sat. Parses "03/12-05/12/2026"
  const m = String(rangeStr || '').match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\s*-\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!m) return '';
  const endYear = Number(m[6]);
  const startMonth = Number(m[2]);
  const endMonth = Number(m[5]);
  const startYear = m[3] ? Number(m[3]) : (startMonth > endMonth ? endYear - 1 : endYear);
  const start = new Date(startYear, startMonth - 1, Number(m[1]));
  const end = new Date(endYear, endMonth - 1, Number(m[4]));
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    if (d.getDay() === targetWeekday) return toLocalISO(d);
  }
  return toLocalISO(start);
}

function parseTmuTimetableCsv(text, classKey = '32BQLKT.N1') {
  const rows = parseCsvRows(text);
  const parsedCourses = [];
  let activeCourse = null;
  let inTargetBlock = false;
  let examDateISO = '';

  const slotDefs = [
    { colPeriods: 12, colRoom: 13, weekday: 3, shift: 3 }, // Thứ 4 Ca 3
    { colPeriods: 14, colRoom: 15, weekday: 4, shift: 3 }, // Thứ 5 Ca 3
    { colPeriods: 16, colRoom: 17, weekday: 5, shift: 3 }, // Thứ 6 Ca 3
    { colPeriods: 18, colRoom: 19, weekday: 6, shift: 1 }, // Thứ 7 Ca 1
    { colPeriods: 20, colRoom: 21, weekday: 6, shift: 2 }  // Thứ 7 Ca 2
  ];

  for (const r of rows) {
    const c0 = (r[0] || '').trim();
    const c1 = (r[1] || '').trim();

    // Detect start of a new class block or exam line
    if (/thi hết học phần/i.test(c0) && inTargetBlock) {
      const dm = (r[22] || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      if (dm) examDateISO = `${dm[3]}-${dm[2].padStart(2, '0')}-${dm[1].padStart(2, '0')}`;
      inTargetBlock = false;
      activeCourse = null;
      continue;
    }

    if (c1 && c1.toUpperCase().includes('32BQLKT')) {
      if (c1.toUpperCase() === classKey.toUpperCase()) {
        inTargetBlock = true;
        const name = r[5] || 'Học phần mới';
        const code = r[6] || `HP${parsedCourses.length + 1}`;
        activeCourse = {
          id: `crs-${code.toLowerCase()}-${Date.now().toString(36).slice(-3)}`,
          hp: Number(c0) || parsedCourses.length + 1,
          color: COLOR_PALETTE[parsedCourses.length % COLOR_PALETTE.length],
          name,
          shortName: name.length > 26 ? name.slice(0, 24) + '…' : name,
          department: r[2] || '',
          code,
          classCode: r[7] || '',
          courseType: r[8] === 'BB' ? 'Bắt buộc (BB)' : (r[8] === 'TC' ? 'Tự chọn (TC)' : r[8] || 'Bắt buộc (BB)'),
          structure: r[9] || '',
          credits: Number(r[10]) || 2,
          status: 'Sắp học',
          lecturer: (r[3] || '').replace('PGS,TS.', 'PGS.TS.'),
          lecturerPhone: '',
          lecturerEmail: '',
          teamsUrl: r[4] || '',
          schedule: '',
          dateRange: '',
          sessions: [],
          examDate: '',
          deadline: '',
          deadlineTitle: '',
          driveUrl: '',
          note: `Import tự động từ TKB TMU (${classKey}).`
        };
        parsedCourses.push(activeCourse);
      } else {
        inTargetBlock = false;
        activeCourse = null;
        continue;
      }
    }

    if (inTargetBlock && activeCourse) {
      const rangeStr = r[22] || '';
      if (rangeStr.includes('/')) {
        for (const slot of slotDefs) {
          const per = (r[slot.colPeriods] || '').trim();
          const roomRaw = (r[slot.colRoom] || '').trim();
          if (!per && !roomRaw) continue;
          const iso = resolveDateInRange(rangeStr, slot.weekday);
          if (!iso) continue;
          const isOnline = /online/i.test(roomRaw);
          const isDiscussion = /TL/i.test(per);
          activeCourse.sessions.push({
            date: iso,
            shift: slot.shift,
            time: SHIFT_META[slot.shift].time,
            periods: /tiết/i.test(per) ? per : `${per} tiết`,
            room: isOnline ? 'Online (MS Teams)' : `Hội trường ${roomRaw}`,
            isOnline,
            isDiscussion
          });
        }
      }
    }
  }

  parsedCourses.forEach((c) => {
    if (examDateISO) c.examDate = examDateISO;
    c.sessions.sort((a, b) => a.date.localeCompare(b.date) || a.shift - b.shift);
    if (c.sessions.length) {
      c.dateRange = `${formatDateVN(c.sessions[0].date)} - ${formatDateVN(c.sessions[c.sessions.length - 1].date)}`;
      const uniqueSlots = [...new Set(c.sessions.map((s) => `${getWeekdayLabel(s.date)} Ca ${s.shift} (${s.isOnline ? 'Online' : s.room.replace('Hội trường ', '')})`))];
      c.schedule = uniqueSlots.join(' & ');
    }
  });

  return parsedCourses;
}

function openTmuCsvImportModal(onDone) {
  let parsed = [];
  openModal({
    title: 'Import Thời khóa biểu từ file CSV Trường TMU',
    large: true,
    bodyHtml: `
      <p style="font-size:0.9rem;color:var(--text-secondary);margin-bottom:14px;">
        Tải lên file <code>.csv</code> Thời khóa biểu Trường Đại học Thương mại (có thể chứa cả N1, N2, N3). Hệ thống sẽ <strong>tự động lọc đúng lớp 32BQLKT.N1</strong>, tách toàn bộ buổi học theo ngày, ca học, phòng V702 và link MS Teams!
      </p>
      <div class="form-grid form-grid-2 mb-3">
        <div class="form-field">
          <label class="form-label">Chọn file CSV Thời khóa biểu</label>
          <input type="file" class="input" id="tmuCsvFile" accept=".csv,text/csv" />
        </div>
        <div class="form-field">
          <label class="form-label">Chế độ nạp lịch</label>
          <select class="select" id="tmuImportMode">
            <option value="append">Thêm nối tiếp vào lịch hiện tại (Khuyên dùng)</option>
            <option value="replace">Thay thế toàn bộ danh sách môn học</option>
          </select>
        </div>
      </div>
      <div id="tmuCsvPreview"></div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-outline" id="btnCancelTmu">Đóng</button>
      <button type="button" class="btn btn-primary" id="btnConfirmTmu" disabled>Nạp vào Thời khóa biểu</button>
    `,
    onOpen: (body, footer) => {
      const fileInp = body.querySelector('#tmuCsvFile');
      const preview = body.querySelector('#tmuCsvPreview');
      const confirmBtn = footer.querySelector('#btnConfirmTmu');
      footer.querySelector('#btnCancelTmu')?.addEventListener('click', closeModal);

      fileInp?.addEventListener('change', async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const text = await f.text();
        parsed = parseTmuTimetableCsv(text, '32BQLKT.N1');
        if (!parsed.length) {
          confirmBtn.disabled = true;
          preview.innerHTML = `<div class="card card-padded" style="background:var(--danger-50);color:var(--danger-600);">Không tìm thấy dòng nào thuộc lớp <code>32BQLKT.N1</code> trong file CSV này.</div>`;
          return;
        }
        confirmBtn.disabled = false;
        preview.innerHTML = `
          <div class="card card-padded" style="background:var(--success-50);border-color:#a7f3d0;">
            <strong class="text-success">✓ Đã bóc tách thành công ${parsed.length} học phần của lớp 32BQLKT.N1!</strong>
            <ul style="margin:8px 0 0;padding-left:18px;font-size:0.86rem;">
              ${parsed.map((c) => `<li><strong>${escapeHtml(c.name)}</strong> (${escapeHtml(c.code)}) — ${escapeHtml(c.lecturer)} • ${c.sessions.length} buổi học • Thi: ${formatDateVN(c.examDate)}</li>`).join('')}
            </ul>
          </div>
        `;
      });

      confirmBtn?.addEventListener('click', () => {
        const mode = body.querySelector('#tmuImportMode')?.value || 'append';
        if (mode === 'replace') {
          store.data.courses = parsed;
        } else {
          // Upsert by code+classCode so re-importing updates existing course cleanly
          parsed.forEach((nc) => {
            const idx = store.data.courses.findIndex((x) => x.code === nc.code && x.classCode === nc.classCode);
            if (idx !== -1) store.data.courses[idx] = { ...store.data.courses[idx], ...nc, id: store.data.courses[idx].id };
            else store.data.courses.push(nc);
          });
        }
        store.saveData();
        closeModal();
        showToast(`Đã cập nhật ${parsed.length} học phần vào Thời khóa biểu Lớp N1!`, 'success');
        onDone();
      });
    }
  });
}

// ============================================================
// Smart Group Generator (Balanced Size + Gender + 8x/9x/2k)
// ============================================================
function generateBalancedGroups(students, numGroups) {
  const k = Math.max(2, Math.min(15, Number(numGroups) || 6));
  const groups = Array.from({ length: k }, (_, i) => ({
    name: `Nhóm ${i + 1}`,
    leaderMhv: '',
    memberMhvs: [],
    _male: 0,
    _female: 0,
    _gen: { '8x': 0, '9x': 0, '2k': 0, 'Khác': 0 }
  }));

  const shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const genCounts = { '8x': 0, '9x': 0, '2k': 0, 'Khác': 0 };
  students.forEach((s) => {
    const g = getGeneration(s.ngaySinh);
    genCounts[g] = (genCounts[g] || 0) + 1;
  });

  const genOrder = Object.keys(genCounts).sort((a, b) => genCounts[a] - genCounts[b]);
  const orderedPool = [];
  for (const gen of genOrder) {
    const inGen = shuffle(students.filter((s) => getGeneration(s.ngaySinh) === gen));
    orderedPool.push(...inGen);
  }

  for (const s of orderedPool) {
    const isMale = s.gioiTinh === 'Nam';
    const gen = getGeneration(s.ngaySinh);
    const minSize = Math.min(...groups.map((g) => g.memberMhvs.length));

    const candidates = groups.filter((g) => g.memberMhvs.length === minSize);
    candidates.sort((a, b) => {
      const genDiff = (a._gen[gen] || 0) - (b._gen[gen] || 0);
      if (genDiff !== 0) return genDiff;
      const genderDiff = (isMale ? a._male - b._male : a._female - b._female);
      if (genderDiff !== 0) return genderDiff;
      return Math.random() - 0.5;
    });

    const chosen = candidates[0];
    chosen.memberMhvs.push(s.mhv);
    if (isMale) chosen._male++;
    else chosen._female++;
    chosen._gen[gen] = (chosen._gen[gen] || 0) + 1;
  }

  return groups.map((g) => ({
    name: g.name,
    leaderMhv: g.memberMhvs[0] || '',
    memberMhvs: g.memberMhvs
  }));
}

function renderSmartGroupsTab(students, isAdmin) {
  const studentMap = new Map(students.map((s) => [s.mhv, s]));
  const groups = acadState.groups || [];

  return `
    <div class="toolbar">
      <div class="toolbar-row justify-between">
        <div class="flex items-center gap-2 flex-wrap">
          <label class="form-label" for="groupCountInput">Số lượng nhóm:</label>
          <input type="number" class="input" id="groupCountInput" min="2" max="15" value="${acadState.groupCount}" style="width:90px;" />
          <button type="button" class="btn btn-primary btn-sm" id="btnGenerateGroups">
            ${ICONS.shuffle} Chia nhóm tự động
          </button>
        </div>

        <div class="flex items-center gap-2 flex-wrap">
          <button type="button" class="btn btn-zalo btn-sm" id="btnCopyGroupsZalo">
            ${ICONS.copy} Copy danh sách nhóm gửi Zalo
          </button>
          ${isAdmin ? `
            <button type="button" class="btn btn-gold btn-sm" id="btnSaveGroups">
              ${ICONS.check} Lưu phương án nhóm
            </button>
          ` : ''}
        </div>
      </div>
      <div class="text-muted" style="font-size:0.83rem;">
        💡 Thuật toán phân tầng tự động trộn đều <strong>Nam/Nữ</strong> và các thế hệ <strong>8x · 9x · 2k</strong> vào tất cả các nhóm. Anh/chị có thể chuyển nhóm thủ công hoặc bấm ★ để chọn Nhóm trưởng.
      </div>
    </div>

    <div class="group-grid">
      ${groups.map((g, gIdx) => {
        const members = g.memberMhvs.map((id) => studentMap.get(id)).filter(Boolean);
        const male = members.filter((m) => m.gioiTinh === 'Nam').length;
        const female = members.length - male;
        const c8x = members.filter((m) => getGeneration(m.ngaySinh) === '8x').length;
        const c9x = members.filter((m) => getGeneration(m.ngaySinh) === '9x').length;
        const c2k = members.filter((m) => getGeneration(m.ngaySinh) === '2k').length;

        return `
          <section class="group-card">
            <div class="group-card-head">
              <div class="flex justify-between items-center">
                <strong style="font-size:1.05rem;">${escapeHtml(g.name)}</strong>
                <span class="badge badge-gold">${members.length} thành viên</span>
              </div>
              <div class="group-stats-bar">
                <span class="group-stat-pill">${male} Nam · ${female} Nữ</span>
                <span class="group-stat-pill">${c8x} (8x)</span>
                <span class="group-stat-pill">${c9x} (9x)</span>
                <span class="group-stat-pill">${c2k} (2k)</span>
              </div>
            </div>

            <div>
              ${members.map((m) => {
                const gen = getGeneration(m.ngaySinh);
                const isLeader = g.leaderMhv === m.mhv;
                return `
                  <div class="group-member-row">
                    <div style="min-width:0;">
                      <div class="flex items-center gap-1 flex-wrap">
                        <button
                          type="button"
                          class="btn btn-ghost btn-xs"
                          style="padding:2px 5px;min-height:24px;color:${isLeader ? '#d97706' : '#94a3b8'};"
                          data-set-leader="${gIdx}:${escapeHtml(m.mhv)}"
                          title="Chọn làm Nhóm trưởng"
                        >★</button>
                        <strong style="font-size:0.88rem;color:var(--navy-900);">${escapeHtml(m.hoTen)}</strong>
                      </div>
                      <div class="flex items-center gap-1 mt-1" style="padding-left:24px;">
                        <span class="badge ${getGenerationBadgeClass(gen)}">${gen}</span>
                        <span class="text-muted" style="font-size:0.75rem;">${escapeHtml(m.gioiTinh)}</span>
                        ${isLeader ? `<span class="badge badge-gold">Nhóm trưởng</span>` : ''}
                      </div>
                    </div>

                    <select
                      class="select"
                      style="width:auto;min-height:32px;padding:4px 8px;font-size:0.78rem;"
                      aria-label="Chuyển ${escapeHtml(m.hoTen)} sang nhóm khác"
                      data-move-member="${gIdx}:${escapeHtml(m.mhv)}"
                    >
                      ${groups.map((targetG, tIdx) =>
                        `<option value="${tIdx}" ${tIdx === gIdx ? 'selected' : ''}>${escapeHtml(targetG.name)}</option>`
                      ).join('')}
                    </select>
                  </div>
                `;
              }).join('')}
            </div>
          </section>
        `;
      }).join('')}
    </div>
  `;
}

function bindSmartGroupHandlers(container) {
  container.querySelector('#btnGenerateGroups')?.addEventListener('click', () => {
    const val = parseInt(container.querySelector('#groupCountInput')?.value, 10) || 6;
    acadState.groupCount = Math.max(2, Math.min(15, val));
    acadState.groups = generateBalancedGroups(store.students, acadState.groupCount);
    showToast(`Đã chia ngẫu nhiên ${acadState.groupCount} nhóm cân bằng Nam/Nữ & 8x/9x/2k!`, 'success');
    renderAcademics(container);
  });

  container.querySelectorAll('[data-move-member]').forEach((sel) => {
    sel.addEventListener('change', (e) => {
      const [fromIdxStr, mhv] = sel.dataset.moveMember.split(':');
      const fromIdx = Number(fromIdxStr);
      const toIdx = Number(e.target.value);
      if (fromIdx === toIdx) return;

      const fromGroup = acadState.groups[fromIdx];
      const toGroup = acadState.groups[toIdx];
      fromGroup.memberMhvs = fromGroup.memberMhvs.filter((x) => x !== mhv);
      if (fromGroup.leaderMhv === mhv) {
        fromGroup.leaderMhv = fromGroup.memberMhvs[0] || '';
      }
      toGroup.memberMhvs.push(mhv);
      renderAcademics(container);
    });
  });

  container.querySelectorAll('[data-set-leader]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [gIdxStr, mhv] = btn.dataset.setLeader.split(':');
      acadState.groups[Number(gIdxStr)].leaderMhv = mhv;
      renderAcademics(container);
    });
  });

  container.querySelector('#btnSaveGroups')?.addEventListener('click', () => {
    store.data.savedGroups = structuredClone(acadState.groups);
    store.saveData();
    showToast('Đã lưu phương án chia nhóm cho cả lớp!', 'success');
  });

  container.querySelector('#btnCopyGroupsZalo')?.addEventListener('click', () => {
    const studentMap = new Map(store.students.map((s) => [s.mhv, s]));
    const lines = [
      `📚 DANH SÁCH CHIA NHÓM HỌC TẬP - LỚP N1 (CAO HỌC QLKT 32B - TMU)`,
      `👥 Tổng: ${store.students.length} học viên • ${acadState.groups.length} nhóm (Cân bằng Nam/Nữ & 8x/9x/2k)`,
      `━━━━━━━━━━━━━━━━━━━━━━`
    ];
    acadState.groups.forEach((g) => {
      const members = g.memberMhvs.map((id) => studentMap.get(id)).filter(Boolean);
      const male = members.filter((m) => m.gioiTinh === 'Nam').length;
      const female = members.length - male;
      lines.push(`\n🔹 ${g.name.toUpperCase()} (${members.length} HV | ${male} Nam - ${female} Nữ):`);
      members.forEach((m, i) => {
        const star = g.leaderMhv === m.mhv ? ' ⭐ [Nhóm trưởng]' : '';
        lines.push(`  ${i + 1}. ${m.hoTen} (${getGeneration(m.ngaySinh)})${m.sdt ? ` - ${m.sdt}` : ''}${star}`);
      });
    });
    const text = lines.join('\n');

    openModal({
      title: 'Danh sách Chia nhóm gửi Zalo Lớp',
      large: true,
      bodyHtml: `<div class="zalo-preview-box">${escapeHtml(text)}</div>`,
      footerHtml: `
        <button type="button" class="btn btn-outline" id="btnCloseGrpZalo">Đóng</button>
        <button type="button" class="btn btn-zalo" id="btnDoCopyGrpZalo">${ICONS.copy} Copy gửi Zalo</button>
      `,
      onOpen: (_, footer) => {
        footer.querySelector('#btnCloseGrpZalo')?.addEventListener('click', closeModal);
        footer.querySelector('#btnDoCopyGrpZalo')?.addEventListener('click', async () => {
          await copyToClipboard(text);
          showToast('Đã copy danh sách chia nhóm gửi Zalo!', 'success');
        });
      }
    });
  });
}

// ============================================================
// Admin Course Form (with structured dated sessions editor)
// ============================================================
function openCourseForm(existing, onSaved) {
  const isEdit = Boolean(existing);
  const sessionsLines = (existing?.sessions || [])
    .map((s) => `${s.date} | Ca ${s.shift} | ${s.isOnline ? 'Online' : s.room} | ${s.periods}${s.isDiscussion ? ' | TL' : ''}`)
    .join('\n');

  openModal({
    title: isEdit ? `Chỉnh sửa học phần: ${existing.name}` : 'Thêm học phần & Lịch học mới',
    large: true,
    bodyHtml: `
      <form id="courseForm" class="form-grid">
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label class="form-label">Tên học phần *</label>
            <input class="input" name="name" required value="${escapeHtml(existing?.name || '')}" placeholder="VD: Kinh tế lượng ứng dụng" />
          </div>
          <div class="form-field">
            <label class="form-label">Tên ngắn (hiển thị trên Lịch)</label>
            <input class="input" name="shortName" value="${escapeHtml(existing?.shortName || '')}" placeholder="VD: Kinh tế lượng" />
          </div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label class="form-label">Mã học phần / Mã lớp HP</label>
            <div class="flex gap-2">
              <input class="input" name="code" value="${escapeHtml(existing?.code || '')}" placeholder="NCKH0218" />
              <input class="input" name="classCode" value="${escapeHtml(existing?.classCode || '')}" placeholder="1NCKH32B1" />
            </div>
          </div>
          <div class="form-field">
            <label class="form-label">Màu nhận diện trên Lịch</label>
            <select class="select" name="color">
              ${COLOR_PALETTE.map((col) => `<option value="${col}" ${(existing?.color || 'indigo') === col ? 'selected' : ''}>Màu ${col}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label class="form-label">Giảng viên *</label>
            <input class="input" name="lecturer" required value="${escapeHtml(existing?.lecturer || '')}" />
          </div>
          <div class="form-field">
            <label class="form-label">Bộ môn / Trạng thái</label>
            <div class="flex gap-2">
              <input class="input" name="department" value="${escapeHtml(existing?.department || '')}" placeholder="Bộ môn" />
              <select class="select" name="status" style="width:145px;">
                ${['Đang học', 'Sắp học', 'Đã hoàn thành'].map((st) => `<option value="${st}" ${existing?.status === st ? 'selected' : ''}>${st}</option>`).join('')}
              </select>
            </div>
          </div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label class="form-label">Link MS Teams</label>
            <input class="input" type="text" name="teamsUrl" value="${escapeHtml(existing?.teamsUrl || '')}" placeholder="https://teams.microsoft.com/..." />
          </div>
          <div class="form-field">
            <label class="form-label">Ngày thi dự kiến</label>
            <input class="input" type="date" name="examDate" value="${escapeHtml(existing?.examDate || '')}" />
          </div>
        </div>
        <div class="form-field">
          <label class="form-label">Danh sách từng buổi học (mỗi dòng 1 buổi theo mẫu: <code>YYYY-MM-DD | Ca 1/2/3 | Online hoặc V702 | Số tiết | TL</code>)</label>
          <textarea class="textarea" style="min-height:130px;font-family:monospace;font-size:0.82rem;" name="sessionsText" placeholder="2026-12-03 | Ca 3 | Online | 3 tiết&#10;2026-12-05 | Ca 1 | Hội trường V702 | 4.5 tiết">${escapeHtml(sessionsLines)}</textarea>
          <span class="form-hint">Thêm <code>| TL</code> ở cuối dòng nếu là buổi Thảo luận.</span>
        </div>
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label class="form-label">Link Google Drive tài liệu</label>
            <input class="input" type="text" name="driveUrl" value="${escapeHtml(existing?.driveUrl || '')}" placeholder="https://drive.google.com/..." />
          </div>
          <div class="form-field">
            <label class="form-label">Số tín chỉ / Cấu trúc</label>
            <div class="flex gap-2">
              <input class="input" type="number" name="credits" style="width:80px;" value="${escapeHtml(existing?.credits ?? 2)}" />
              <input class="input" name="structure" value="${escapeHtml(existing?.structure || '20, 20')}" />
            </div>
          </div>
        </div>
        <div class="form-field">
          <label class="form-label">Ghi chú</label>
          <input class="input" name="note" value="${escapeHtml(existing?.note || '')}" />
        </div>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-outline" id="btnCancelCrs">Hủy</button>
      <button type="submit" form="courseForm" class="btn btn-primary">${isEdit ? 'Lưu thay đổi' : 'Thêm học phần'}</button>
    `,
    onOpen: (body, footer) => {
      footer.querySelector('#btnCancelCrs')?.addEventListener('click', closeModal);
      body.querySelector('#courseForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const sessions = String(fd.get('sessionsText') || '')
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .map((line) => {
            const parts = line.split('|').map((p) => p.trim());
            const date = parts[0] || '';
            const shiftNum = parseInt(String(parts[1] || '3').replace(/\D/g, ''), 10) || 3;
            const roomStr = parts[2] || 'Online (MS Teams)';
            const isOnline = /online/i.test(roomStr);
            const periods = parts[3] || '';
            const isDiscussion = /TL|thảo luận/i.test(parts[4] || periods);
            return {
              date,
              shift: shiftNum,
              time: SHIFT_META[shiftNum]?.time || '',
              periods,
              room: isOnline ? 'Online (MS Teams)' : roomStr,
              isOnline,
              isDiscussion
            };
          })
          .filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s.date))
          .sort((a, b) => a.date.localeCompare(b.date) || a.shift - b.shift);

        const name = String(fd.get('name')).trim();
        const item = {
          id: existing?.id || uid('crs'),
          hp: existing?.hp || (store.data.courses.length + 1),
          color: String(fd.get('color') || 'indigo'),
          name,
          shortName: String(fd.get('shortName') || '').trim() || (name.length > 26 ? name.slice(0, 24) + '…' : name),
          code: String(fd.get('code')).trim(),
          classCode: String(fd.get('classCode')).trim(),
          department: String(fd.get('department')).trim(),
          courseType: existing?.courseType || 'Bắt buộc (BB)',
          structure: String(fd.get('structure')).trim(),
          credits: Number(fd.get('credits')) || 2,
          status: String(fd.get('status')),
          lecturer: String(fd.get('lecturer')).trim(),
          lecturerPhone: existing?.lecturerPhone || '',
          lecturerEmail: existing?.lecturerEmail || '',
          teamsUrl: normalizeUrl(fd.get('teamsUrl')),
          dateRange: sessions.length ? `${formatDateVN(sessions[0].date)} - ${formatDateVN(sessions[sessions.length - 1].date)}` : (existing?.dateRange || ''),
          schedule: sessions.length
            ? [...new Set(sessions.map((s) => `${getWeekdayLabel(s.date)} Ca ${s.shift} (${s.isOnline ? 'Online' : s.room.replace('Hội trường ', '')})`))].join(' & ')
            : (existing?.schedule || ''),
          sessions,
          examDate: String(fd.get('examDate')),
          deadline: existing?.deadline || '',
          deadlineTitle: existing?.deadlineTitle || '',
          driveUrl: normalizeUrl(fd.get('driveUrl')),
          note: String(fd.get('note')).trim()
        };

        if (isEdit) {
          const idx = store.data.courses.findIndex((x) => x.id === existing.id);
          if (idx !== -1) store.data.courses[idx] = item;
        } else {
          store.data.courses.push(item);
        }
        store.saveData();
        closeModal();
        showToast(isEdit ? 'Đã cập nhật lịch học phần!' : 'Đã thêm môn học mới vào Lịch!', 'success');
        onSaved();
      });
    }
  });
}

// ============================================================
// Documents Library Tab (Tài liệu & Học liệu Lớp N1)
// ============================================================
function renderDocumentsTab(documents, courses, isAdmin) {
  const courseMap = new Map(courses.map((c) => [c.code, c]));

  const filtered = documents
    .filter((d) => acadState.docCourse === 'all' || d.courseCode === acadState.docCourse)
    .filter((d) => acadState.docCategory === 'all' || d.category === acadState.docCategory)
    .filter((d) => {
      if (!acadState.docSearch) return true;
      const q = normalizeText(acadState.docSearch);
      return normalizeText(`${d.title} ${d.description} ${d.courseCode} ${d.category} ${d.author}`).includes(q);
    })
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  return `
    <div class="toolbar">
      <div class="toolbar-row">
        <div class="search-box">
          ${ICONS.search}
          <input type="search" class="input" id="docSearch" placeholder="Tìm slide, giáo trình, biểu mẫu, đề cương..." value="${escapeHtml(acadState.docSearch)}" />
        </div>

        <select class="select select-inline" id="docCourseFilter" aria-label="Lọc theo môn học">
          <option value="all" ${acadState.docCourse === 'all' ? 'selected' : ''}>Môn học: Tất cả</option>
          ${courses.map((c) => `<option value="${escapeHtml(c.code)}" ${acadState.docCourse === c.code ? 'selected' : ''}>${escapeHtml(c.shortName || c.name)} (${escapeHtml(c.code)})</option>`).join('')}
          <option value="CHUNG" ${acadState.docCourse === 'CHUNG' ? 'selected' : ''}>Tài liệu chung / Viện SĐH</option>
        </select>

        <select class="select select-inline" id="docCatFilter" aria-label="Lọc theo loại tài liệu">
          <option value="all" ${acadState.docCategory === 'all' ? 'selected' : ''}>Loại: Tất cả</option>
          ${DOC_CATEGORIES.map((cat) => `<option value="${escapeHtml(cat)}" ${acadState.docCategory === cat ? 'selected' : ''}>${escapeHtml(cat)}</option>`).join('')}
        </select>
      </div>
      <div class="toolbar-row justify-between">
        <span class="badge badge-navy">Hiển thị ${filtered.length} / ${documents.length} tài liệu</span>
        ${(acadState.docSearch || acadState.docCourse !== 'all' || acadState.docCategory !== 'all')
          ? `<button type="button" class="btn btn-ghost btn-xs" id="btnResetDocFilter">Xóa bộ lọc</button>`
          : ''}
      </div>
    </div>

    ${filtered.length === 0
      ? `<div class="empty-state">Chưa có tài liệu nào phù hợp. ${isAdmin ? 'Bấm "+ Thêm tài liệu" để chia sẻ slide, link Google Drive hoặc biểu mẫu cho cả lớp!' : ''}</div>`
      : `<div class="three-col-grid">
          ${filtered.map((d) => {
            const crs = courseMap.get(d.courseCode);
            const courseLabel = crs ? `${crs.shortName || crs.name} (${crs.code})` : (d.courseCode === 'CHUNG' ? 'Tài liệu chung / Viện SĐH' : d.courseCode || 'Tài liệu lớp');
            return `
              <article class="card card-padded flex" style="flex-direction:column;gap:10px;">
                <div class="flex justify-between items-center gap-2 flex-wrap">
                  <span class="badge badge-navy">${escapeHtml(d.category || 'Tài liệu')}</span>
                  <span class="text-muted" style="font-size:0.78rem;">${formatDateVN(d.date)}</span>
                </div>

                <div>
                  <h3 style="font-size:1rem;color:var(--navy-900);line-height:1.35;margin-bottom:4px;">${escapeHtml(d.title)}</h3>
                  <div class="badge badge-info" style="font-size:0.72rem;">📚 ${escapeHtml(courseLabel)}</div>
                </div>

                <p style="font-size:0.86rem;color:var(--text-secondary);flex:1;">${escapeHtml(d.description || '')}</p>

                <div class="text-muted" style="font-size:0.76rem;">Đăng bởi: ${escapeHtml(d.author || 'Ban Cán Sự')}</div>

                <div class="flex items-center gap-2 flex-wrap" style="padding-top:10px;border-top:1px solid var(--border-color);">
                  ${d.url ? `
                    <a class="btn btn-primary btn-xs" href="${escapeHtml(normalizeUrl(d.url))}" target="_blank" rel="noopener">
                      ${ICONS.external} Mở tài liệu
                    </a>
                    <button type="button" class="btn btn-zalo btn-xs" data-copy-doc="${escapeHtml(d.id)}">
                      ${ICONS.copy} Copy Zalo
                    </button>
                  ` : ''}
                  ${isAdmin ? `
                    <button type="button" class="btn btn-ghost btn-xs" style="margin-left:auto;" data-edit-doc="${escapeHtml(d.id)}" title="Sửa">${ICONS.edit}</button>
                    <button type="button" class="btn btn-ghost btn-xs text-danger" data-del-doc="${escapeHtml(d.id)}" title="Xóa">${ICONS.trash}</button>
                  ` : ''}
                </div>
              </article>
            `;
          }).join('')}
        </div>`
    }
  `;
}

function bindDocumentHandlers(container, documents, courses) {
  const sInp = container.querySelector('#docSearch');
  sInp?.addEventListener('input', (e) => {
    acadState.docSearch = e.target.value;
    renderAcademics(container);
    const next = container.querySelector('#docSearch');
    if (next) {
      next.focus();
      next.setSelectionRange(next.value.length, next.value.length);
    }
  });

  container.querySelector('#docCourseFilter')?.addEventListener('change', (e) => {
    acadState.docCourse = e.target.value;
    renderAcademics(container);
  });

  container.querySelector('#docCatFilter')?.addEventListener('change', (e) => {
    acadState.docCategory = e.target.value;
    renderAcademics(container);
  });

  container.querySelector('#btnResetDocFilter')?.addEventListener('click', () => {
    acadState.docSearch = '';
    acadState.docCourse = 'all';
    acadState.docCategory = 'all';
    renderAcademics(container);
  });

  container.querySelectorAll('[data-copy-doc]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const d = documents.find((x) => x.id === btn.dataset.copyDoc);
      if (!d) return;
      const txt = `📂 TÀI LIỆU LỚP N1 (QLKT 32B): ${d.title}\n• Phân loại: ${d.category}\n• Ghi chú: ${d.description || '—'}\n🔗 Link truy cập: ${normalizeUrl(d.url)}`;
      await copyToClipboard(txt);
      showToast(`Đã copy link tài liệu "${d.title}" gửi Zalo!`, 'success');
    });
  });

  container.querySelector('#btnAddDocument')?.addEventListener('click', () => {
    openDocumentForm(null, courses, () => renderAcademics(container));
  });

  container.querySelectorAll('[data-edit-doc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const d = documents.find((x) => x.id === btn.dataset.editDoc);
      if (d) openDocumentForm(d, courses, () => renderAcademics(container));
    });
  });

  container.querySelectorAll('[data-del-doc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!confirm('Xóa tài liệu này khỏi kho học liệu lớp?')) return;
      store.data.documents = (store.data.documents || []).filter((x) => x.id !== btn.dataset.delDoc);
      store.saveData();
      showToast('Đã xóa tài liệu.', 'success');
      renderAcademics(container);
    });
  });
}

function openDocumentForm(existing, courses, onSaved) {
  const isEdit = Boolean(existing);
  openModal({
    title: isEdit ? 'Chỉnh sửa tài liệu học tập' : 'Thêm tài liệu học tập mới',
    large: true,
    bodyHtml: `
      <form id="docForm" class="form-grid">
        <div class="form-field">
          <label class="form-label">Tên tài liệu *</label>
          <input class="input" name="title" required value="${escapeHtml(existing?.title || '')}" placeholder="VD: Slide chương 1–3 môn Phương pháp NCKH (PDF)..." />
        </div>
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label class="form-label">Thuộc môn học</label>
            <select class="select" name="courseCode">
              ${courses.map((c) => `<option value="${escapeHtml(c.code)}" ${existing?.courseCode === c.code ? 'selected' : ''}>${escapeHtml(c.shortName || c.name)} (${escapeHtml(c.code)})</option>`).join('')}
              <option value="CHUNG" ${(!existing || existing.courseCode === 'CHUNG') ? 'selected' : ''}>Tài liệu chung / Viện SĐH</option>
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Phân loại tài liệu</label>
            <select class="select" name="category">
              ${DOC_CATEGORIES.map((cat) => `<option value="${escapeHtml(cat)}" ${existing?.category === cat ? 'selected' : ''}>${escapeHtml(cat)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-field">
          <label class="form-label">Đường dẫn tài liệu (Google Drive / OneDrive / MS Teams / PDF) *</label>
          <input class="input" type="text" name="url" required value="${escapeHtml(existing?.url || '')}" placeholder="https://drive.google.com/..." />
        </div>
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label class="form-label">Ngày cập nhật</label>
            <input class="input" type="date" name="date" value="${escapeHtml(existing?.date || getTodayISO())}" />
          </div>
          <div class="form-field">
            <label class="form-label">Người đăng</label>
            <input class="input" name="author" value="${escapeHtml(existing?.author || 'Trần Văn Thành (Lớp trưởng)')}" />
          </div>
        </div>
        <div class="form-field">
          <label class="form-label">Mô tả ngắn / Hướng dẫn sử dụng</label>
          <textarea class="textarea" name="description" placeholder="VD: Tài liệu đọc trước buổi thảo luận ngày 19/12...">${escapeHtml(existing?.description || '')}</textarea>
        </div>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-outline" id="btnCancelDoc">Hủy</button>
      <button type="submit" form="docForm" class="btn btn-primary">${isEdit ? 'Lưu tài liệu' : 'Thêm vào Kho Tài liệu'}</button>
    `,
    onOpen: (body, footer) => {
      footer.querySelector('#btnCancelDoc')?.addEventListener('click', closeModal);
      body.querySelector('#docForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const item = {
          id: existing?.id || uid('doc'),
          title: String(fd.get('title')).trim(),
          courseCode: String(fd.get('courseCode') || 'CHUNG'),
          category: String(fd.get('category') || 'Khác'),
          url: normalizeUrl(fd.get('url')),
          date: String(fd.get('date') || getTodayISO()),
          author: String(fd.get('author') || 'Ban Cán Sự').trim(),
          description: String(fd.get('description') || '').trim()
        };
        if (!Array.isArray(store.data.documents)) store.data.documents = [];
        if (isEdit) {
          const idx = store.data.documents.findIndex((x) => x.id === existing.id);
          if (idx !== -1) store.data.documents[idx] = item;
        } else {
          store.data.documents.unshift(item);
        }
        store.saveData();
        closeModal();
        showToast(isEdit ? 'Đã cập nhật tài liệu!' : 'Đã thêm tài liệu mới vào Kho Học liệu!', 'success');
        onSaved();
      });
    }
  });
}
