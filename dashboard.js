import { store } from '../store.js';
import { openModal, closeModal, showToast } from '../ui.js';
import {
  ICONS,
  escapeHtml,
  formatDateVN,
  formatDayMonth,
  getGeneration,
  getGenerationBadgeClass,
  getBirthdayRadar,
  buildBirthdayWishZalo,
  isProfileConnected,
  normalizeUrl,
  copyToClipboard,
  getTodayISO,
  uid
} from '../utils.js';

export function renderDashboard(container, navigate) {
  const students = store.students;
  const data = store.data;
  const isAdmin = store.isAdmin;

  const maleCount = students.filter((s) => s.gioiTinh === 'Nam').length;
  const femaleCount = students.length - maleCount;
  const gen8x = students.filter((s) => getGeneration(s.ngaySinh) === '8x').length;
  const gen9x = students.filter((s) => getGeneration(s.ngaySinh) === '9x').length;
  const gen2k = students.filter((s) => getGeneration(s.ngaySinh) === '2k').length;

  const activeCourses = (data.courses || []).filter((c) => c.status === 'Đang học' || c.status === 'Sắp học');
  const nextExamCourse = activeCourses
    .filter((c) => c.examDate)
    .sort((a, b) => a.examDate.localeCompare(b.examDate))[0];
  const upcomingCourseDeadlines = activeCourses
    .filter((c) => c.deadline)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
  const nextDeadline = upcomingCourseDeadlines[0];

  const upcomingEvents = (data.events || [])
    .filter((e) => e.status === 'Sắp tới')
    .sort((a, b) => a.date.localeCompare(b.date));
  const nextEvent = upcomingEvents[0];
  const nextEventGoing = nextEvent
    ? Object.values(nextEvent.attendance || {}).filter((v) => v === 'Có mặt' || v === 'Tham gia').length
    : 0;

  const radar = getBirthdayRadar(students);
  const pinnedAnnouncements = (data.announcements || [])
    .filter((a) => a.pinned)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3);

  const otherAnnouncementsCount = (data.announcements || []).length - pinnedAnnouncements.length;
  const connectedStudents = students.filter(isProfileConnected);
  const connectedPct = students.length ? Math.round((connectedStudents.length / students.length) * 100) : 0;

  container.innerHTML = `
    <section class="hero-banner">
      <div class="hero-kicker">★ TRƯỜNG ĐẠI HỌC THƯƠNG MẠI • TMU</div>
      <h2 class="hero-title">Chào mừng đến với ${escapeHtml(data.meta.className)}</h2>
      <p class="hero-desc">
        Không gian kết nối ${students.length} học viên từ 8x đến 2k — tập trung Danh bạ chuyên môn, Lịch sinh nhật, Giao lưu sự kiện và Thời khóa biểu học tập.
      </p>
      <div class="hero-actions">
        <button type="button" class="btn btn-gold btn-sm" data-nav="directory">
          ${ICONS.users} Danh bạ ${students.length} thành viên
        </button>
        <button type="button" class="btn btn-outline btn-sm" style="background:rgba(255,255,255,0.12);color:#fff;border-color:rgba(255,255,255,0.28);" data-nav="academics">
          ${ICONS.book} Xem Thời khóa biểu
        </button>
      </div>
    </section>

    <!-- 4 Quick KPIs -->
    <section class="kpi-grid" aria-label="Thống kê nhanh">
      <div class="kpi-card clickable" data-nav="directory">
        <div class="kpi-top">
          <span class="kpi-label">Sĩ số lớp học</span>
          <span class="kpi-icon navy">${ICONS.users}</span>
        </div>
        <div class="kpi-value">${students.length} học viên</div>
        <div class="kpi-sub">${maleCount} Nam · ${femaleCount} Nữ &nbsp;|&nbsp; ${gen8x} (8x) · ${gen9x} (9x) · ${gen2k} (2k)</div>
      </div>

      <div class="kpi-card clickable" data-nav="directory">
        <div class="kpi-top">
          <span class="kpi-label">Hồ sơ đã kết nối</span>
          <span class="kpi-icon green">${ICONS.check}</span>
        </div>
        <div class="kpi-value text-success">${connectedStudents.length}/${students.length}</div>
        <div class="kpi-sub">${connectedPct}% thành viên đã chia sẻ nghề nghiệp & sở thích</div>
      </div>

      <div class="kpi-card clickable" data-nav="academics">
        <div class="kpi-top">
          <span class="kpi-label">Học phần hiện tại / sắp tới</span>
          <span class="kpi-icon sky">${ICONS.book}</span>
        </div>
        <div class="kpi-value">${activeCourses.length} môn học</div>
        <div class="kpi-sub">
          ${nextExamCourse
            ? `Thi dự kiến: ${formatDateVN(nextExamCourse.examDate)} • ${escapeHtml(activeCourses.map((c) => c.code).join(', '))}`
            : (nextDeadline ? `Hạn gần nhất: ${formatDateVN(nextDeadline.deadline)} (${escapeHtml(nextDeadline.code)})` : 'Chưa có lịch học mới')
          }
        </div>
      </div>

      <div class="kpi-card clickable" data-nav="events">
        <div class="kpi-top">
          <span class="kpi-label">Sự kiện sắp tới</span>
          <span class="kpi-icon amber">${ICONS.calendar}</span>
        </div>
        <div class="kpi-value">${upcomingEvents.length} sự kiện</div>
        <div class="kpi-sub">
          ${nextEvent ? `${formatDateVN(nextEvent.date)} • ${nextEventGoing}/${students.length} có mặt` : 'Chưa có sự kiện mới'}
        </div>
      </div>
    </section>

    <!-- Quick MS Teams Online Classrooms Strip -->
    ${activeCourses.some((c) => c.teamsUrl) ? `
      <section class="card card-padded mb-3" style="background:linear-gradient(135deg,#eef2ff 0%,#ffffff 75%);border-color:#c7d2fe;">
        <div class="flex justify-between items-center flex-wrap gap-2 mb-2">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="live-dot"></span>
            <strong style="color:var(--navy-900);font-size:0.98rem;">💻 Link vào lớp học Online (MS Teams) — Lớp 32BQLKT.N1</strong>
          </div>
          <button type="button" class="btn btn-soft btn-xs" data-nav="academics">Xem chi tiết Thời khóa biểu &rarr;</button>
        </div>
        <div class="form-grid form-grid-2" style="gap:10px;">
          ${activeCourses.filter((c) => c.teamsUrl).map((c) => `
            <div class="flex justify-between items-center gap-2 flex-wrap" style="background:#fff;border:1px solid var(--border-color);border-radius:12px;padding:10px 14px;">
              <div style="min-width:0;">
                <div class="font-bold" style="color:var(--navy-900);font-size:0.92rem;">${escapeHtml(c.name)}</div>
                <div class="text-muted" style="font-size:0.78rem;">${escapeHtml(c.lecturer)} • ${escapeHtml(c.schedule)}</div>
              </div>
              <div class="flex gap-1 flex-wrap">
                <a class="btn btn-teams btn-xs" href="${escapeHtml(normalizeUrl(c.teamsUrl))}" target="_blank" rel="noopener">
                  ${ICONS.external} Vào MS Teams
                </a>
                <button type="button" class="btn btn-outline btn-xs" data-dash-copy-teams="${escapeHtml(c.id)}" title="Copy link MS Teams">${ICONS.copy}</button>
              </div>
            </div>
          `).join('')}
        </div>
      </section>
    ` : ''}

    <div class="two-col-grid">
      <!-- Pinned Announcements -->
      <section class="card">
        <div class="card-header">
          <h3 class="card-title">${ICONS.pin} Bảng tin & Thông báo ghim (Top 3)</h3>
          <div class="flex gap-1 items-center">
            ${otherAnnouncementsCount > 0 ? `<button type="button" class="btn btn-ghost btn-xs" id="btnViewAllAnn">Xem tất cả (${data.announcements.length})</button>` : ''}
            ${isAdmin ? `<button type="button" class="btn btn-primary btn-xs" id="btnAddAnnouncement">${ICONS.plus} Đăng tin</button>` : ''}
          </div>
        </div>
        <div class="card-body">
          ${pinnedAnnouncements.length === 0
            ? `<div class="empty-state">Chưa có thông báo ghim nào từ Ban Cán Sự.</div>`
            : pinnedAnnouncements.map((ann) => renderAnnouncementItem(ann, isAdmin)).join('')
          }
        </div>
      </section>

      <!-- Birthday Radar -->
      <section class="card">
        <div class="card-header">
          <h3 class="card-title">${ICONS.cake} Radar Sinh nhật (Tháng ${radar.currentMonth})</h3>
          <button type="button" class="btn btn-soft btn-xs" data-nav="birthdays">Lịch 12 tháng &rarr;</button>
        </div>
        <div class="card-body">
          ${renderRadarSection('🎂 Sinh nhật HÔM NAY', radar.todayList, true)}
          ${renderRadarSection('🎈 Sắp tới trong 7 ngày', radar.weekList, false)}
          ${renderRadarSection(`📅 Tất cả sinh nhật Tháng ${radar.currentMonth}`, radar.monthList, false, true)}
        </div>
      </section>
    </div>

    <!-- Community Connection Spotlight -->
    <section class="card mt-3">
      <div class="card-header">
        <div>
          <h3 class="card-title">${ICONS.users} Góc Kết nối thành viên Lớp N1</h3>
          <div class="text-muted" style="font-size:0.82rem;margin-top:2px;">
            ${connectedStudents.length}/${students.length} thành viên (${connectedPct}%) đã chia sẻ thông tin nghề nghiệp & sở thích để dễ giao lưu
          </div>
        </div>
        <div class="flex gap-2 flex-wrap">
          <button type="button" class="btn btn-soft btn-xs" data-nav="directory">Xem đủ ${students.length} người &rarr;</button>
        </div>
      </div>
      <div class="card-body">
        <div class="progress-track mb-3">
          <div class="progress-fill" style="width:${Math.max(connectedPct, 4)}%;"></div>
        </div>
        ${connectedStudents.length === 0
          ? `<div class="empty-state">Chưa có thành viên nào cập nhật thông tin kết nối. Hãy là người đầu tiên chia sẻ!</div>`
          : `<div class="three-col-grid">
              ${connectedStudents.slice(0, 6).map((s) => `
                <div style="background:var(--bg-subtle);border:1px solid var(--border-color);border-radius:12px;padding:12px 14px;">
                  <div class="flex items-center justify-between gap-2 mb-1">
                    <strong style="color:var(--navy-900);">${escapeHtml(s.hoTen)}</strong>
                    <span class="badge ${getGenerationBadgeClass(getGeneration(s.ngaySinh))}">${getGeneration(s.ngaySinh)}</span>
                  </div>
                  ${s.vaiTro !== 'Thành viên' ? `<span class="badge badge-gold mb-2">★ ${escapeHtml(s.vaiTro)}</span>` : ''}
                  ${s.coQuan ? `<div style="font-size:0.83rem;color:var(--text-secondary);">🏢 ${escapeHtml(s.coQuan)}</div>` : ''}
                  ${s.linhVuc ? `<div style="font-size:0.83rem;color:var(--navy-700);font-weight:600;">💼 ${escapeHtml(s.linhVuc)}</div>` : ''}
                  ${s.queQuan ? `<div style="font-size:0.82rem;color:var(--text-muted);">📍 Quê quán: ${escapeHtml(s.queQuan)}</div>` : ''}
                  ${(s.soThich || []).length ? `<div class="flex gap-1 flex-wrap mt-2">${s.soThich.map((h) => `<span class="chip">${escapeHtml(h)}</span>`).join('')}</div>` : ''}
                </div>
              `).join('')}
            </div>`
        }
      </div>
    </section>
  `;

  // Navigation clicks
  container.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.dataset.nav));
  });

  // Quick copy MS Teams link from Dashboard
  container.querySelectorAll('[data-dash-copy-teams]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const c = (store.data.courses || []).find((x) => x.id === btn.dataset.dashCopyTeams);
      if (!c || !c.teamsUrl) return;
      await copyToClipboard(`💻 Link học Online MS Teams — ${c.name} (${c.classCode || c.code})\n👨‍🏫 GV: ${c.lecturer}\n🔗 ${normalizeUrl(c.teamsUrl)}`);
      showToast(`Đã copy link MS Teams môn ${c.name}!`, 'success');
    });
  });

  // Copy birthday wish buttons
  container.querySelectorAll('[data-copy-wish]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const mhv = btn.dataset.copyWish;
      const student = store.students.find((s) => s.mhv === mhv);
      if (!student) return;
      const wish = buildBirthdayWishZalo(student);
      await copyToClipboard(wish);
      showToast(`Đã copy lời chúc Zalo cho ${student.hoTen}!`, 'success');
    });
  });

  // View all announcements (with Admin edit/delete support!)
  container.querySelector('#btnViewAllAnn')?.addEventListener('click', () => {
    openModal({
      title: `Tất cả thông báo lớp (${data.announcements.length})`,
      large: true,
      bodyHtml: (data.announcements || [])
        .slice()
        .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.date.localeCompare(a.date))
        .map((ann) => renderAnnouncementItem(ann, isAdmin))
        .join(''),
      onOpen: (body) => {
        body.querySelectorAll('[data-edit-ann]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const ann = data.announcements.find((a) => a.id === btn.dataset.editAnn);
            if (ann) {
              closeModal();
              openAnnouncementForm(ann, () => renderDashboard(container, navigate));
            }
          });
        });
        body.querySelectorAll('[data-del-ann]').forEach((btn) => {
          btn.addEventListener('click', () => {
            if (!confirm('Xóa thông báo này khỏi bảng tin lớp?')) return;
            data.announcements = data.announcements.filter((a) => a.id !== btn.dataset.delAnn);
            store.saveData();
            closeModal();
            showToast('Đã xóa thông báo.', 'success');
            renderDashboard(container, navigate);
          });
        });
      }
    });
  });

  // Admin announcement CRUD
  container.querySelector('#btnAddAnnouncement')?.addEventListener('click', () => {
    openAnnouncementForm(null, () => renderDashboard(container, navigate));
  });

  container.querySelectorAll('[data-edit-ann]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ann = data.announcements.find((a) => a.id === btn.dataset.editAnn);
      if (ann) openAnnouncementForm(ann, () => renderDashboard(container, navigate));
    });
  });

  container.querySelectorAll('[data-del-ann]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!confirm('Xóa thông báo này khỏi bảng tin lớp?')) return;
      data.announcements = data.announcements.filter((a) => a.id !== btn.dataset.delAnn);
      store.saveData();
      showToast('Đã xóa thông báo.', 'success');
      renderDashboard(container, navigate);
    });
  });
}

function renderAnnouncementItem(ann, isAdmin) {
  const catClass =
    ann.category === 'Học tập' ? 'badge-info' :
    ann.category === 'Sự kiện' ? 'badge-gold' :
    ann.category === 'Tài chính' ? 'badge-success' : 'badge-navy';

  return `
    <article class="announcement-item ${ann.pinned ? 'pinned' : ''}">
      <div class="flex justify-between items-center gap-2 flex-wrap mb-2">
        <div class="flex items-center gap-1 flex-wrap">
          ${ann.pinned ? `<span class="badge badge-gold">📌 Ghim</span>` : ''}
          <span class="badge ${catClass}">${escapeHtml(ann.category)}</span>
          <span class="text-muted" style="font-size:0.78rem;">${formatDateVN(ann.date)}</span>
        </div>
        ${isAdmin ? `
          <div class="flex gap-1">
            <button type="button" class="btn btn-ghost btn-xs" data-edit-ann="${escapeHtml(ann.id)}" title="Sửa">${ICONS.edit}</button>
            <button type="button" class="btn btn-ghost btn-xs text-danger" data-del-ann="${escapeHtml(ann.id)}" title="Xóa">${ICONS.trash}</button>
          </div>
        ` : ''}
      </div>
      <h4 style="font-size:0.97rem;color:var(--navy-900);margin-bottom:6px;">${escapeHtml(ann.title)}</h4>
      <p style="font-size:0.87rem;color:var(--text-secondary);">${escapeHtml(ann.content)}</p>
      <div class="text-muted mt-1" style="font-size:0.77rem;">Người đăng: ${escapeHtml(ann.author)}</div>
    </article>
  `;
}

function renderRadarSection(title, list, isToday, compact = false) {
  if (!list.length) {
    if (isToday) {
      return `
        <div class="radar-group">
          <div class="radar-label">${title}</div>
          <div class="text-muted" style="font-size:0.84rem;padding:6px 0;">Hôm nay chưa có thành viên nào sinh nhật.</div>
        </div>
      `;
    }
    return '';
  }

  return `
    <div class="radar-group">
      <div class="radar-label">${title} (${list.length})</div>
      ${list.map((s) => {
        const gen = getGeneration(s.ngaySinh);
        const dayBadge = s._daysLeft === 0
          ? `<span class="badge badge-gold">Hôm nay!</span>`
          : (s._daysLeft > 0 && s._daysLeft <= 7)
            ? `<span class="badge badge-info">Còn ${s._daysLeft} ngày</span>`
            : `<span class="badge badge-neutral">Ngày ${formatDayMonth(s.ngaySinh)}</span>`;

        return `
          <div class="radar-item ${s._daysLeft === 0 ? 'today' : ''}">
            <div style="min-width:0;">
              <div class="flex items-center gap-1 flex-wrap">
                <strong style="color:var(--navy-900);font-size:0.92rem;">${escapeHtml(s.hoTen)}</strong>
                <span class="badge ${getGenerationBadgeClass(gen)}">${gen}</span>
                ${dayBadge}
              </div>
              ${!compact ? `<div class="text-muted" style="font-size:0.78rem;margin-top:2px;">${formatDateVN(s.ngaySinh)} • ${escapeHtml(s.linhVuc || '')}</div>` : ''}
            </div>
            <button type="button" class="btn btn-zalo btn-xs" data-copy-wish="${escapeHtml(s.mhv)}" title="Copy lời chúc Zalo">
              ${ICONS.copy} Copy Zalo
            </button>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function openAnnouncementForm(existing, onSaved) {
  const isEdit = Boolean(existing);
  openModal({
    title: isEdit ? 'Chỉnh sửa thông báo' : 'Đăng thông báo mới từ Ban Cán Sự',
    bodyHtml: `
      <form id="annForm" class="form-grid">
        <div class="form-field">
          <label class="form-label">Tiêu đề thông báo *</label>
          <input class="input" name="title" required value="${escapeHtml(existing?.title || '')}" placeholder="VD: Lịch thi hết môn Kinh tế Vĩ mô..." />
        </div>
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label class="form-label">Phân loại</label>
            <select class="select" name="category">
              ${['Học tập', 'Sự kiện', 'Thông báo chung'].map((c) => `<option value="${c}" ${existing?.category === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Ngày đăng</label>
            <input class="input" type="date" name="date" value="${escapeHtml(existing?.date || getTodayISO())}" />
          </div>
        </div>
        <div class="form-field">
          <label class="form-label">Người đăng</label>
          <input class="input" name="author" value="${escapeHtml(existing?.author || 'Ban Cán Sự Lớp N1')}" />
        </div>
        <div class="form-field">
          <label class="form-label">Nội dung chi tiết *</label>
          <textarea class="textarea" name="content" required placeholder="Nhập nội dung thông báo rõ ràng...">${escapeHtml(existing?.content || '')}</textarea>
        </div>
        <label class="flex items-center gap-2" style="cursor:pointer;">
          <input type="checkbox" name="pinned" ${existing ? (existing.pinned ? 'checked' : '') : 'checked'} />
          <span class="form-label">Ghim lên Bảng tin Trang chủ (Top 3)</span>
        </label>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-outline" id="btnCancelAnn">Hủy</button>
      <button type="submit" form="annForm" class="btn btn-primary">${isEdit ? 'Lưu thay đổi' : 'Đăng thông báo'}</button>
    `,
    onOpen: (body, footer) => {
      footer.querySelector('#btnCancelAnn')?.addEventListener('click', closeModal);
      body.querySelector('#annForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const item = {
          id: existing?.id || uid('ann'),
          title: String(fd.get('title')).trim(),
          category: String(fd.get('category')),
          date: String(fd.get('date')) || getTodayISO(),
          author: String(fd.get('author')).trim() || 'Ban Cán Sự',
          content: String(fd.get('content')).trim(),
          pinned: fd.get('pinned') === 'on'
        };
        if (isEdit) {
          const idx = store.data.announcements.findIndex((a) => a.id === existing.id);
          if (idx !== -1) store.data.announcements[idx] = item;
        } else {
          store.data.announcements.unshift(item);
        }
        store.saveData();
        closeModal();
        showToast(isEdit ? 'Đã cập nhật thông báo.' : 'Đã đăng thông báo mới!', 'success');
        onSaved();
      });
    }
  });
}
