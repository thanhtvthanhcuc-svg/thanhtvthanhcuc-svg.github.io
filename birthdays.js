import { store } from '../store.js';
import { showToast } from '../ui.js';
import {
  ICONS,
  escapeHtml,
  formatDayMonth,
  parseBirthMonthDay,
  getGeneration,
  getGenerationBadgeClass,
  buildBirthdayWishZalo,
  buildMonthlyBirthdayWishZalo,
  copyToClipboard
} from '../utils.js';

const bdayState = {
  monthFilter: 'all'
};

export function renderBirthdays(container) {
  const students = store.students;
  const currentMonth = new Date().getMonth() + 1;
  const currentMonthMembers = getStudentsByMonth(students, currentMonth);

  container.innerHTML = `
    <div class="toolbar">
      <div class="toolbar-row justify-between">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="badge badge-navy">${ICONS.cake} Tổng hợp 12 tháng (${students.length} học viên)</span>
          <span class="badge badge-gold">Tháng ${currentMonth} (Hiện tại): ${currentMonthMembers.length} sinh nhật</span>
        </div>

        <div class="flex items-center gap-2 flex-wrap">
          ${currentMonthMembers.length ? `
            <button type="button" class="btn btn-zalo btn-sm" id="btnCopyCurrentMonth">
              ${ICONS.copy} Copy lời chúc Tháng ${currentMonth}
            </button>
          ` : ''}
          <select class="select select-inline" id="bdayMonthSelect" aria-label="Lọc theo tháng">
            <option value="all">Xem cả 12 tháng</option>
            ${Array.from({ length: 12 }, (_, i) => i + 1).map((m) =>
              `<option value="${m}" ${String(bdayState.monthFilter) === String(m) ? 'selected' : ''}>Tháng ${m}${m === currentMonth ? ' (Hiện tại)' : ''}</option>`
            ).join('')}
          </select>
        </div>
      </div>
    </div>

    ${renderBirthdayCalendar(students, currentMonth)}
  `;

  container.querySelector('#bdayMonthSelect')?.addEventListener('change', (e) => {
    bdayState.monthFilter = e.target.value;
    renderBirthdays(container);
  });

  container.querySelector('#btnCopyCurrentMonth')?.addEventListener('click', async () => {
    await copyToClipboard(buildMonthlyBirthdayWishZalo(currentMonth, currentMonthMembers));
    showToast(`Đã copy lời chúc sinh nhật gộp Tháng ${currentMonth} gửi Zalo!`, 'success');
  });

  container.querySelectorAll('[data-copy-month]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const m = Number(btn.dataset.copyMonth);
      const members = getStudentsByMonth(store.students, m);
      if (!members.length) return;
      await copyToClipboard(buildMonthlyBirthdayWishZalo(m, members));
      showToast(`Đã copy lời chúc sinh nhật gộp Tháng ${m} gửi Zalo!`, 'success');
    });
  });

  container.querySelectorAll('[data-copy-one]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const s = store.students.find((x) => x.mhv === btn.dataset.copyOne);
      if (!s) return;
      await copyToClipboard(buildBirthdayWishZalo(s));
      showToast(`Đã copy lời chúc riêng cho ${s.hoTen}!`, 'success');
    });
  });
}

function getStudentsByMonth(students, month) {
  return students
    .map((s) => ({ ...s, _md: parseBirthMonthDay(s.ngaySinh) }))
    .filter((s) => s._md && s._md.month === month)
    .sort((a, b) => a._md.day - b._md.day);
}

function renderBirthdayCalendar(students, currentMonth) {
  const months = bdayState.monthFilter === 'all'
    ? Array.from({ length: 12 }, (_, i) => i + 1)
    : [Number(bdayState.monthFilter)];

  return `
    <div class="month-grid">
      ${months.map((m) => {
        const list = getStudentsByMonth(students, m);
        const isCurrent = m === currentMonth;
        return `
          <section class="month-card ${isCurrent ? 'current-month' : ''}">
            <div class="month-card-head">
              <div class="flex items-center gap-1 flex-wrap">
                <strong style="color:var(--navy-900);font-size:0.98rem;white-space:nowrap;">Tháng ${m}</strong>
                ${isCurrent ? `<span class="badge badge-gold">Tháng này</span>` : ''}
                <span class="badge badge-navy">${list.length} HV</span>
              </div>
              ${list.length ? `
                <button type="button" class="btn btn-zalo btn-xs" data-copy-month="${m}" title="Copy lời chúc cả tháng">
                  ${ICONS.copy} Chúc cả tháng
                </button>
              ` : ''}
            </div>
            <div class="month-card-body">
              ${list.length === 0
                ? `<div class="text-muted" style="font-size:0.84rem;padding:8px 0;">Không có thành viên sinh nhật trong tháng này.</div>`
                : list.map((s) => {
                  const gen = getGeneration(s.ngaySinh);
                  return `
                    <div class="flex items-center justify-between gap-2" style="padding:7px 8px;border-radius:10px;background:var(--bg-subtle);">
                      <div style="min-width:0;">
                        <div class="flex items-center gap-1 flex-wrap">
                          <span class="badge badge-neutral">${formatDayMonth(s.ngaySinh)}</span>
                          <strong style="font-size:0.89rem;color:var(--navy-900);">${escapeHtml(s.hoTen)}</strong>
                          <span class="badge ${getGenerationBadgeClass(gen)}">${gen}</span>
                        </div>
                        <div class="text-muted" style="font-size:0.76rem;margin-top:2px;">${escapeHtml(s.linhVuc || s.mhv)}</div>
                      </div>
                      <button type="button" class="btn btn-ghost btn-xs" data-copy-one="${escapeHtml(s.mhv)}" title="Copy lời chúc riêng">
                        ${ICONS.copy}
                      </button>
                    </div>
                  `;
                }).join('')
              }
            </div>
          </section>
        `;
      }).join('')}
    </div>
  `;
}
