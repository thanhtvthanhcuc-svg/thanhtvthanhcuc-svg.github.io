// Core utility functions for Lớp N1 - Cao học QLKT 32B (TMU)

export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function normalizeText(str) {
  if (!str) return '';
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

export function formatVND(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('vi-VN').format(num) + 'đ';
}

export function formatDateVN(isoDate) {
  if (!isoDate) return '—';
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDayMonth(isoDate) {
  if (!isoDate) return '—';
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

export function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getBirthYear(ngaySinh) {
  if (!ngaySinh) return null;
  const year = parseInt(String(ngaySinh).slice(0, 4), 10);
  return Number.isFinite(year) ? year : null;
}

export function getGeneration(ngaySinh) {
  const y = getBirthYear(ngaySinh);
  if (!y) return 'Khác';
  if (y < 1990) return '8x';
  if (y < 2000) return '9x';
  return '2k';
}

export function getGenerationBadgeClass(gen) {
  if (gen === '8x') return 'badge-8x';
  if (gen === '9x') return 'badge-9x';
  if (gen === '2k') return 'badge-2k';
  return 'badge-neutral';
}

export function getInitials(hoTen) {
  if (!hoTen) return '?';
  const parts = String(hoTen).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function getHonorific(student) {
  const gen = getGeneration(student.ngaySinh);
  if (gen === '8x') return student.gioiTinh === 'Nữ' ? 'chị' : 'anh';
  if (gen === '9x') return student.gioiTinh === 'Nữ' ? 'chị/bạn' : 'anh/bạn';
  return 'bạn';
}

export function parseBirthMonthDay(ngaySinh) {
  if (!ngaySinh) return null;
  const parts = String(ngaySinh).split('-');
  if (parts.length < 3) return null;
  const month = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);
  if (!month || !day) return null;
  return { month, day };
}

export function daysUntilBirthday(ngaySinh, refDate = new Date()) {
  const md = parseBirthMonthDay(ngaySinh);
  if (!md) return 999;
  const today = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  let next = new Date(today.getFullYear(), md.month - 1, md.day);
  if (next < today) {
    next = new Date(today.getFullYear() + 1, md.month - 1, md.day);
  }
  const diffMs = next.getTime() - today.getTime();
  return Math.round(diffMs / 86400000);
}

export function getBirthdayRadar(students, refDate = new Date()) {
  const currentMonth = refDate.getMonth() + 1;
  const todayList = [];
  const weekList = [];
  const monthList = [];

  for (const s of students) {
    const md = parseBirthMonthDay(s.ngaySinh);
    if (!md) continue;
    const days = daysUntilBirthday(s.ngaySinh, refDate);
    const enriched = { ...s, _daysLeft: days, _birthDay: md.day, _birthMonth: md.month };
    if (days === 0) {
      todayList.push(enriched);
    } else if (days > 0 && days <= 7) {
      weekList.push(enriched);
    }
    if (md.month === currentMonth) {
      monthList.push(enriched);
    }
  }

  weekList.sort((a, b) => a._daysLeft - b._daysLeft);
  monthList.sort((a, b) => a._birthDay - b._birthDay);
  return { todayList, weekList, monthList, currentMonth };
}

export function getDaysFromToday(isoDate) {
  if (!isoDate) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const parts = String(isoDate).split('-').map(Number);
  if (parts.length !== 3) return null;
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export function getDuplicateNameSet(students) {
  const counts = new Map();
  for (const s of students) {
    const key = normalizeText(s.hoTen);
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const dups = new Set();
  for (const [k, v] of counts.entries()) {
    if (v > 1) dups.add(k);
  }
  return dups;
}

export function getEffectiveWarnings(student, dupSet) {
  const list = Array.isArray(student.canhBao) ? [...student.canhBao] : [];
  if (dupSet && dupSet.has(normalizeText(student.hoTen))) {
    if (!list.some((w) => normalizeText(w).includes('trung ho ten'))) {
      list.unshift('Trùng họ tên');
    }
  }
  return list;
}

export function buildBirthdayWishZalo(student) {
  const honor = getHonorific(student);
  const dateStr = formatDayMonth(student.ngaySinh);
  return `🎂🎉 CHÚC MỪNG SINH NHẬT ${student.hoTen.toUpperCase()} (${dateStr})! 🎉🎂\n\nThay mặt tập thể Lớp N1 - Cao học QLKT 32B (TMU), xin gửi lời chúc mừng sinh nhật nồng nhiệt nhất tới ${honor} ${student.hoTen}!\n\nChúc ${honor} tuổi mới thật nhiều sức khỏe, bình an, công việc hanh thông, thăng tiến rực rỡ và luôn đồng hành gắn kết cùng đại gia đình N1 - 32B chúng ta! 💐🥂✨`;
}

export function buildMonthlyBirthdayWishZalo(month, members) {
  const lines = members
    .map((m, idx) => `${idx + 1}. ${m.hoTen} (${formatDayMonth(m.ngaySinh)} • ${getGeneration(m.ngaySinh)})`)
    .join('\n');
  return `🎂✨ CHÚC MỪNG SINH NHẬT CÁC THÀNH VIÊN THÁNG ${month} - LỚP N1 (QLKT 32B - TMU) ✨🎂\n\nThay mặt Ban Cán Sự và toàn thể lớp N1, xin gửi lời chúc mừng sinh nhật ấm áp nhất đến ${members.length} thành viên sinh nhật trong Tháng ${month}:\n\n${lines}\n\nChúc các anh chị em tuổi mới dồi dào sức khỏe, vạn sự như ý, học tập thật tốt và luôn rạng rỡ niềm vui! 💐🎉🥂`;
}

export async function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {
      // Fallback below
    }
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch (_) {
    ok = false;
  }
  document.body.removeChild(ta);
  return ok;
}

export function downloadFile(filename, content, mimeType = 'application/json;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function isProfileConnected(s) {
  if (!s) return false;
  return Boolean(
    (s.sdt && s.sdt.trim()) ||
    (s.zalo && s.zalo.trim()) ||
    (s.coQuan && s.coQuan.trim()) ||
    (s.linhVuc && s.linhVuc.trim()) ||
    (s.queQuan && s.queQuan.trim()) ||
    (Array.isArray(s.soThich) && s.soThich.length > 0) ||
    (s.gioiThieu && s.gioiThieu.trim())
  );
}

export function buildMemberIntroZalo(s) {
  const lines = [
    `👋 XIN CHÀO LỚP N1 - CAO HỌC QLKT 32B (TMU)!`,
    `• Họ tên: ${s.hoTen} (${s.mhv} • ${getGeneration(s.ngaySinh)})`,
    `• Ngày sinh: ${formatDateVN(s.ngaySinh)}`
  ];
  if (s.sdt) lines.push(`• SĐT: ${s.sdt}`);
  if (s.zalo && s.zalo !== s.sdt) lines.push(`• Zalo: ${s.zalo}`);
  if (s.coQuan) lines.push(`• Cơ quan/Công ty: ${s.coQuan}`);
  if (s.linhVuc) lines.push(`• Lĩnh vực chuyên môn: ${s.linhVuc}`);
  if (s.queQuan) lines.push(`• Quê quán: ${s.queQuan}`);
  if (s.soThich?.length) lines.push(`• Sở thích: ${s.soThich.join(', ')}`);
  if (s.facebook) lines.push(`• Facebook/LinkedIn: ${s.facebook}`);
  if (s.gioiThieu) lines.push(`• Giới thiệu: ${s.gioiThieu}`);
  lines.push(`\nRất vui được làm quen và kết nối cùng đại gia đình N1 - 32B! 🤝✨`);
  return lines.join('\n');
}

export function buildProfileCalloutZalo(students) {
  const filled = students.filter(isProfileConnected).length;
  return (
    `🤝 MỜI CẢ LỚP N1 (CAO HỌC QLKT 32B - TMU) CẬP NHẬT THÔNG TIN KẾT NỐI!\n\n` +
    `Chào anh chị em lớp N1! Hiện mới có ${filled}/${students.length} thành viên cập nhật thông tin trên Danh bạ Kết nối của lớp.\n` +
    `Để đại gia đình 8x - 9x - 2k dễ làm quen, hỗ trợ học tập và giao lưu thể thao/công việc, mọi người vui lòng gửi giúp Lớp trưởng thông tin theo mẫu sau (hoặc điền trực tiếp trên Cổng Thông Tin Lớp):\n\n` +
    `1. Họ tên & MHV:\n` +
    `2. SĐT / Zalo:\n` +
    `3. Cơ quan / Công ty:\n` +
    `4. Lĩnh vực chuyên môn:\n` +
    `5. Quê quán:\n` +
    `6. Sở thích (Pickleball, Café, Bóng đá, Du lịch...):\n` +
    `7. Một câu giới thiệu kết nối:\n\n` +
    `Cảm ơn cả nhà rất nhiều! 💐✨`
  );
}

export function studentsToCSV(students) {
  const headers = [
    'STT', 'MHV', 'HoTen', 'NgaySinh', 'GioiTinh', 'SDT', 'Zalo', 'Facebook',
    'CoQuan', 'LinhVuc', 'QueQuan', 'SoThich', 'GioiThieu', 'VaiTro', 'GhiChu', 'CanhBao'
  ];
  const esc = (v) => {
    const s = String(v ?? '');
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const rows = students.map((s, i) => [
    s.stt || i + 1,
    s.mhv || '',
    s.hoTen || '',
    s.ngaySinh || '',
    s.gioiTinh || '',
    s.sdt || '',
    s.zalo || '',
    s.facebook || '',
    s.coQuan || '',
    s.linhVuc || '',
    s.queQuan || '',
    Array.isArray(s.soThich) ? s.soThich.join('; ') : (s.soThich || ''),
    s.gioiThieu || '',
    s.vaiTro || 'Thành viên',
    s.ghiChu || '',
    Array.isArray(s.canhBao) ? s.canhBao.join('; ') : ''
  ].map(esc).join(','));
  return '\uFEFF' + [headers.join(','), ...rows].join('\n');
}

export function parseCSV(text) {
  const cleaned = text.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field.trim());
        field = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && next === '\n') i++;
        row.push(field.trim());
        if (row.some((cell) => cell !== '')) rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell !== '')) rows.push(row);

  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => normalizeText(h).replace(/[^a-z0-9]/g, ''));

  const pick = (cells, keys) => {
    for (const k of keys) {
      const idx = headers.indexOf(k);
      if (idx !== -1 && cells[idx] !== undefined) return cells[idx];
    }
    return '';
  };

  return rows.slice(1).map((cells, idx) => {
    const rawHobbies = pick(cells, ['sothich', 'hobbies', 'sothichcanhan']);
    const rawWarn = pick(cells, ['canhbao', 'warnings', 'luuy']);
    return {
      stt: parseInt(pick(cells, ['stt', 'no']), 10) || idx + 1,
      mhv: pick(cells, ['mhv', 'mahocvien', 'id']) || `32BQLKT${String(idx + 1).padStart(3, '0')}`,
      hoTen: pick(cells, ['hoten', 'hovaten', 'name', 'ten']) || `Học viên ${idx + 1}`,
      ngaySinh: normalizeDateInput(pick(cells, ['ngaysinh', 'dob', 'birthday'])),
      gioiTinh: pick(cells, ['gioitinh', 'gender']) || 'Nam',
      sdt: pick(cells, ['sdt', 'sdtzalo', 'dienthoai', 'phone']),
      coQuan: pick(cells, ['coquan', 'coquancongty', 'congty', 'donvi']),
      linhVuc: pick(cells, ['linhvuc', 'linhvucchuyenmon', 'nganhnghe']) || 'Khác',
      queQuan: pick(cells, ['quequan', 'tinhthanh', 'hometown']),
      soThich: rawHobbies ? rawHobbies.split(/[;|,]/).map((x) => x.trim()).filter(Boolean) : [],
      vaiTro: pick(cells, ['vaitro', 'vaitrotronglop', 'chucvu']) || 'Thành viên',
      ghiChu: pick(cells, ['ghichu', 'ghichudacbiet', 'note']),
      canhBao: rawWarn ? rawWarn.split(/[;|]/).map((x) => x.trim()).filter(Boolean) : []
    };
  });
}

export function normalizeDateInput(val) {
  if (!val) return '';
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dm = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dm) {
    return `${dm[3]}-${dm[2].padStart(2, '0')}-${dm[1].padStart(2, '0')}`;
  }
  return s;
}

export function normalizeUrl(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  return `https://${s}`;
}

export function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

// Inline Lucide-style SVG icons (100% offline-safe)
export const ICONS = {
  dashboard: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>`,
  users: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  cake: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8"/><path d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1"/><path d="M2 21h20"/><path d="M7 8v3"/><path d="M12 8v3"/><path d="M17 8v3"/><path d="M7 4h.01"/><path d="M12 4h.01"/><path d="M17 4h.01"/></svg>`,
  calendar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
  wallet: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/></svg>`,
  book: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>`,
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
  copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
  phone: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`,
  building: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M12 6h.01"/><path d="M12 10h.01"/><path d="M12 14h.01"/><path d="M16 10h.01"/><path d="M16 14h.01"/><path d="M8 10h.01"/><path d="M8 14h.01"/></svg>`,
  mapPin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
  briefcase: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>`,
  plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
  download: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  upload: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
  alert: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  external: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
  shuffle: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>`,
  receipt: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M14 8H8"/><path d="M16 12H8"/><path d="M13 16H8"/></svg>`,
  pin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`,
  edit: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
  trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
  grid: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>`,
  list: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
  camera: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`,
  folder: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`
};
