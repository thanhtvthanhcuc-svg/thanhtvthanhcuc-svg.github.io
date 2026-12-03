import { store } from './store.js';
import { initModalEvents, openModal, closeModal, showToast } from './ui.js';
import { ICONS, downloadFile, escapeHtml } from './utils.js';

import { renderDashboard } from './views/dashboard.js';
import { renderDirectory } from './views/directory.js';
import { renderBirthdays } from './views/birthdays.js';
import { renderEvents } from './views/events.js';
import { renderAcademics } from './views/academics.js';

const ROUTES = [
  {
    id: 'dashboard',
    label: 'Trang chủ',
    shortLabel: 'Tổng quan',
    title: 'Tổng quan Lớp N1 - Cao học QLKT 32B',
    subtitle: 'Thống kê nhanh, Radar sinh nhật và Thông báo ghim từ Ban Cán Sự',
    icon: ICONS.dashboard,
    render: renderDashboard
  },
  {
    id: 'directory',
    label: 'Danh bạ Kết nối',
    shortLabel: 'Danh bạ',
    title: 'Danh bạ Kết nối (Mini-LinkedIn Lớp N1)',
    subtitle: 'Tra cứu, lọc theo thế hệ 8x/9x/2k, ngành nghề, sở thích và kết nối Zalo nhanh',
    icon: ICONS.users,
    render: renderDirectory
  },
  {
    id: 'birthdays',
    label: 'Lịch Sinh nhật',
    shortLabel: 'Sinh nhật',
    title: 'Lịch Sinh nhật 12 tháng — Lớp N1 (QLKT 32B)',
    subtitle: 'Tổng hợp sinh nhật các thành viên theo tháng kèm lời chúc Zalo nhanh',
    icon: ICONS.cake,
    render: renderBirthdays
  },
  {
    id: 'events',
    label: 'Giao lưu & Sự kiện',
    shortLabel: 'Sự kiện',
    title: 'Event Hub — Giao lưu & Sự kiện Lớp N1',
    subtitle: 'Lịch gặp mặt, địa điểm Google Maps, Album kỷ niệm và Điểm danh chốt bàn',
    icon: ICONS.calendar,
    render: renderEvents
  },
  {
    id: 'academics',
    label: 'Học tập & Chia nhóm',
    shortLabel: 'Học tập',
    title: 'Thời khóa biểu, Học tập & Chia nhóm thông minh',
    subtitle: 'Lịch học, giảng viên, link MS Teams, tài liệu và chia nhóm cân bằng 8x/9x/2k',
    icon: ICONS.book,
    render: renderAcademics
  }
];

let currentRoute = 'dashboard';

function getRouteFromHash() {
  const hash = (window.location.hash || '').replace('#', '').trim();
  return ROUTES.some((r) => r.id === hash) ? hash : 'dashboard';
}

function navigate(routeId) {
  if (!ROUTES.some((r) => r.id === routeId)) routeId = 'dashboard';
  currentRoute = routeId;
  if (window.location.hash !== `#${routeId}`) {
    history.replaceState(null, '', `#${routeId}`);
  }
  renderShell();
  renderCurrentView();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderShell() {
  const route = ROUTES.find((r) => r.id === currentRoute) || ROUTES[0];
  const isAdmin = store.isAdmin;

  // Titles
  document.getElementById('desktopPageTitle').textContent = route.title;
  document.getElementById('desktopPageSubtitle').textContent = route.subtitle;
  document.getElementById('mobilePageTitle').textContent = route.label;

  // Sidebar Nav
  const sidebarNav = document.getElementById('sidebarNav');
  sidebarNav.innerHTML = ROUTES.map((r) => `
    <button type="button" class="sidebar-nav-item ${r.id === currentRoute ? 'active' : ''}" data-route="${r.id}">
      ${r.icon}
      <span>${r.label}</span>
      ${r.id === 'directory' ? `<span class="sidebar-nav-badge">${store.students.length}</span>` : ''}
    </button>
  `).join('');

  sidebarNav.querySelectorAll('[data-route]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.route));
  });

  // Mobile Bottom Nav
  const bottomNav = document.getElementById('bottomNav');
  bottomNav.innerHTML = ROUTES.map((r) => `
    <button type="button" class="bottom-nav-item ${r.id === currentRoute ? 'active' : ''}" data-route="${r.id}">
      ${r.icon}
      <span>${r.shortLabel}</span>
    </button>
  `).join('');

  bottomNav.querySelectorAll('[data-route]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.route));
  });

  // Role Badges & Buttons
  const roleBadge = document.getElementById('topbarRoleBadge');
  roleBadge.className = `role-status-badge ${isAdmin ? 'admin' : 'member'}`;
  roleBadge.innerHTML = isAdmin
    ? `${ICONS.shield} <span>Ban Cán Sự (Admin)</span>`
    : `${ICONS.users} <span>Thành viên (Chỉ xem)</span>`;

  const sidebarRoleBtn = document.getElementById('sidebarRoleBtn');
  sidebarRoleBtn.className = `role-toggle-btn ${isAdmin ? 'is-admin' : ''}`;
  sidebarRoleBtn.innerHTML = isAdmin
    ? `${ICONS.shield} Thoát chế độ Ban Cán Sự`
    : `${ICONS.lock} Đăng nhập Ban Cán Sự`;

  const topbarRoleBtn = document.getElementById('topbarRoleBtn');
  topbarRoleBtn.innerHTML = isAdmin ? 'Thoát Admin' : `${ICONS.lock} Ban Cán Sự`;

  document.getElementById('adminBanner').hidden = !isAdmin;
  document.getElementById('sidebarAdminTools').hidden = !isAdmin;
}

function renderCurrentView() {
  const main = document.getElementById('mainContent');
  const route = ROUTES.find((r) => r.id === currentRoute) || ROUTES[0];
  route.render(main, navigate);
}

function handleRoleToggle() {
  if (store.isAdmin) {
    store.logoutAdmin();
    showToast('Đã chuyển về chế độ Thành viên (Chỉ xem công khai).', 'info');
    renderShell();
    renderCurrentView();
    return;
  }

  openModal({
    title: 'Đăng nhập Chế độ Ban Cán Sự (Admin)',
    bodyHtml: `
      <p style="font-size:0.9rem;color:var(--text-secondary);margin-bottom:14px;">
        Dành cho <strong>Lớp trưởng và Ban Cán Sự</strong> để thêm/sửa/xóa thông báo, thời khóa biểu, danh bạ và điểm danh sự kiện.
      </p>
      <div class="card card-padded mb-3" style="background:var(--gold-50);border-color:#fcd34d;font-size:0.84rem;color:#78350f;">
        🔑 <strong>Mã PIN mặc định dùng thử:</strong> <code>${escapeHtml(store.data.meta.adminPin || '322026')}</code> (có thể đổi trong Cài đặt sau khi đăng nhập).
      </div>
      <form id="pinForm" class="form-grid">
        <div class="form-field">
          <label class="form-label" for="adminPinInput">Nhập mã PIN Ban Cán Sự</label>
          <input class="input" id="adminPinInput" type="password" inputmode="numeric" autocomplete="off" required placeholder="Nhập mã PIN..." />
        </div>
        <div id="pinError" class="text-danger" style="font-size:0.84rem;" hidden>Mã PIN không chính xác, vui lòng kiểm tra lại!</div>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-outline" id="btnCancelPin">Đóng</button>
      <button type="submit" form="pinForm" class="btn btn-gold">${ICONS.lock} Mở khóa Ban Cán Sự</button>
    `,
    onOpen: (body, footer) => {
      const input = body.querySelector('#adminPinInput');
      const err = body.querySelector('#pinError');
      setTimeout(() => input?.focus(), 60);
      footer.querySelector('#btnCancelPin')?.addEventListener('click', closeModal);
      body.querySelector('#pinForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (store.loginAdmin(input.value)) {
          closeModal();
          showToast('Đăng nhập Ban Cán Sự thành công!', 'success');
          renderShell();
          renderCurrentView();
        } else {
          err.hidden = false;
          input.select();
        }
      });
    }
  });
}

function openAdminSettingsModal() {
  openModal({
    title: 'Cài đặt Ban Cán Sự & Sao lưu Dữ liệu',
    bodyHtml: `
      <form id="pinChangeForm" class="form-grid mb-3">
        <div class="form-field">
          <label class="form-label">Đổi mã PIN Ban Cán Sự (tối thiểu 4 ký tự)</label>
          <div class="flex gap-2">
            <input class="input" name="newPin" minlength="4" required placeholder="Nhập mã PIN mới..." />
            <button type="submit" class="btn btn-primary">Lưu PIN</button>
          </div>
        </div>
      </form>

      <div class="card card-padded" style="background:var(--bg-subtle);">
        <h4 style="font-size:0.95rem;color:var(--navy-900);margin-bottom:8px;">Quản lý & Đồng bộ file dữ liệu</h4>
        <p class="text-secondary mb-2" style="font-size:0.84rem;">
          Xuất toàn bộ dữ liệu hiện tại ra JSON để lưu trữ định kỳ hoặc cập nhật lên thư mục <code>data/</code> khi triển khai web.
        </p>
        <div class="flex gap-2 flex-wrap mb-3">
          <button type="button" class="btn btn-outline btn-sm" id="btnDlStudents">${ICONS.download} Tải students.json</button>
          <button type="button" class="btn btn-outline btn-sm" id="btnDlPortal">${ICONS.download} Tải portal-data.json</button>
          <button type="button" class="btn btn-ghost btn-sm text-danger" id="btnResetAll">Khôi phục dữ liệu mẫu gốc</button>
        </div>
        <div class="form-field" style="padding-top:10px;border-top:1px solid var(--border-color);">
          <label class="form-label" for="restoreBackupInput">Phục hồi từ file sao lưu toàn bộ (backup-lop-n1-qlkt32b.json)</label>
          <input type="file" class="input" id="restoreBackupInput" accept=".json,application/json" />
        </div>
      </div>
    `,
    footerHtml: `<button type="button" class="btn btn-primary" id="btnCloseSet">Đóng</button>`,
    onOpen: (body, footer) => {
      footer.querySelector('#btnCloseSet')?.addEventListener('click', closeModal);
      body.querySelector('#pinChangeForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        if (store.updateAdminPin(fd.get('newPin'))) {
          showToast('Đã cập nhật mã PIN Ban Cán Sự mới!', 'success');
          e.target.reset();
        }
      });
      body.querySelector('#btnDlStudents')?.addEventListener('click', () => {
        downloadFile('students.json', JSON.stringify(store.students, null, 2));
        showToast('Đã tải file students.json.', 'success');
      });
      body.querySelector('#btnDlPortal')?.addEventListener('click', () => {
        downloadFile('portal-data.json', JSON.stringify(store.data, null, 2));
        showToast('Đã tải file portal-data.json.', 'success');
      });
      body.querySelector('#btnResetAll')?.addEventListener('click', async () => {
        if (!confirm('Khôi phục toàn bộ dữ liệu về bản mẫu ban đầu? Các chỉnh sửa lưu trên trình duyệt sẽ bị xóa.')) return;
        await store.resetToSeed();
        closeModal();
        showToast('Đã khôi phục dữ liệu mẫu gốc.', 'info');
        renderShell();
        renderCurrentView();
      });
      body.querySelector('#restoreBackupInput')?.addEventListener('change', async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        try {
          const parsed = JSON.parse(await f.text());
          if (!store.restoreFullBackup(parsed)) throw new Error('Định dạng file sao lưu không hợp lệ.');
          closeModal();
          showToast('Đã phục hồi toàn bộ dữ liệu từ file sao lưu!', 'success');
          renderShell();
          renderCurrentView();
        } catch (err) {
          showToast(`Lỗi phục hồi: ${err.message}`, 'error');
        }
      });
    }
  });
}

async function bootstrap() {
  initModalEvents();

  document.getElementById('sidebarRoleBtn')?.addEventListener('click', handleRoleToggle);
  document.getElementById('topbarRoleBtn')?.addEventListener('click', handleRoleToggle);
  document.getElementById('btnExitAdmin')?.addEventListener('click', handleRoleToggle);
  document.getElementById('btnAdminSettings')?.addEventListener('click', openAdminSettingsModal);

  document.getElementById('btnExportAllBackup')?.addEventListener('click', () => {
    downloadFile(
      'backup-lop-n1-qlkt32b.json',
      JSON.stringify({ students: store.students, portalData: store.data }, null, 2)
    );
    showToast('Đã tải bản sao lưu JSON toàn bộ hệ thống!', 'success');
  });

  document.getElementById('btnResetDemoData')?.addEventListener('click', async () => {
    if (!confirm('Khôi phục dữ liệu mẫu gốc từ thư mục data/?')) return;
    await store.resetToSeed();
    showToast('Đã khôi phục dữ liệu gốc.', 'info');
    renderShell();
    renderCurrentView();
  });

  window.addEventListener('hashchange', () => {
    currentRoute = getRouteFromHash();
    renderShell();
    renderCurrentView();
  });

  try {
    await store.init();
    currentRoute = getRouteFromHash();
    renderShell();
    renderCurrentView();
  } catch (err) {
    document.getElementById('mainContent').innerHTML = `
      <div class="card card-padded" style="max-width:600px;margin:40px auto;border-color:#fecaca;background:var(--danger-50);">
        <h2 class="text-danger mb-2">Không thể tải dữ liệu JSON</h2>
        <p style="font-size:0.9rem;">Vui lòng chạy ứng dụng qua máy chủ web nội bộ (ví dụ: <code>python3 -m http.server 8080</code> hoặc mở bằng Live Server / triển khai lên Netlify) để trình duyệt đọc được thư mục <code>data/</code>.</p>
        <p class="text-muted mt-2" style="font-size:0.8rem;">Chi tiết lỗi: ${escapeHtml(err.message)}</p>
      </div>
    `;
  }
}

bootstrap();
