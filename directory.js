import { store } from '../store.js';
import { openModal, closeModal, showToast } from '../ui.js';
import {
  ICONS,
  escapeHtml,
  normalizeText,
  formatDateVN,
  getGeneration,
  getGenerationBadgeClass,
  getInitials,
  getDuplicateNameSet,
  getEffectiveWarnings,
  isProfileConnected,
  buildMemberIntroZalo,
  buildProfileCalloutZalo,
  studentsToCSV,
  parseCSV,
  downloadFile,
  normalizeUrl,
  copyToClipboard
} from '../utils.js';

const viewState = {
  mode: 'card', // 'card' | 'table'
  search: '',
  generation: 'all',
  field: 'all',
  hobby: 'all',
  connectFilter: 'all', // 'all' | 'connected' | 'missing'
  onlyWarnings: false
};

export function renderDirectory(container) {
  const students = store.students;
  const isAdmin = store.isAdmin;
  const dupSet = getDuplicateNameSet(students);

  const connectedCount = students.filter(isProfileConnected).length;
  const connectedPct = students.length ? Math.round((connectedCount / students.length) * 100) : 0;

  const fields = [...new Set(students.map((s) => s.linhVuc).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
  const hobbies = [...new Set(students.flatMap((s) => s.soThich || []).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
  const warningTotal = students.filter((s) => getEffectiveWarnings(s, dupSet).length > 0).length;

  const filtered = students.filter((s) => {
    const gen = getGeneration(s.ngaySinh);
    if (viewState.generation !== 'all' && gen !== viewState.generation) return false;
    if (viewState.field !== 'all' && s.linhVuc !== viewState.field) return false;
    if (viewState.hobby !== 'all' && !(s.soThich || []).includes(viewState.hobby)) return false;
    if (viewState.connectFilter === 'connected' && !isProfileConnected(s)) return false;
    if (viewState.connectFilter === 'missing' && isProfileConnected(s)) return false;
    const warns = getEffectiveWarnings(s, dupSet);
    if (viewState.onlyWarnings && warns.length === 0) return false;
    if (viewState.search) {
      const q = normalizeText(viewState.search);
      const hay = normalizeText(
        `${s.stt} ${s.mhv} ${s.hoTen} ${s.sdt} ${s.zalo} ${s.coQuan} ${s.linhVuc} ${s.queQuan} ${(s.soThich || []).join(' ')} ${s.gioiThieu} ${s.vaiTro} ${s.ghiChu}`
      );
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  container.innerHTML = `
    <!-- Networking & Profile Completion Hub -->
    <section class="card card-padded mb-3" style="background:linear-gradient(135deg, #f2f6fc 0%, #ffffff 70%);border-color:var(--navy-100);">
      <div class="flex justify-between items-center flex-wrap gap-3">
        <div style="flex:1;min-width:240px;">
          <div class="flex items-center gap-2 flex-wrap mb-1">
            <strong style="color:var(--navy-900);font-size:1.02rem;">🤝 Góc Kết nối thành viên Lớp N1</strong>
            <span class="badge badge-navy">${connectedCount}/${students.length} hồ sơ đã có thông tin kết nối (${connectedPct}%)</span>
          </div>
          <p class="text-secondary" style="font-size:0.86rem;margin-bottom:8px;">
            Tra cứu nhanh ngành nghề, cơ quan, quê quán và sở thích chung của ${students.length} học viên lớp N1 để dễ làm quen và kết nối giao lưu.
          </p>
          <div class="progress-track" style="max-width:420px;">
            <div class="progress-fill" style="width:${Math.max(connectedPct, 4)}%;"></div>
          </div>
        </div>

        ${isAdmin ? `
          <div class="flex gap-2 flex-wrap">
            <button type="button" class="btn btn-zalo btn-sm" id="btnCopyCalloutZalo">
              ${ICONS.copy} Mời lớp gửi thông tin (Zalo)
            </button>
          </div>
        ` : ''}
      </div>

      ${(fields.length || hobbies.length) ? `
        <div class="mt-3" style="padding-top:10px;border-top:1px solid var(--border-color);">
          <div class="flex items-center gap-1 flex-wrap" style="font-size:0.8rem;">
            <span class="text-muted font-semibold" style="margin-right:4px;">Kết nối nhanh theo chủ đề:</span>
            ${fields.slice(0, 6).map((f) =>
              `<button type="button" class="btn btn-xs ${viewState.field === f ? 'btn-primary' : 'btn-soft'}" data-quick-field="${escapeHtml(f)}">💼 ${escapeHtml(f)}</button>`
            ).join('')}
            ${hobbies.slice(0, 8).map((h) =>
              `<button type="button" class="btn btn-xs ${viewState.hobby === h ? 'btn-gold' : 'btn-outline'}" data-quick-hobby="${escapeHtml(h)}">⚡ ${escapeHtml(h)}</button>`
            ).join('')}
          </div>
        </div>
      ` : ''}
    </section>

    <div class="toolbar">
      <div class="toolbar-row">
        <div class="search-box">
          ${ICONS.search}
          <input type="search" class="input" id="dirSearch" placeholder="Tìm tên, MHV, cơ quan, quê quán, sở thích, SĐT..." value="${escapeHtml(viewState.search)}" />
        </div>

        <select class="select select-inline" id="dirGen" aria-label="Lọc theo thế hệ">
          <option value="all">Thế hệ: Tất cả</option>
          <option value="8x" ${viewState.generation === '8x' ? 'selected' : ''}>Thế hệ 8x</option>
          <option value="9x" ${viewState.generation === '9x' ? 'selected' : ''}>Thế hệ 9x</option>
          <option value="2k" ${viewState.generation === '2k' ? 'selected' : ''}>Thế hệ 2k</option>
        </select>

        <select class="select select-inline" id="dirConnect" aria-label="Trạng thái thông tin kết nối">
          <option value="all" ${viewState.connectFilter === 'all' ? 'selected' : ''}>Thông tin: Tất cả</option>
          <option value="connected" ${viewState.connectFilter === 'connected' ? 'selected' : ''}>Đã có TT kết nối (${connectedCount})</option>
          <option value="missing" ${viewState.connectFilter === 'missing' ? 'selected' : ''}>Chưa cập nhật (${students.length - connectedCount})</option>
        </select>

        <select class="select select-inline" id="dirField" aria-label="Lọc theo lĩnh vực">
          <option value="all">Ngành nghề: Tất cả</option>
          ${fields.map((f) => `<option value="${escapeHtml(f)}" ${viewState.field === f ? 'selected' : ''}>${escapeHtml(f)}</option>`).join('')}
        </select>

        <select class="select select-inline" id="dirHobby" aria-label="Lọc theo sở thích">
          <option value="all">Sở thích: Tất cả</option>
          ${hobbies.map((h) => `<option value="${escapeHtml(h)}" ${viewState.hobby === h ? 'selected' : ''}>${escapeHtml(h)}</option>`).join('')}
        </select>
      </div>

      <div class="toolbar-row justify-between">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="badge badge-navy">Hiển thị ${filtered.length} / ${students.length} học viên</span>
          <button type="button" class="btn btn-xs ${viewState.onlyWarnings ? 'btn-gold' : 'btn-outline'}" id="btnFilterWarn">
            ${ICONS.alert} Cần lưu ý (${warningTotal})
          </button>
          ${(viewState.search || viewState.generation !== 'all' || viewState.field !== 'all' || viewState.hobby !== 'all' || viewState.connectFilter !== 'all' || viewState.onlyWarnings)
            ? `<button type="button" class="btn btn-ghost btn-xs" id="btnResetFilters">Xóa bộ lọc</button>`
            : ''}
        </div>

        <div class="flex items-center gap-2 flex-wrap">
          <div class="tabs" role="tablist" aria-label="Chế độ hiển thị">
            <button type="button" class="tab-btn ${viewState.mode === 'card' ? 'active' : ''}" data-view-mode="card">
              ${ICONS.grid} Thẻ
            </button>
            <button type="button" class="tab-btn ${viewState.mode === 'table' ? 'active' : ''}" data-view-mode="table">
              ${ICONS.list} Bảng
            </button>
          </div>

          <button type="button" class="btn btn-outline btn-sm" id="btnExportCSV">${ICONS.download} CSV</button>
          <button type="button" class="btn btn-outline btn-sm" id="btnExportJSON">${ICONS.download} JSON</button>
          ${isAdmin ? `
            <button type="button" class="btn btn-soft btn-sm" id="btnImportData">${ICONS.upload} Import</button>
            <button type="button" class="btn btn-primary btn-sm" id="btnAddStudent">${ICONS.plus} Thêm HV</button>
          ` : ''}
        </div>
      </div>
    </div>

    ${filtered.length === 0
      ? `<div class="empty-state">Không tìm thấy học viên phù hợp với bộ lọc hiện tại.</div>`
      : viewState.mode === 'card'
        ? `<div class="three-col-grid">${filtered.map((s) => renderStudentCard(s, dupSet, isAdmin)).join('')}</div>`
        : renderStudentTable(filtered, dupSet, isAdmin)
    }
  `;

  // Networking Hub Buttons
  container.querySelector('#btnCopyCalloutZalo')?.addEventListener('click', async () => {
    await copyToClipboard(buildProfileCalloutZalo(store.students));
    showToast('Đã copy tin nhắn mời lớp gửi thông tin kết nối vào nhóm Zalo!', 'success');
  });

  container.querySelectorAll('[data-quick-field]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.quickField;
      viewState.field = viewState.field === val ? 'all' : val;
      renderDirectory(container);
    });
  });

  container.querySelectorAll('[data-quick-hobby]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.quickHobby;
      viewState.hobby = viewState.hobby === val ? 'all' : val;
      renderDirectory(container);
    });
  });

  // Filter events
  const searchInput = container.querySelector('#dirSearch');
  searchInput?.addEventListener('input', (e) => {
    viewState.search = e.target.value;
    renderDirectory(container);
    const nextInput = container.querySelector('#dirSearch');
    if (nextInput) {
      nextInput.focus();
      nextInput.setSelectionRange(nextInput.value.length, nextInput.value.length);
    }
  });

  container.querySelector('#dirGen')?.addEventListener('change', (e) => {
    viewState.generation = e.target.value;
    renderDirectory(container);
  });

  container.querySelector('#dirConnect')?.addEventListener('change', (e) => {
    viewState.connectFilter = e.target.value;
    renderDirectory(container);
  });

  container.querySelector('#dirField')?.addEventListener('change', (e) => {
    viewState.field = e.target.value;
    renderDirectory(container);
  });

  container.querySelector('#dirHobby')?.addEventListener('change', (e) => {
    viewState.hobby = e.target.value;
    renderDirectory(container);
  });

  container.querySelector('#btnFilterWarn')?.addEventListener('click', () => {
    viewState.onlyWarnings = !viewState.onlyWarnings;
    renderDirectory(container);
  });

  container.querySelector('#btnResetFilters')?.addEventListener('click', () => {
    viewState.search = '';
    viewState.generation = 'all';
    viewState.field = 'all';
    viewState.hobby = 'all';
    viewState.connectFilter = 'all';
    viewState.onlyWarnings = false;
    renderDirectory(container);
  });

  container.querySelectorAll('[data-view-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      viewState.mode = btn.dataset.viewMode;
      renderDirectory(container);
    });
  });

  // Export CSV / JSON
  container.querySelector('#btnExportCSV')?.addEventListener('click', () => {
    downloadFile('danh-ba-lop-n1-qlkt32b.csv', studentsToCSV(store.students), 'text/csv;charset=utf-8');
    showToast('Đã xuất danh bạ ra file CSV (mở chuẩn trên Excel).', 'success');
  });

  container.querySelector('#btnExportJSON')?.addEventListener('click', () => {
    downloadFile('students.json', JSON.stringify(store.students, null, 2), 'application/json;charset=utf-8');
    showToast('Đã xuất file students.json chuẩn cấu trúc.', 'success');
  });

  // Admin: Import & Add
  container.querySelector('#btnImportData')?.addEventListener('click', () => {
    openImportModal(() => renderDirectory(container));
  });

  container.querySelector('#btnAddStudent')?.addEventListener('click', () => {
    openStudentForm(null, () => renderDirectory(container));
  });

  // Detail / Admin Edit / Delete triggers
  container.querySelectorAll('[data-view-student]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = store.students.find((x) => x.mhv === btn.dataset.viewStudent);
      if (s) openStudentDetailModal(s, dupSet, isAdmin, () => renderDirectory(container));
    });
  });

  container.querySelectorAll('[data-edit-student]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = store.students.find((x) => x.mhv === btn.dataset.editStudent);
      if (s) openStudentForm(s, () => renderDirectory(container));
    });
  });

  container.querySelectorAll('[data-del-student]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = store.students.find((x) => x.mhv === btn.dataset.delStudent);
      if (!s) return;
      if (!confirm(`Xóa học viên ${s.hoTen} (${s.mhv}) khỏi danh bạ?`)) return;
      store.students = store.students.filter((x) => x.mhv !== s.mhv);
      store.saveStudents();
      showToast(`Đã xóa hồ sơ ${s.hoTen}.`, 'success');
      renderDirectory(container);
    });
  });
}

function renderStudentCard(s, dupSet, isAdmin) {
  const gen = getGeneration(s.ngaySinh);
  const avatarCls = gen === '8x' ? 'avatar-8x' : gen === '9x' ? 'avatar-9x' : 'avatar-2k';
  const warnings = getEffectiveWarnings(s, dupSet);
  const isOfficer = s.vaiTro && s.vaiTro !== 'Thành viên';
  const connected = isProfileConnected(s);
  const zaloTarget = s.zalo || s.sdt;
  const zaloHref = zaloTarget
    ? (zaloTarget.startsWith('http') ? zaloTarget : `https://zalo.me/${encodeURIComponent(zaloTarget.replace(/\s+/g, ''))}`)
    : '';

  return `
    <article class="student-card ${warnings.length ? 'has-warning' : ''}">
      <div class="student-card-head">
        <div class="avatar ${avatarCls}">${escapeHtml(getInitials(s.hoTen))}</div>
        <div style="min-width:0;flex:1;">
          <div class="flex items-center gap-1 flex-wrap">
            <h3 class="student-name">${escapeHtml(s.hoTen)}</h3>
          </div>
          <div class="student-meta">#${s.stt} • ${escapeHtml(s.mhv)} • ${formatDateVN(s.ngaySinh)} (${escapeHtml(s.gioiTinh)})</div>
          <div class="flex gap-1 flex-wrap mt-1">
            <span class="badge ${getGenerationBadgeClass(gen)}">${gen}</span>
            ${isOfficer ? `<span class="badge badge-gold">★ ${escapeHtml(s.vaiTro)}</span>` : ''}
            ${connected ? `<span class="badge badge-success">✓ Đã kết nối</span>` : ''}
            ${warnings.map((w) => `<span class="badge badge-danger">⚠ ${escapeHtml(w)}</span>`).join('')}
          </div>
        </div>
      </div>

      ${connected ? `
        <div class="student-info-list">
          ${s.coQuan ? `<div class="student-info-row">${ICONS.building} <span>${escapeHtml(s.coQuan)}</span></div>` : ''}
          ${s.linhVuc ? `<div class="student-info-row">${ICONS.briefcase} <span><strong>${escapeHtml(s.linhVuc)}</strong></span></div>` : ''}
          ${s.queQuan ? `<div class="student-info-row">${ICONS.mapPin} <span>Quê quán: ${escapeHtml(s.queQuan)}</span></div>` : ''}
          ${s.gioiThieu ? `<div style="font-size:0.83rem;color:var(--text-secondary);background:var(--bg-subtle);padding:8px 10px;border-radius:8px;margin-top:2px;">“${escapeHtml(s.gioiThieu)}”</div>` : ''}
        </div>
      ` : `
        <div style="font-size:0.84rem;color:var(--text-muted);background:var(--bg-subtle);padding:10px 12px;border-radius:10px;border:1px dashed var(--border-strong);">
          Chưa bổ sung thông tin nghề nghiệp & sở thích kết nối.
          ${s.ghiChu ? `<div style="color:var(--warning-600);margin-top:4px;font-size:0.8rem;">📌 ${escapeHtml(s.ghiChu)}</div>` : ''}
        </div>
      `}

      ${(s.soThich || []).length ? `
        <div class="flex gap-1 flex-wrap">
          ${s.soThich.slice(0, 5).map((h) => `<span class="chip">${escapeHtml(h)}</span>`).join('')}
        </div>
      ` : ''}

      <div class="student-card-actions">
        <button type="button" class="btn btn-soft btn-xs" data-view-student="${escapeHtml(s.mhv)}">Xem hồ sơ</button>
        ${zaloHref ? `<a class="btn btn-zalo btn-xs" href="${zaloHref}" target="_blank" rel="noopener">Zalo</a>` : ''}
        ${s.sdt ? `<a class="btn btn-outline btn-xs" href="tel:${encodeURIComponent(s.sdt)}">${ICONS.phone} Gọi</a>` : ''}
        ${isAdmin ? `
          <button type="button" class="btn btn-ghost btn-xs" style="margin-left:auto;" data-edit-student="${escapeHtml(s.mhv)}" title="Sửa (Admin)">${ICONS.edit}</button>
          <button type="button" class="btn btn-ghost btn-xs text-danger" data-del-student="${escapeHtml(s.mhv)}" title="Xóa">${ICONS.trash}</button>
        ` : ''}
      </div>
    </article>
  `;
}

function renderStudentTable(list, dupSet, isAdmin) {
  return `
    <div class="card">
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>STT</th>
              <th>MHV</th>
              <th>Họ và tên</th>
              <th>Ngày sinh / Thế hệ</th>
              <th>Giới tính</th>
              <th>SĐT / Zalo</th>
              <th>Cơ quan / Công ty</th>
              <th>Lĩnh vực</th>
              <th>Quê quán</th>
              <th>Sở thích</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            ${list.map((s) => {
              const gen = getGeneration(s.ngaySinh);
              const warnings = getEffectiveWarnings(s, dupSet);
              return `
                <tr>
                  <td>${s.stt}</td>
                  <td><code>${escapeHtml(s.mhv)}</code></td>
                  <td>
                    <div class="font-bold" style="color:var(--navy-900);">
                      ${escapeHtml(s.hoTen)}
                      ${s.vaiTro !== 'Thành viên' ? `<span class="badge badge-gold" style="margin-left:4px;">${escapeHtml(s.vaiTro)}</span>` : ''}
                    </div>
                    ${warnings.length ? `<div class="flex gap-1 flex-wrap mt-1">${warnings.map((w) => `<span class="badge badge-danger">⚠ ${escapeHtml(w)}</span>`).join('')}</div>` : ''}
                  </td>
                  <td>
                    ${formatDateVN(s.ngaySinh)}
                    <span class="badge ${getGenerationBadgeClass(gen)}">${gen}</span>
                  </td>
                  <td>${escapeHtml(s.gioiTinh)}</td>
                  <td>
                    ${s.sdt ? `<a href="tel:${encodeURIComponent(s.sdt)}">${escapeHtml(s.sdt)}</a>` : '<span class="text-muted">—</span>'}
                  </td>
                  <td style="min-width:190px;">${escapeHtml(s.coQuan || '—')}</td>
                  <td>${s.linhVuc ? `<span class="badge badge-navy">${escapeHtml(s.linhVuc)}</span>` : '<span class="text-muted">—</span>'}</td>
                  <td>${escapeHtml(s.queQuan || '—')}</td>
                  <td>${(s.soThich || []).length ? s.soThich.map((h) => `<span class="chip">${escapeHtml(h)}</span>`).join(' ') : '<span class="text-muted">—</span>'}</td>
                  <td>
                    <div class="flex gap-1">
                      <button type="button" class="btn btn-soft btn-xs" data-view-student="${escapeHtml(s.mhv)}">Chi tiết</button>
                      ${isAdmin ? `
                        <button type="button" class="btn btn-ghost btn-xs" data-edit-student="${escapeHtml(s.mhv)}" title="Sửa (Admin)">${ICONS.edit}</button>
                        <button type="button" class="btn btn-ghost btn-xs text-danger" data-del-student="${escapeHtml(s.mhv)}" title="Xóa">${ICONS.trash}</button>
                      ` : ''}
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function openStudentDetailModal(s, dupSet, isAdmin, onRefresh) {
  const gen = getGeneration(s.ngaySinh);
  const warnings = getEffectiveWarnings(s, dupSet);
  const avatarCls = gen === '8x' ? 'avatar-8x' : gen === '9x' ? 'avatar-9x' : 'avatar-2k';
  const zaloTarget = s.zalo || s.sdt;
  const zaloHref = zaloTarget
    ? (zaloTarget.startsWith('http') ? zaloTarget : `https://zalo.me/${encodeURIComponent(zaloTarget.replace(/\s+/g, ''))}`)
    : '';

  openModal({
    title: `Hồ sơ thành viên #${s.stt}`,
    bodyHtml: `
      <div class="flex items-center gap-3 mb-3">
        <div class="avatar ${avatarCls}" style="width:60px;height:60px;font-size:1.25rem;">${escapeHtml(getInitials(s.hoTen))}</div>
        <div>
          <h3 style="font-size:1.2rem;color:var(--navy-900);">${escapeHtml(s.hoTen)}</h3>
          <div class="text-muted" style="font-size:0.86rem;">MHV: <strong>${escapeHtml(s.mhv)}</strong> • ${escapeHtml(s.gioiTinh)} • Sinh ngày ${formatDateVN(s.ngaySinh)}</div>
          <div class="flex gap-1 flex-wrap mt-1">
            <span class="badge ${getGenerationBadgeClass(gen)}">Thế hệ ${gen}</span>
            <span class="badge ${s.vaiTro !== 'Thành viên' ? 'badge-gold' : 'badge-neutral'}">${escapeHtml(s.vaiTro)}</span>
            ${warnings.map((w) => `<span class="badge badge-danger">⚠ ${escapeHtml(w)}</span>`).join('')}
          </div>
        </div>
      </div>

      ${s.gioiThieu ? `
        <div class="card card-padded mb-3" style="background:var(--navy-50);border-color:var(--navy-100);font-size:0.9rem;color:var(--navy-900);">
          <strong>💬 Giới thiệu kết nối:</strong> “${escapeHtml(s.gioiThieu)}”
        </div>
      ` : ''}

      <div class="card card-padded" style="background:var(--bg-subtle);">
        <div class="form-grid form-grid-2" style="gap:12px;">
          <div>
            <div class="text-muted" style="font-size:0.78rem;">Cơ quan / Công ty</div>
            <div class="font-semibold">${escapeHtml(s.coQuan || 'Chưa cập nhật')}</div>
          </div>
          <div>
            <div class="text-muted" style="font-size:0.78rem;">Lĩnh vực chuyên môn</div>
            <div class="font-semibold">${escapeHtml(s.linhVuc || 'Chưa cập nhật')}</div>
          </div>
          <div>
            <div class="text-muted" style="font-size:0.78rem;">Số điện thoại / Zalo</div>
            <div class="font-semibold">${escapeHtml(s.sdt || s.zalo || 'Chưa cập nhật')}</div>
          </div>
          <div>
            <div class="text-muted" style="font-size:0.78rem;">Quê quán</div>
            <div class="font-semibold">${escapeHtml(s.queQuan || 'Chưa cập nhật')}</div>
          </div>
        </div>
        ${s.facebook ? `
          <div class="mt-2">
            <div class="text-muted" style="font-size:0.78rem;">Facebook / LinkedIn</div>
            <a href="${escapeHtml(normalizeUrl(s.facebook))}" target="_blank" rel="noopener">${escapeHtml(s.facebook)}</a>
          </div>
        ` : ''}
        <div class="mt-3">
          <div class="text-muted" style="font-size:0.78rem;">Sở thích kết nối</div>
          <div class="flex gap-1 flex-wrap mt-1">
            ${(s.soThich || []).length ? s.soThich.map((h) => `<span class="chip">${escapeHtml(h)}</span>`).join('') : '<span class="text-muted">Chưa cập nhật</span>'}
          </div>
        </div>
        ${s.ghiChu ? `
          <div class="mt-3">
            <div class="text-muted" style="font-size:0.78rem;">Ghi chú Ban Cán Sự</div>
            <div style="font-size:0.9rem;">${escapeHtml(s.ghiChu)}</div>
          </div>
        ` : ''}
      </div>
    `,
    footerHtml: `
      ${s.sdt ? `<a class="btn btn-outline btn-sm" href="tel:${encodeURIComponent(s.sdt)}">${ICONS.phone} Gọi điện</a>` : ''}
      ${zaloHref ? `<a class="btn btn-zalo btn-sm" href="${zaloHref}" target="_blank" rel="noopener">Mở Zalo</a>` : ''}
      <button type="button" class="btn btn-soft btn-sm" id="btnCopyContact">${ICONS.copy} Copy giới thiệu</button>
      ${isAdmin ? `<button type="button" class="btn btn-primary btn-sm" id="btnEditFromDetail">${ICONS.shield} Sửa (Admin)</button>` : ''}
    `,
    onOpen: (_, footer) => {
      footer.querySelector('#btnCopyContact')?.addEventListener('click', async () => {
        await copyToClipboard(buildMemberIntroZalo(s));
        showToast('Đã copy phiếu giới thiệu kết nối!', 'success');
      });
      footer.querySelector('#btnEditFromDetail')?.addEventListener('click', () => {
        closeModal();
        openStudentForm(s, onRefresh);
      });
    }
  });
}

function openStudentForm(existing, onSaved) {
  const isEdit = Boolean(existing);
  const nextIdx = store.students.length + 1;
  openModal({
    title: isEdit ? `Chỉnh sửa hồ sơ (Admin): ${existing.hoTen}` : 'Thêm học viên mới vào Lớp N1',
    large: true,
    bodyHtml: `
      <form id="studentForm" class="form-grid">
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label class="form-label">Mã học viên (MHV) *</label>
            <input class="input" name="mhv" required value="${escapeHtml(existing?.mhv || `26BM011${String(nextIdx).padStart(4, '0')}`)}" />
          </div>
          <div class="form-field">
            <label class="form-label">Họ và tên *</label>
            <input class="input" name="hoTen" required value="${escapeHtml(existing?.hoTen || '')}" />
          </div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label class="form-label">Ngày sinh (YYYY-MM-DD)</label>
            <input class="input" type="date" name="ngaySinh" value="${escapeHtml(existing?.ngaySinh || '')}" />
          </div>
          <div class="form-field">
            <label class="form-label">Giới tính</label>
            <select class="select" name="gioiTinh">
              <option value="Nam" ${existing?.gioiTinh === 'Nam' ? 'selected' : ''}>Nam</option>
              <option value="Nữ" ${existing?.gioiTinh === 'Nữ' ? 'selected' : ''}>Nữ</option>
            </select>
          </div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label class="form-label">SĐT</label>
            <input class="input" name="sdt" value="${escapeHtml(existing?.sdt || '')}" placeholder="09xxxxxxxx" />
          </div>
          <div class="form-field">
            <label class="form-label">Zalo (nếu khác SĐT)</label>
            <input class="input" name="zalo" value="${escapeHtml(existing?.zalo || '')}" />
          </div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label class="form-label">Vai trò trong lớp</label>
            <select class="select" name="vaiTro">
              ${['Thành viên', 'Lớp trưởng', 'Lớp phó Học tập', 'Lớp phó Đời sống', 'Tổ trưởng'].map((r) =>
                `<option value="${r}" ${(existing?.vaiTro || 'Thành viên') === r ? 'selected' : ''}>${r}</option>`
              ).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Facebook / LinkedIn</label>
            <input class="input" name="facebook" value="${escapeHtml(existing?.facebook || '')}" />
          </div>
        </div>
        <div class="form-field">
          <label class="form-label">Cơ quan / Công ty & Chức vụ</label>
          <input class="input" name="coQuan" value="${escapeHtml(existing?.coQuan || '')}" />
        </div>
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label class="form-label">Lĩnh vực chuyên môn</label>
            <input class="input" name="linhVuc" value="${escapeHtml(existing?.linhVuc || '')}" />
          </div>
          <div class="form-field">
            <label class="form-label">Quê quán</label>
            <input class="input" name="queQuan" value="${escapeHtml(existing?.queQuan || '')}" />
          </div>
        </div>
        <div class="form-field">
          <label class="form-label">Sở thích (ngăn cách bằng dấu phẩy)</label>
          <input class="input" name="soThich" value="${escapeHtml((existing?.soThich || []).join(', '))}" />
        </div>
        <div class="form-field">
          <label class="form-label">Giới thiệu kết nối</label>
          <textarea class="textarea" name="gioiThieu">${escapeHtml(existing?.gioiThieu || '')}</textarea>
        </div>
        <div class="form-field">
          <label class="form-label">Nhãn cảnh báo hồ sơ (ngăn cách dấu phẩy)</label>
          <input class="input" name="canhBao" value="${escapeHtml((existing?.canhBao || []).join(', '))}" />
        </div>
        <div class="form-field">
          <label class="form-label">Ghi chú Ban Cán Sự</label>
          <textarea class="textarea" name="ghiChu">${escapeHtml(existing?.ghiChu || '')}</textarea>
        </div>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-outline" id="btnCancelStu">Hủy</button>
      <button type="submit" form="studentForm" class="btn btn-primary">${isEdit ? 'Lưu hồ sơ' : 'Thêm học viên'}</button>
    `,
    onOpen: (body, footer) => {
      footer.querySelector('#btnCancelStu')?.addEventListener('click', closeModal);
      body.querySelector('#studentForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const rawHobbies = String(fd.get('soThich') || '');
        const rawWarn = String(fd.get('canhBao') || '');
        const record = {
          stt: existing?.stt || store.students.length + 1,
          mhv: String(fd.get('mhv')).trim(),
          hoTen: String(fd.get('hoTen')).trim(),
          ngaySinh: String(fd.get('ngaySinh') || ''),
          gioiTinh: String(fd.get('gioiTinh') || 'Nam'),
          lop: existing?.lop || 'N1',
          sdt: String(fd.get('sdt') || '').trim(),
          zalo: String(fd.get('zalo') || '').trim(),
          facebook: normalizeUrl(fd.get('facebook')),
          coQuan: String(fd.get('coQuan') || '').trim(),
          linhVuc: String(fd.get('linhVuc') || '').trim(),
          queQuan: String(fd.get('queQuan') || '').trim(),
          soThich: rawHobbies.split(',').map((x) => x.trim()).filter(Boolean),
          gioiThieu: String(fd.get('gioiThieu') || '').trim(),
          vaiTro: String(fd.get('vaiTro') || 'Thành viên'),
          ghiChu: String(fd.get('ghiChu') || '').trim(),
          canhBao: rawWarn.split(',').map((x) => x.trim()).filter(Boolean)
        };
        if (isEdit) {
          const idx = store.students.findIndex((x) => x.mhv === existing.mhv);
          if (idx !== -1) store.students[idx] = record;
        } else {
          store.students.push(record);
        }
        store.saveStudents();
        closeModal();
        showToast(isEdit ? `Đã cập nhật hồ sơ ${record.hoTen}.` : `Đã thêm học viên ${record.hoTen}!`, 'success');
        onSaved();
      });
    }
  });
}

function openImportModal(onDone) {
  let parsedList = null;
  openModal({
    title: 'Import danh sách học viên (JSON hoặc CSV)',
    bodyHtml: `
      <p style="font-size:0.9rem;color:var(--text-secondary);margin-bottom:14px;">
        Hỗ trợ đọc cả định dạng JSON tiếng Việt (<code>hoTen/ngaySinh</code>) lẫn định dạng JSON tiếng Anh (<code>fullName/dob/gender/...</code>) hoặc file CSV UTF-8.
      </p>
      <div class="form-field">
        <label class="form-label">Chọn tệp dữ liệu (.json hoặc .csv)</label>
        <input type="file" class="input" id="importFileInput" accept=".json,.csv,application/json,text/csv" />
      </div>
      <div id="importPreviewBox" class="mt-3"></div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-outline" id="btnCancelImp">Đóng</button>
      <button type="button" class="btn btn-primary" id="btnConfirmImp" disabled>Xác nhận nạp danh sách</button>
    `,
    onOpen: (body, footer) => {
      const fileInput = body.querySelector('#importFileInput');
      const preview = body.querySelector('#importPreviewBox');
      const confirmBtn = footer.querySelector('#btnConfirmImp');
      footer.querySelector('#btnCancelImp')?.addEventListener('click', closeModal);

      fileInput?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const text = await file.text();
        try {
          if (file.name.toLowerCase().endsWith('.json')) {
            const arr = JSON.parse(text);
            if (!Array.isArray(arr)) throw new Error('File JSON phải là một mảng danh sách học viên.');
            parsedList = arr;
          } else {
            parsedList = parseCSV(text);
          }
          if (!parsedList.length) throw new Error('Không đọc được bản ghi học viên nào trong file.');
          preview.innerHTML = `
            <div class="card card-padded" style="background:var(--success-50);border-color:#a7f3d0;">
              <strong class="text-success">✓ Đọc thành công ${parsedList.length} học viên!</strong>
              <div style="font-size:0.84rem;margin-top:6px;">
                Ví dụ 3 hồ sơ đầu tiên: ${parsedList.slice(0, 3).map((x) => escapeHtml(x.hoTen || x.fullName || x.mhv)).join(', ')}...
              </div>
            </div>
          `;
          confirmBtn.disabled = false;
        } catch (err) {
          parsedList = null;
          confirmBtn.disabled = true;
          preview.innerHTML = `<div class="card card-padded" style="background:var(--danger-50);border-color:#fecaca;color:var(--danger-600);">Lỗi đọc file: ${escapeHtml(err.message)}</div>`;
        }
      });

      confirmBtn?.addEventListener('click', () => {
        if (!parsedList) return;
        store.replaceStudents(parsedList);
        closeModal();
        showToast(`Đã nạp thành công ${parsedList.length} học viên vào Danh bạ!`, 'success');
        onDone();
      });
    }
  });
}
