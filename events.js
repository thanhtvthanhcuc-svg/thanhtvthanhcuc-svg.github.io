import { store } from '../store.js';
import { openModal, closeModal, showToast } from '../ui.js';
import {
  ICONS,
  escapeHtml,
  normalizeText,
  formatDateVN,
  formatVND,
  getGeneration,
  getGenerationBadgeClass,
  copyToClipboard,
  getTodayISO,
  normalizeUrl,
  uid
} from '../utils.js';

const evtState = {
  filter: 'all', // 'all' | 'Sắp tới' | 'Đã diễn ra'
  expandedIds: new Set(),
  searchByEvent: {},
  statusFilterByEvent: {}
};

// Normalize legacy values ("Tham gia" -> "Có mặt", "Vắng mặt" -> "Bận")
export function normalizeAttendanceStatus(val) {
  if (!val) return '';
  if (val === 'Tham gia' || val === 'Có mặt') return 'Có mặt';
  if (val === 'Vắng mặt' || val === 'Bận') return 'Bận';
  return '';
}

export function renderEvents(container) {
  const events = store.data.events || [];
  const students = store.students;
  const isAdmin = store.isAdmin;

  const filtered = events
    .filter((e) => evtState.filter === 'all' || e.status === evtState.filter)
    .sort((a, b) => b.date.localeCompare(a.date));

  // Auto-expand the first upcoming event on initial load so members can tick immediately
  if (evtState.expandedIds.size === 0 && filtered.length > 0) {
    const firstUpcoming = filtered.find((e) => e.status === 'Sắp tới') || filtered[0];
    evtState.expandedIds.add(firstUpcoming.id);
  }

  container.innerHTML = `
    <div class="flex justify-between items-center flex-wrap gap-2 mb-3">
      <div class="tabs">
        <button type="button" class="tab-btn ${evtState.filter === 'all' ? 'active' : ''}" data-evt-filter="all">Tất cả (${events.length})</button>
        <button type="button" class="tab-btn ${evtState.filter === 'Sắp tới' ? 'active' : ''}" data-evt-filter="Sắp tới">Sắp tới</button>
        <button type="button" class="tab-btn ${evtState.filter === 'Đã diễn ra' ? 'active' : ''}" data-evt-filter="Đã diễn ra">Đã diễn ra</button>
      </div>
      ${isAdmin ? `<button type="button" class="btn btn-primary btn-sm" id="btnAddEvent">${ICONS.plus} Tạo sự kiện mới</button>` : ''}
    </div>

    ${filtered.length === 0
      ? `<div class="empty-state">Chưa có sự kiện giao lưu nào trong mục này.</div>`
      : `<div class="form-grid" style="gap:18px;">${filtered.map((evt) => renderEventCard(evt, students, isAdmin)).join('')}</div>`
    }
  `;

  container.querySelectorAll('[data-evt-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      evtState.filter = btn.dataset.evtFilter;
      renderEvents(container);
    });
  });

  container.querySelector('#btnAddEvent')?.addEventListener('click', () => {
    openEventForm(null, () => renderEvents(container));
  });

  // Expand / collapse inline attendance checklist
  container.querySelectorAll('[data-toggle-checklist]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.toggleChecklist;
      if (evtState.expandedIds.has(id)) evtState.expandedIds.delete(id);
      else evtState.expandedIds.add(id);
      renderEvents(container);
    });
  });

  // Inline checklist search
  container.querySelectorAll('[data-att-search]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const id = inp.dataset.attSearch;
      evtState.searchByEvent[id] = e.target.value;
      renderEvents(container);
      const next = container.querySelector(`[data-att-search="${CSS.escape(id)}"]`);
      if (next) {
        next.focus();
        next.setSelectionRange(next.value.length, next.value.length);
      }
    });
  });

  // Inline checklist status filter
  container.querySelectorAll('[data-att-filter]').forEach((sel) => {
    sel.addEventListener('change', (e) => {
      evtState.statusFilterByEvent[sel.dataset.attFilter] = e.target.value;
      renderEvents(container);
    });
  });

  // Tick Có mặt / Bận (available to all members + organizers, preserving scroll position!)
  container.querySelectorAll('[data-tick-att]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [evtId, mhv, targetVal] = btn.dataset.tickAtt.split('|');
      const evt = store.data.events.find((e) => e.id === evtId);
      if (!evt) return;
      const scrollBox = btn.closest('.table-wrap');
      const savedScrollTop = scrollBox ? scrollBox.scrollTop : 0;

      if (!evt.attendance) evt.attendance = {};
      const current = normalizeAttendanceStatus(evt.attendance[mhv]);
      evt.attendance[mhv] = current === targetVal ? '' : targetVal;
      store.saveData();
      const stu = store.students.find((s) => s.mhv === mhv);
      if (stu) {
        showToast(
          evt.attendance[mhv]
            ? `${stu.hoTen}: Đã tick "${evt.attendance[mhv]}"`
            : `${stu.hoTen}: Đã bỏ tick phản hồi`,
          evt.attendance[mhv] === 'Có mặt' ? 'success' : 'info'
        );
      }
      renderEvents(container);
      const restoredBox = container.querySelector(`[data-checklist-scroll="${CSS.escape(evtId)}"]`);
      if (restoredBox) restoredBox.scrollTop = savedScrollTop;
    });
  });

  // Copy Zalo attendance summary for organizer
  container.querySelectorAll('[data-copy-evt-zalo]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const evt = store.data.events.find((e) => e.id === btn.dataset.copyEvtZalo);
      if (!evt) return;
      const stats = getAttendanceStats(evt, students);
      const goingList = students.filter((s) => normalizeAttendanceStatus(evt.attendance?.[s.mhv]) === 'Có mặt');
      const busyList = students.filter((s) => normalizeAttendanceStatus(evt.attendance?.[s.mhv]) === 'Bận');
      const pendingCount = students.length - goingList.length - busyList.length;

      const lines = [
        `🎉 CHỐT DANH SÁCH THAM GIA SỰ KIỆN - LỚP N1 (QLKT 32B) 🎉`,
        `📌 Sự kiện: ${evt.title}`,
        `📅 Thời gian: ${evt.time || ''} ngày ${formatDateVN(evt.date)}`,
        `📍 Địa điểm: ${evt.location}`,
        `━━━━━━━━━━━━━━━━━━━━━━`,
        `✅ CÓ MẶT: ${goingList.length}/${students.length} HV (~${stats.tables} mâm 10 người)`,
        `❌ BẬN: ${busyList.length} HV | ⏳ Chưa phản hồi: ${pendingCount} HV`,
        `\n✅ DANH SÁCH CÓ MẶT (${goingList.length}):`,
        ...(goingList.length
          ? goingList.map((s, i) => `  ${i + 1}. ${s.hoTen} (${getGeneration(s.ngaySinh)})`)
          : ['  (Chưa có thành viên tick Có mặt)'])
      ];

      if (busyList.length) {
        lines.push(`\n❌ DANH SÁCH BẬN (${busyList.length}):`);
        busyList.forEach((s, i) => {
          lines.push(`  ${i + 1}. ${s.hoTen} (${getGeneration(s.ngaySinh)})`);
        });
      }

      await copyToClipboard(lines.join('\n'));
      showToast('Đã copy danh sách Có mặt / Bận gửi nhóm Zalo!', 'success');
    });
  });

  container.querySelectorAll('[data-edit-evt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const evt = store.data.events.find((e) => e.id === btn.dataset.editEvt);
      if (evt) openEventForm(evt, () => renderEvents(container));
    });
  });

  container.querySelectorAll('[data-del-evt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!confirm('Xóa sự kiện này khỏi Event Hub?')) return;
      store.data.events = store.data.events.filter((e) => e.id !== btn.dataset.delEvt);
      store.saveData();
      showToast('Đã xóa sự kiện.', 'success');
      renderEvents(container);
    });
  });
}

function getAttendanceStats(evt, students) {
  const att = evt.attendance || {};
  let present = 0;
  let busy = 0;
  let pending = 0;
  for (const s of students) {
    const st = normalizeAttendanceStatus(att[s.mhv]);
    if (st === 'Có mặt') present++;
    else if (st === 'Bận') busy++;
    else pending++;
  }
  const tables = present > 0 ? Math.ceil(present / 10) : 0;
  const estPerPerson = present > 0 && evt.estimatedBudget ? Math.round(evt.estimatedBudget / present) : 0;
  return { present, busy, pending, tables, estPerPerson };
}

function renderEventCard(evt, students, isAdmin) {
  const stats = getAttendanceStats(evt, students);
  const statusCls = evt.status === 'Sắp tới' ? 'badge-gold' : 'badge-success';
  const isExpanded = evtState.expandedIds.has(evt.id);

  return `
    <article class="card">
      <div class="card-header">
        <div>
          <div class="flex items-center gap-1 flex-wrap mb-2">
            <span class="badge ${statusCls}">${escapeHtml(evt.status)}</span>
            <span class="badge badge-navy">${escapeHtml(evt.category)}</span>
            <span class="text-muted" style="font-size:0.82rem;">📅 ${formatDateVN(evt.date)} • ⏰ ${escapeHtml(evt.time || 'Đang cập nhật')}</span>
          </div>
          <h3 style="font-size:1.15rem;color:var(--navy-900);">${escapeHtml(evt.title)}</h3>
        </div>
        ${isAdmin ? `
          <div class="flex gap-1">
            <button type="button" class="btn btn-soft btn-xs" data-edit-evt="${escapeHtml(evt.id)}">${ICONS.edit} Sửa</button>
            <button type="button" class="btn btn-ghost btn-xs text-danger" data-del-evt="${escapeHtml(evt.id)}" title="Xóa sự kiện" aria-label="Xóa sự kiện">${ICONS.trash}</button>
          </div>
        ` : ''}
      </div>

      <div class="card-body">
        <p style="color:var(--text-secondary);font-size:0.92rem;margin-bottom:14px;">${escapeHtml(evt.description || '')}</p>

        <div class="form-grid form-grid-2" style="gap:12px;margin-bottom:14px;">
          <div style="background:var(--bg-subtle);padding:12px 14px;border-radius:12px;border:1px solid var(--border-color);">
            <div class="text-muted" style="font-size:0.78rem;margin-bottom:4px;">Địa điểm tổ chức</div>
            <div class="font-semibold" style="font-size:0.9rem;">${escapeHtml(evt.location)}</div>
            ${evt.mapsUrl ? `
              <a class="btn btn-outline btn-xs mt-2" href="${escapeHtml(evt.mapsUrl)}" target="_blank" rel="noopener">
                ${ICONS.mapPin} Mở chỉ đường Google Maps ${ICONS.external}
              </a>
            ` : ''}
          </div>

          <div style="background:var(--bg-subtle);padding:12px 14px;border-radius:12px;border:1px solid var(--border-color);">
            <div class="text-muted" style="font-size:0.78rem;margin-bottom:4px;">Dự trù kinh phí & Chốt bàn</div>
            <div class="font-bold" style="color:var(--navy-900);font-size:1rem;">${formatVND(evt.estimatedBudget)}</div>
            <div class="text-secondary" style="font-size:0.82rem;margin-top:2px;">${escapeHtml(evt.perPersonNote || '')}</div>
            ${stats.present > 0 ? `
              <div class="text-muted" style="font-size:0.78rem;margin-top:4px;">
                Gợi ý: <strong>${stats.tables} mâm</strong> (10 người/mâm) • Bình quân ~${formatVND(stats.estPerPerson)}/người
              </div>
            ` : ''}
          </div>
        </div>

        <!-- Live Organizer Summary & Controls -->
        <div class="flex justify-between items-center flex-wrap gap-2" style="padding:12px 14px;background:var(--navy-50);border-radius:12px;border:1px solid var(--navy-100);">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="badge badge-success">✓ Có mặt: ${stats.present}</span>
            <span class="badge badge-danger">✕ Bận: ${stats.busy}</span>
            <span class="badge badge-neutral">• Chưa tick: ${stats.pending}</span>
          </div>

          <div class="flex items-center gap-2 flex-wrap">
            ${evt.albumUrl ? `
              <a class="btn btn-outline btn-xs" href="${escapeHtml(evt.albumUrl)}" target="_blank" rel="noopener">
                ${ICONS.camera} Album ảnh ${ICONS.external}
              </a>
            ` : ''}
            <button type="button" class="btn btn-zalo btn-xs" data-copy-evt-zalo="${escapeHtml(evt.id)}">
              ${ICONS.copy} Copy danh sách Zalo
            </button>
            <button type="button" class="btn btn-primary btn-xs" data-toggle-checklist="${escapeHtml(evt.id)}">
              ${ICONS.users} ${isExpanded ? 'Thu gọn danh sách tick ▲' : `Mở danh sách tick (${students.length} HV) ▼`}
            </button>
          </div>
        </div>

        ${isExpanded ? renderInlineChecklist(evt, students, stats) : ''}
      </div>
    </article>
  `;
}

function renderInlineChecklist(evt, students, stats) {
  const search = evtState.searchByEvent[evt.id] || '';
  const filterStatus = evtState.statusFilterByEvent[evt.id] || 'all';
  const att = evt.attendance || {};

  const rows = students.filter((s) => {
    const st = normalizeAttendanceStatus(att[s.mhv]);
    if (filterStatus === 'Có mặt' && st !== 'Có mặt') return false;
    if (filterStatus === 'Bận' && st !== 'Bận') return false;
    if (filterStatus === 'pending' && st !== '') return false;
    if (search && !normalizeText(`${s.stt} ${s.hoTen} ${s.mhv}`).includes(normalizeText(search))) return false;
    return true;
  });

  return `
    <div class="mt-3" style="border:1px solid var(--border-color);border-radius:14px;overflow:hidden;background:#fff;">
      <div style="padding:12px 14px;background:var(--bg-subtle);border-bottom:1px solid var(--border-color);">
        <div class="flex justify-between items-center flex-wrap gap-2 mb-2">
          <strong style="color:var(--navy-900);font-size:0.93rem;">📋 Danh sách xác nhận tham gia (Bấm tick "Có mặt" hoặc "Bận")</strong>
          <span class="text-muted" style="font-size:0.78rem;">Bấm lại nút đang chọn để bỏ tick</span>
        </div>
        <div class="flex gap-2 flex-wrap">
          <div class="search-box" style="min-width:200px;">
            ${ICONS.search}
            <input type="search" class="input" style="min-height:38px;" data-att-search="${escapeHtml(evt.id)}" placeholder="Tìm nhanh tên hoặc MHV để tick..." value="${escapeHtml(search)}" />
          </div>
          <select class="select select-inline" style="min-height:38px;" data-att-filter="${escapeHtml(evt.id)}">
            <option value="all" ${filterStatus === 'all' ? 'selected' : ''}>Tất cả (${students.length})</option>
            <option value="Có mặt" ${filterStatus === 'Có mặt' ? 'selected' : ''}>Có mặt (${stats.present})</option>
            <option value="Bận" ${filterStatus === 'Bận' ? 'selected' : ''}>Bận (${stats.busy})</option>
            <option value="pending" ${filterStatus === 'pending' ? 'selected' : ''}>Chưa tick (${stats.pending})</option>
          </select>
        </div>
      </div>

      <div class="table-wrap" data-checklist-scroll="${escapeHtml(evt.id)}" style="max-height:460px;overflow-y:auto;">
        <table class="data-table" style="min-width:540px;">
          <thead>
            <tr>
              <th style="width:54px;">STT</th>
              <th>Họ và tên</th>
              <th style="width:84px;">Thế hệ</th>
              <th style="width:230px;">Xác nhận tham gia</th>
            </tr>
          </thead>
          <tbody>
            ${rows.length === 0
              ? `<tr><td colspan="4" style="text-align:center;padding:22px;color:var(--text-muted);">Không tìm thấy học viên phù hợp.</td></tr>`
              : rows.map((s) => {
                const st = normalizeAttendanceStatus(att[s.mhv]);
                const gen = getGeneration(s.ngaySinh);
                const isPresent = st === 'Có mặt';
                const isBusy = st === 'Bận';
                return `
                  <tr style="${isPresent ? 'background:#f0fdf4;' : isBusy ? 'background:#fef2f2;' : ''}">
                    <td>${s.stt}</td>
                    <td>
                      <strong style="color:var(--navy-900);">${escapeHtml(s.hoTen)}</strong>
                      <div class="text-muted" style="font-size:0.75rem;">${escapeHtml(s.mhv)}</div>
                    </td>
                    <td><span class="badge ${getGenerationBadgeClass(gen)}">${gen}</span></td>
                    <td>
                      <div class="flex gap-2">
                        <button
                          type="button"
                          class="btn btn-xs ${isPresent ? 'btn-success' : 'btn-outline'}"
                          style="min-width:94px;"
                          data-tick-att="${escapeHtml(evt.id)}|${escapeHtml(s.mhv)}|Có mặt"
                        >
                          ${isPresent ? '✓ Có mặt' : 'Có mặt'}
                        </button>
                        <button
                          type="button"
                          class="btn btn-xs ${isBusy ? 'btn-danger' : 'btn-outline'}"
                          style="min-width:78px;"
                          data-tick-att="${escapeHtml(evt.id)}|${escapeHtml(s.mhv)}|Bận"
                        >
                          ${isBusy ? '✕ Bận' : 'Bận'}
                        </button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')
            }
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function openEventForm(existing, onSaved) {
  const isEdit = Boolean(existing);
  openModal({
    title: isEdit ? 'Chỉnh sửa sự kiện' : 'Tạo sự kiện giao lưu mới',
    large: true,
    bodyHtml: `
      <form id="evtForm" class="form-grid">
        <div class="form-field">
          <label class="form-label">Tên sự kiện *</label>
          <input class="input" name="title" required value="${escapeHtml(existing?.title || '')}" placeholder="VD: Liên hoan kết thúc học phần..." />
        </div>
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label class="form-label">Phân loại</label>
            <select class="select" name="category">
              ${['Gặp mặt đầu khóa', 'Liên hoan cuối môn', 'Tri ân giảng viên', 'Thể thao / Teambuilding', 'Sự kiện khác'].map((c) =>
                `<option value="${c}" ${existing?.category === c ? 'selected' : ''}>${c}</option>`
              ).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Trạng thái</label>
            <select class="select" name="status">
              <option value="Sắp tới" ${existing?.status === 'Sắp tới' ? 'selected' : ''}>Sắp tới</option>
              <option value="Đã diễn ra" ${existing?.status === 'Đã diễn ra' ? 'selected' : ''}>Đã diễn ra</option>
            </select>
          </div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label class="form-label">Ngày tổ chức *</label>
            <input class="input" type="date" name="date" required value="${escapeHtml(existing?.date || getTodayISO())}" />
          </div>
          <div class="form-field">
            <label class="form-label">Khung giờ</label>
            <input class="input" name="time" value="${escapeHtml(existing?.time || '18:30 - 21:30')}" />
          </div>
        </div>
        <div class="form-field">
          <label class="form-label">Địa điểm tổ chức *</label>
          <input class="input" name="location" required value="${escapeHtml(existing?.location || '')}" placeholder="Tên nhà hàng / địa chỉ cụ thể..." />
        </div>
        <div class="form-field">
          <label class="form-label">Link Google Maps</label>
          <input class="input" type="text" name="mapsUrl" value="${escapeHtml(existing?.mapsUrl || '')}" placeholder="https://maps.google.com/..." />
        </div>
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label class="form-label">Dự trù tổng kinh phí (VNĐ)</label>
            <input class="input" type="number" step="100000" name="estimatedBudget" value="${escapeHtml(existing?.estimatedBudget ?? 10000000)}" />
          </div>
          <div class="form-field">
            <label class="form-label">Ghi chú kinh phí</label>
            <input class="input" name="perPersonNote" value="${escapeHtml(existing?.perPersonNote || '')}" placeholder="VD: Dự kiến ~300k/người" />
          </div>
        </div>
        <div class="form-field">
          <label class="form-label">Link Album ảnh kỷ niệm (Google Photos / Drive)</label>
          <input class="input" type="text" name="albumUrl" value="${escapeHtml(existing?.albumUrl || '')}" placeholder="https://photos.app.goo.gl/..." />
        </div>
        <div class="form-field">
          <label class="form-label">Mô tả & Chương trình</label>
          <textarea class="textarea" name="description">${escapeHtml(existing?.description || '')}</textarea>
        </div>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-outline" id="btnCancelEvt">Hủy</button>
      <button type="submit" form="evtForm" class="btn btn-primary">${isEdit ? 'Lưu sự kiện' : 'Tạo sự kiện'}</button>
    `,
    onOpen: (body, footer) => {
      footer.querySelector('#btnCancelEvt')?.addEventListener('click', closeModal);
      body.querySelector('#evtForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const item = {
          id: existing?.id || uid('evt'),
          title: String(fd.get('title')).trim(),
          category: String(fd.get('category')),
          status: String(fd.get('status')),
          date: String(fd.get('date')) || getTodayISO(),
          time: String(fd.get('time')).trim(),
          location: String(fd.get('location')).trim(),
          mapsUrl: normalizeUrl(fd.get('mapsUrl')),
          estimatedBudget: Number(fd.get('estimatedBudget')) || 0,
          perPersonNote: String(fd.get('perPersonNote')).trim(),
          albumUrl: normalizeUrl(fd.get('albumUrl')),
          description: String(fd.get('description')).trim(),
          attendance: existing?.attendance || {}
        };
        if (isEdit) {
          const idx = store.data.events.findIndex((x) => x.id === existing.id);
          if (idx !== -1) store.data.events[idx] = item;
        } else {
          store.data.events.unshift(item);
          evtState.expandedIds.add(item.id);
        }
        store.saveData();
        closeModal();
        showToast(isEdit ? 'Đã cập nhật sự kiện.' : `Đã tạo sự kiện mới kèm danh sách tick ${store.students.length} học viên!`, 'success');
        onSaved();
      });
    }
  });
}
