// Reactive Store with JSON seed loading + LocalStorage persistence
import { normalizeDateInput } from './utils.js';

const STORAGE_KEY_DATA = 'tmu_n1_32b_portal_data_v8';
const STORAGE_KEY_STUDENTS = 'tmu_n1_32b_students_v6';
const STORAGE_KEY_ADMIN = 'tmu_n1_32b_is_admin_v2';

export function normalizeStudentRecord(s, idx = 0) {
  const rawHobbies = s.soThich ?? s.hobbies ?? [];
  const rawWarnings = s.canhBao ?? s.warnings ?? [];
  const toArray = (v) =>
    Array.isArray(v)
      ? v.map((x) => String(x).trim()).filter(Boolean)
      : (typeof v === 'string' && v.trim()
          ? v.split(/[;,|]/).map((x) => x.trim()).filter(Boolean)
          : []);

  return {
    stt: Number(s.stt) || idx + 1,
    mhv: String(s.mhv || `26BM011${String(idx + 1).padStart(4, '0')}`).trim(),
    hoTen: String(s.hoTen ?? s.fullName ?? `Học viên ${idx + 1}`).trim(),
    ngaySinh: normalizeDateInput(s.ngaySinh ?? s.dob ?? ''),
    gioiTinh: String(s.gioiTinh ?? s.gender ?? 'Nam').trim(),
    lop: String(s.lop ?? s.classCode ?? 'N1').trim(),
    vaiTro: String(s.vaiTro ?? s.role ?? 'Thành viên').trim() || 'Thành viên',
    sdt: String(s.sdt ?? s.phone ?? '').trim(),
    zalo: String(s.zalo ?? '').trim(),
    facebook: String(s.facebook ?? '').trim(),
    coQuan: String(s.coQuan ?? s.company ?? '').trim(),
    linhVuc: String(s.linhVuc ?? s.industry ?? '').trim(),
    queQuan: String(s.queQuan ?? s.hometown ?? '').trim(),
    soThich: toArray(rawHobbies),
    gioiThieu: String(s.gioiThieu ?? s.bio ?? '').trim(),
    ghiChu: String(s.ghiChu ?? s.notes ?? '').trim(),
    canhBao: toArray(rawWarnings)
  };
}

class PortalStore {
  constructor() {
    this.students = [];
    this.data = null;
    this.isAdmin = false;
    this.listeners = new Set();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    for (const fn of this.listeners) {
      fn(this);
    }
  }

  async init() {
    const savedStudents = this._readJSON(STORAGE_KEY_STUDENTS);
    const savedData = this._readJSON(STORAGE_KEY_DATA);
    this.isAdmin = sessionStorage.getItem(STORAGE_KEY_ADMIN) === 'true';

    const [seedStudents, seedData] = await Promise.all([
      fetch('./data/students.json', { cache: 'no-store' }).then((r) => r.json()),
      fetch('./data/portal-data.json', { cache: 'no-store' }).then((r) => r.json())
    ]);

    const rawStudents = Array.isArray(savedStudents) && savedStudents.length ? savedStudents : seedStudents;
    this.students = rawStudents.map((s, idx) => normalizeStudentRecord(s, idx));
    this.data = savedData && savedData.meta ? savedData : seedData;
    if (!Array.isArray(this.data.documents)) {
      this.data.documents = Array.isArray(seedData.documents) ? seedData.documents : [];
    }
    this.notify();
  }

  _readJSON(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  saveStudents() {
    this.students.forEach((s, i) => {
      s.stt = i + 1;
    });
    try {
      localStorage.setItem(STORAGE_KEY_STUDENTS, JSON.stringify(this.students));
    } catch (_) {}
    this.notify();
  }

  saveData() {
    try {
      localStorage.setItem(STORAGE_KEY_DATA, JSON.stringify(this.data));
    } catch (_) {}
    this.notify();
  }

  loginAdmin(pin) {
    const expected = this.data?.meta?.adminPin || '322026';
    if (String(pin).trim() === String(expected)) {
      this.isAdmin = true;
      sessionStorage.setItem(STORAGE_KEY_ADMIN, 'true');
      this.notify();
      return true;
    }
    return false;
  }

  logoutAdmin() {
    this.isAdmin = false;
    sessionStorage.removeItem(STORAGE_KEY_ADMIN);
    this.notify();
  }

  updateAdminPin(newPin) {
    if (!this.isAdmin || !newPin || String(newPin).trim().length < 4) return false;
    this.data.meta.adminPin = String(newPin).trim();
    this.saveData();
    return true;
  }

  async resetToSeed() {
    localStorage.removeItem(STORAGE_KEY_STUDENTS);
    localStorage.removeItem(STORAGE_KEY_DATA);
    await this.init();
  }

  replaceStudents(newStudents) {
    if (!Array.isArray(newStudents) || !newStudents.length) return false;
    this.students = newStudents.map((s, idx) => normalizeStudentRecord(s, idx));
    this.saveStudents();
    return true;
  }

  restoreFullBackup(payload) {
    if (!payload || typeof payload !== 'object') return false;
    if (Array.isArray(payload.students) && payload.students.length) {
      this.students = payload.students.map((s, idx) => normalizeStudentRecord(s, idx));
      this.saveStudents();
    }
    if (payload.portalData && payload.portalData.meta) {
      this.data = payload.portalData;
      if (!Array.isArray(this.data.documents)) this.data.documents = [];
      this.saveData();
    }
    return true;
  }
}

export const store = new PortalStore();
