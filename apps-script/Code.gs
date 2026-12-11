/**
 * Backend "แบบรายงานตนเองการติดเชื้อโควิด-19 ของเจ้าหน้าที่โรงพยาบาล"
 * - บันทึก/อ่านข้อมูลลงชีต "แบบตอบกลับ" (คอลัมน์ A–R)
 * - ระบบล็อกอินแอดมิน (ชีต "Login") — การดูสรุปผล/ประวัติต้องยืนยันตัวตน
 * - จัดการตัวเลือกดรอปดาวน์ (ชีต "Dropdowns") แก้ได้โดยไม่ต้องแก้โค้ด
 *
 * ทุกคำสั่งส่งผ่าน POST (body เป็น JSON string, content-type text/plain เลี่ยง CORS preflight)
 * โดยมีฟิลด์ "action" ระบุชนิดคำสั่ง:
 *   submit        (เปิด)    : บันทึกแบบรายงาน 1 รายการ
 *   getDropdowns  (เปิด)    : ดึงตัวเลือกดรอปดาวน์ไปแสดงในฟอร์ม
 *   login         (เปิด)    : ตรวจรหัสแอดมิน
 *   getReports    (แอดมิน)  : ดึงรายงานทั้งหมด (ต้องมี username/password ถูกต้อง)
 *   saveDropdown  (แอดมิน)  : บันทึกตัวเลือกดรอปดาวน์ของ 1 ฟิลด์
 *   getLogins     (แอดมิน)  : รายชื่อบัญชีแอดมิน (ไม่คืนรหัสผ่าน)
 *   upsertLogin   (แอดมิน)  : เพิ่ม/แก้รหัสบัญชี
 *   deleteLogin   (แอดมิน)  : ลบบัญชี
 *
 * deploy: ดู apps-script/DEPLOY-TH.md (Who has access = Anyone)
 */

const SHEET_ID      = '';
const DATA_SHEET    = 'แบบตอบกลับ';
const LOGIN_SHEET   = 'Login';
const DROPDOWN_SHEET = 'Dropdowns';
const SETTINGS_SHEET = 'Settings';
const RULES_SHEET = 'FieldRules';

// ช่องที่กำหนด "บังคับกรอก/ไม่บังคับ" ได้ + ชื่อแสดงผล + ค่าเริ่มต้น (true = บังคับ)
const RULE_FIELDS = ['prefix','fullName','age','department','missionGroup','position','diseaseType','covidVaccineDoses','atkPositiveDate','exposureFrom','contactPatient','pcrDate','testPlace','symptoms','treatmentPlace','medication','infectionEpisode','doctorLeave'];
const RULE_LABELS = {
  prefix: 'คำนำหน้า', fullName: 'ชื่อ-นามสกุล', age: 'อายุ', department: 'หน่วยงาน',
  missionGroup: 'กลุ่มภารกิจ', position: 'ตำแหน่ง', diseaseType: 'โรคติดเชื้อที่มีอาการ',
  covidVaccineDoses: 'จำนวนวัคซีนโควิด-19', atkPositiveDate: 'วันที่ ATK positive',
  exposureFrom: 'สัมผัสเชื้อจาก', contactPatient: 'ชื่อผู้ป่วยที่สัมผัส/HN', pcrDate: 'วันที่ PCR Detected',
  testPlace: 'สถานที่ตรวจ', symptoms: 'อาการ', treatmentPlace: 'สถานที่รักษา', medication: 'ยาที่ได้รับ',
  infectionEpisode: 'ครั้งที่ติดเชื้อ', doctorLeave: 'ความเห็นแพทย์หยุดงาน'
};
const DEFAULT_REQUIRED = {
  prefix: true, fullName: true, age: true, department: true, missionGroup: true, position: true,
  diseaseType: true, covidVaccineDoses: true, atkPositiveDate: true, exposureFrom: true,
  contactPatient: false, pcrDate: false, testPlace: false, symptoms: false,
  treatmentPlace: false, medication: false, infectionEpisode: true, doctorLeave: true
};

// ค่าตั้งต้นของการตั้งค่าเว็บไซต์ (โลโก้ / ชื่อหัวมุมซ้ายบน / ฟุตเตอร์)
const SETTINGS_KEYS = ['logoUrl1','logoUrl2','titlePrimary','titleSecondary','bannerTitle','bannerSubtitle','footerLeft','footerRight'];
const DEFAULT_SETTINGS = {
  logoUrl1: '',
  logoUrl2: '',
  titlePrimary: 'ระบบรายงานตนเองโรคติดต่อทางเดินหายใจของบุคลากร',
  titleSecondary: 'Infection Control & Prevention',
  bannerTitle: 'แบบรายงานตนเองการโรคติดต่อทางเดินหายใจของบุคลากร โรงพยาบาลศรีสังวรสุโขทัย : Staff Self-Reporting System',
  bannerSubtitle: 'เพื่อการเฝ้าระวังและควบคุมโรคติดต่อทางเดินหายใจของหน่วยควบคุมการติดเชื้อ (IC) กรุณากรอกข้อมูลการติดเชื้อ วันที่ตรวจพบ (ATK/PCR) การสัมผัส และการรักษา',
  footerLeft: 'หน่วยควบคุมและป้องกันการติดเชื้อ (Infection Control Unit) & อาชีวอนามัย',
  footerRight: 'โรงพยาบาลศรีสังวรสุโขทัย — Staff Self-Reporting System'
};

const THAI_MONTHS = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน',
                     'กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];

// ลำดับ key ให้ตรงกับคอลัมน์ B–R (A ประทับเวลา จัดการแยก)
const FIELD_ORDER = [
  'month', 'year', 'fullName', 'age', 'unit', 'department', 'workGroup',
  'missionGroup', 'position', 'covidVaccineDoses', 'atkPositiveDate', 'exposureFrom',
  'contactPatient', 'pcrDate', 'treatmentPlace', 'medication', 'infectionEpisode',
  'diseaseType',  // คอลัมน์ S (ต่อท้าย เพื่อไม่กระทบคอลัมน์เดิม A–R)
  'doctorLeave',  // คอลัมน์ T (ความเห็นแพทย์หยุดงาน เช่น "ไม่หยุด" หรือ "หยุด 5 วัน")
  'testPlace',    // คอลัมน์ U (สถานที่ตรวจ)
  'symptoms',     // คอลัมน์ V (อาการ เลือกได้หลายข้อ คั่นด้วย , )
  'prefix'        // คอลัมน์ W (คำนำหน้า เช่น นาย/นาง/นางสาว)
];

// ลำดับฟิลด์ดรอปดาวน์ + ค่าเริ่มต้น (ใช้ seed ครั้งแรกถ้าชีตว่าง)
const DROPDOWN_FIELDS = ['prefix','diseaseType','department','missionGroup','position','covidVaccineDoses','exposureFrom','testPlace','symptoms','treatmentPlace','medication','infectionEpisode','doctorLeave'];
const DEFAULT_DROPDOWNS = {
  prefix: ['นาย','นาง','นางสาว'],
  diseaseType: ['COVID-19','Influenza A/B (ไข้หวัดใหญ่)','Common Cold (ไข้หวัดทั่วไป)','RSV','มือเท้าปาก'],
  position: ['พยาบาลวิชาชีพ','พยาบาลเทคนิค','ผู้ช่วยพยาบาล','พนักงานช่วยเหลือคนไข้','แพทย์','ทันตแพทย์','เภสัชกร','นักเทคนิคการแพทย์','นักกายภาพบำบัด','เจ้าพนักงานธุรการ','พนักงานทั่วไป','อื่นๆ'],
  doctorLeave: ['ไม่หยุด','หยุด'],
  testPlace: ['ตรวจเอง','ตรวจที่โรงพยาบาล','ตรวจที่สถานพยาบาล','คลินิก','อื่นๆ'],
  symptoms: ['ไข้','ไอ','เจ็บคอ','มีน้ำมูก/คัดจมูก','ปวดเมื่อยตามตัว','ปวดศีรษะ','หายใจลำบาก/เหนื่อย','จมูกไม่ได้กลิ่น/ลิ้นไม่รับรส','ถ่ายเหลว','ไม่มีอาการ','อื่นๆ'],
  department: ['กลุ่มการพยาบาล','ER','ICU','Stroke unit','OPD1','OPD2','อญ','อช','ศช','ศญ','ไตเทียม','สูติกรรม','วิสัญญี','เคมีบำบัด','ห้องส่องกระเพาะ','CSSD','ศูนย์เปล','พิเศษ6/1-2','พิเศษ6/3-4','ทันตกรรม','พยาธิวิทยาคลินิก','งานรังสีวิทยา','เภสัชกรรม','เวชกรรมฟื้นฟู','อาชีวอนามัย','สำนักงานแพทย์','จิตเวชและยาเสพติด','วสค','สังคมสงเคราะห์','โภชนศาสตร์','งานประกันสุขภาพ','งานวิชาการ','ICT','อำนวยการ','งานบริหาร','การเงิน','งานบัญชี','งานทรัพยากรบุคคล','งานแผนนโยบาย','ศูนย์จำหน่าย','ศูนย์สะอาด','งานซักฟอก','งานสนาม','อื่นๆ'],
  missionGroup: ['กลุ่มภารกิจด้านการพยาบาล','กลุ่มภารกิจทุติยภูมิ และตติยภูมิ','กลุ่มภารกิจอำนวยการ','กลุ่มภารกิจพัฒนาระบบบริการฯ','กลุ่มภารกิจบริการปฐมภูมิ'],
  covidVaccineDoses: ['ยังไม่ได้รับ','1 เข็ม','2 เข็ม','3 เข็ม','4 เข็ม','5 เข็ม','6 เข็ม','7 เข็ม','มากกว่า 7 เข็ม'],
  exposureFrom: ['ชุมชน','ครอบครัว','เพื่อนร่วมงาน','ผู้ป่วย','ไม่ทราบ','ไม่แน่ใจ','อื่นๆ'],
  treatmentPlace: ['HI','OPSI','อื่นๆ'],
  medication: ['Molnupiravir','Favipiravir','ไม่ได้รับยา','อื่นๆ'],
  infectionEpisode: ['ครั้งที่ 1','ครั้งที่ 2','ครั้งที่ 3','ครั้งที่ 4']
};

/* ---------- utils ---------- */
function ss_() {
  const ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('หา Spreadsheet ไม่พบ');
  return ss;
}
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function fmtDate_(v) {
  if (v instanceof Date) return v.getDate() + '/' + (v.getMonth() + 1) + '/' + v.getFullYear();
  return v == null ? '' : String(v);
}
function sheetOrCreate_(name, headerRow) {
  const ss = ss_();
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (headerRow && sh.getLastRow() === 0) {
    sh.appendRow(headerRow);
    sh.getRange(1, 1, 1, headerRow.length).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

/* ---------- Login ---------- */
function loginSheet_() {
  const sh = sheetOrCreate_(LOGIN_SHEET, ['username', 'password']);
  if (sh.getLastRow() < 2) {
    // seed บัญชีเริ่มต้น — แนะนำให้เปลี่ยนรหัสทันทีผ่านแท็บ "ข้อมูลล็อกอิน" หรือแก้ในชีตนี้
    sh.appendRow(['admin', 'admin1234']);
  }
  return sh;
}
function readLogins_() {
  const v = loginSheet_().getDataRange().getValues();
  v.shift();
  return v.filter(function (r) { return String(r[0]).trim() !== ''; })
          .map(function (r) { return { username: String(r[0]).trim(), password: String(r[1]) }; });
}
function checkAuth_(body) {
  const u = String(body.username || '').trim();
  const p = String(body.password || '');
  if (!u) return false;
  return readLogins_().some(function (row) { return row.username === u && row.password === p; });
}

/* ---------- Dropdowns (รูปแบบแนวกว้าง: field = หัวคอลัมน์, value = แถวใต้คอลัมน์) ---------- */
// เขียน map {field: [values]} ลงชีตแบบแนวกว้าง — field อยู่แถวหัว ค่าต่างๆ ไล่ลงเป็นแถว
function writeDropdownsWide_(sh, map) {
  const cols = DROPDOWN_FIELDS.slice();
  Object.keys(map).forEach(function (k) { if (cols.indexOf(k) === -1) cols.push(k); });
  let maxLen = 0;
  cols.forEach(function (f) { maxLen = Math.max(maxLen, (map[f] || []).length); });
  const grid = [cols.slice()];
  for (var r = 0; r < maxLen; r++) {
    grid.push(cols.map(function (f) { return (map[f] || [])[r] || ''; }));
  }
  sh.clearContents();
  sh.getRange(1, 1, grid.length, cols.length).setValues(grid);
  sh.getRange(1, 1, 1, cols.length).setFontWeight('bold');
  sh.setFrozenRows(1);
}
function dropdownSheet_() {
  const ss = ss_();
  let sh = ss.getSheetByName(DROPDOWN_SHEET);
  if (!sh) sh = ss.insertSheet(DROPDOWN_SHEET);
  if (sh.getLastRow() === 0) writeDropdownsWide_(sh, DEFAULT_DROPDOWNS); // seed ครั้งแรก
  return sh;
}
function readDropdowns_() {
  const grid = dropdownSheet_().getDataRange().getValues();
  const map = {};
  DROPDOWN_FIELDS.forEach(function (f) { map[f] = []; });
  if (!grid.length) return map;
  const header = grid[0].map(function (h) { return String(h).trim(); });
  header.forEach(function (f, c) {
    if (!f) return;
    if (!map[f]) map[f] = [];
    for (var r = 1; r < grid.length; r++) {
      const val = String(grid[r][c] == null ? '' : grid[r][c]).trim();
      if (val) map[f].push(val);
    }
  });
  return map;
}
function saveDropdown_(field, values) {
  if (DROPDOWN_FIELDS.indexOf(field) === -1) throw new Error('ฟิลด์ไม่ถูกต้อง: ' + field);
  const sh = dropdownSheet_();
  const map = readDropdowns_();
  map[field] = (values || []).map(function (v) { return String(v).trim(); }).filter(function (v) { return v; });
  writeDropdownsWide_(sh, map);
}

/* ---------- Settings (โลโก้ / ชื่อหัว / ฟุตเตอร์) ---------- */
function settingsSheet_() {
  const sh = sheetOrCreate_(SETTINGS_SHEET, ['key', 'value']);
  if (sh.getLastRow() < 2) {
    const rows = SETTINGS_KEYS.map(function (k) { return [k, DEFAULT_SETTINGS[k]]; });
    sh.getRange(2, 1, rows.length, 2).setValues(rows);
  }
  return sh;
}
function readSettings_() {
  const v = settingsSheet_().getDataRange().getValues();
  v.shift();
  const map = {};
  SETTINGS_KEYS.forEach(function (k) { map[k] = DEFAULT_SETTINGS[k]; });
  v.forEach(function (r) {
    const k = String(r[0]).trim();
    if (k) map[k] = String(r[1] == null ? '' : r[1]);
  });
  return map;
}
function saveSettings_(obj) {
  obj = obj || {};
  const sh = settingsSheet_();
  const current = readSettings_();
  SETTINGS_KEYS.forEach(function (k) {
    if (Object.prototype.hasOwnProperty.call(obj, k)) current[k] = String(obj[k] == null ? '' : obj[k]);
  });
  const next = [['key', 'value']].concat(SETTINGS_KEYS.map(function (k) { return [k, current[k]]; }));
  sh.clearContents();
  sh.getRange(1, 1, next.length, 2).setValues(next);
  sh.getRange(1, 1, 1, 2).setFontWeight('bold');
}

/* ---------- Field rules (บังคับกรอก/ไม่บังคับ แต่ละช่อง) ---------- */
// คอลัมน์: field | ชื่อช่อง | บังคับกรอก (ใส่ "ใช่" = บังคับ, "ไม่ใช่" = ไม่บังคับ)
function isTrueFlag_(v) {
  const s = String(v == null ? '' : v).trim().toLowerCase();
  return s === 'ใช่' || s === 'บังคับ' || s === 'true' || s === 'yes' || s === 'y' || s === '1' || s === '✔' || s === '✓';
}
function rulesSheet_() {
  const sh = sheetOrCreate_(RULES_SHEET, ['field', 'ชื่อช่อง', 'บังคับกรอก (ใช่/ไม่ใช่)']);
  if (sh.getLastRow() < 2) {
    const rows = RULE_FIELDS.map(function (f) {
      return [f, RULE_LABELS[f] || f, DEFAULT_REQUIRED[f] ? 'ใช่' : 'ไม่ใช่'];
    });
    sh.getRange(2, 1, rows.length, 3).setValues(rows);
  }
  return sh;
}
function readFieldRules_() {
  const sh = rulesSheet_();
  const v = sh.getDataRange().getValues();
  v.shift();
  const map = {};
  RULE_FIELDS.forEach(function (f) { map[f] = !!DEFAULT_REQUIRED[f]; });
  v.forEach(function (r) {
    const f = String(r[0]).trim();
    if (f && RULE_FIELDS.indexOf(f) !== -1) map[f] = isTrueFlag_(r[2]);
  });
  return map;
}
function saveFieldRules_(obj) {
  obj = obj || {};
  const sh = rulesSheet_();
  const current = readFieldRules_();
  RULE_FIELDS.forEach(function (f) {
    if (Object.prototype.hasOwnProperty.call(obj, f)) current[f] = !!obj[f];
  });
  const header = ['field', 'ชื่อช่อง', 'บังคับกรอก (ใช่/ไม่ใช่)'];
  const next = [header].concat(RULE_FIELDS.map(function (f) {
    return [f, RULE_LABELS[f] || f, current[f] ? 'ใช่' : 'ไม่ใช่'];
  }));
  sh.clearContents();
  sh.getRange(1, 1, next.length, 3).setValues(next);
  sh.getRange(1, 1, 1, 3).setFontWeight('bold');
}

/* ---------- Reports ---------- */
function appendReport_(body) {
  const sh = sheetOrCreate_(DATA_SHEET);
  // ใส่หัวคอลัมน์ต่อท้ายให้อัตโนมัติถ้ายังว่าง (คอลัมน์เดิม A–R ไม่ถูกแตะ)
  if (sh.getLastRow() >= 1 && String(sh.getRange(1, 19).getValue()).trim() === '') {
    sh.getRange(1, 19).setValue('โรคติดเชื้อที่มีอาการ').setFontWeight('bold'); // S
  }
  if (sh.getLastRow() >= 1 && String(sh.getRange(1, 20).getValue()).trim() === '') {
    sh.getRange(1, 20).setValue('ความเห็นแพทย์หยุดงาน').setFontWeight('bold'); // T
  }
  if (sh.getLastRow() >= 1 && String(sh.getRange(1, 21).getValue()).trim() === '') {
    sh.getRange(1, 21).setValue('สถานที่ตรวจ').setFontWeight('bold'); // U
  }
  if (sh.getLastRow() >= 1 && String(sh.getRange(1, 22).getValue()).trim() === '') {
    sh.getRange(1, 22).setValue('อาการ').setFontWeight('bold'); // V
  }
  if (sh.getLastRow() >= 1 && String(sh.getRange(1, 23).getValue()).trim() === '') {
    sh.getRange(1, 23).setValue('คำนำหน้า').setFontWeight('bold'); // W
  }
  const now = new Date();
  body.month = THAI_MONTHS[now.getMonth()];
  body.year = String(now.getFullYear() + 543);
  const row = [now].concat(FIELD_ORDER.map(function (k) { return body[k] == null ? '' : body[k]; }));
  sh.appendRow(row);
}
function readReports_() {
  const sh = sheetOrCreate_(DATA_SHEET);
  const values = sh.getDataRange().getValues();
  values.shift();
  return values
    .filter(function (row) { return String(row[3] || '').trim() !== ''; })
    .map(function (row) {
      return {
        timestamp: fmtDate_(row[0]), month: row[1] || '', year: row[2] || '',
        fullName: row[3] || '', age: row[4] || '', unit: row[5] || '', department: row[6] || '',
        workGroup: row[7] || '', missionGroup: row[8] || '', position: row[9] || '',
        covidVaccineDoses: row[10] || '', atkPositiveDate: fmtDate_(row[11]), exposureFrom: row[12] || '',
        contactPatient: row[13] || '', pcrDate: fmtDate_(row[14]), treatmentPlace: row[15] || '',
        medication: row[16] || '', infectionEpisode: row[17] || '',
        diseaseType: row[18] || '', doctorLeave: row[19] || '', testPlace: row[20] || '',
        symptoms: row[21] || '', prefix: row[22] || ''
      };
    })
    .reverse();
}

/* ---------- entry points ---------- */
function doGet() {
  // ไม่คืนข้อมูลใดๆ เพื่อความปลอดภัย — ข้อมูลทั้งหมดต้องผ่าน POST + ยืนยันตัวตน
  return json_({ ok: true, service: 'COVID-19 staff self-report API' });
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const action = body.action || 'submit';

    // ---- เปิดให้ทุกคน ----
    if (action === 'submit') { appendReport_(body); return json_({ ok: true }); }
    if (action === 'getDropdowns') { return json_({ ok: true, dropdowns: readDropdowns_() }); }
    if (action === 'getSettings') { return json_({ ok: true, settings: readSettings_() }); }
    if (action === 'getFieldRules') { return json_({ ok: true, rules: readFieldRules_() }); }
    if (action === 'login') { return json_({ ok: checkAuth_(body) }); }

    // ---- ต้องเป็นแอดมิน ----
    if (!checkAuth_(body)) return json_({ ok: false, error: 'unauthorized' });

    if (action === 'getReports') return json_({ ok: true, reports: readReports_() });
    if (action === 'saveDropdown') { saveDropdown_(body.field, body.values); return json_({ ok: true }); }
    if (action === 'saveSettings') { saveSettings_(body.settings); return json_({ ok: true, settings: readSettings_() }); }
    if (action === 'saveFieldRules') { saveFieldRules_(body.rules); return json_({ ok: true, rules: readFieldRules_() }); }
    if (action === 'getLogins') return json_({ ok: true, users: readLogins_().map(function (u) { return u.username; }) });
    if (action === 'upsertLogin') {
      const sh = loginSheet_();
      const v = sh.getDataRange().getValues(); const header = v.shift();
      const uname = String(body.targetUser || '').trim();
      const pwd = String(body.targetPassword || '');
      if (!uname || !pwd) return json_({ ok: false, error: 'ต้องระบุ username และ password' });
      let found = false;
      v.forEach(function (r) { if (String(r[0]).trim() === uname) { r[1] = pwd; found = true; } });
      if (!found) v.push([uname, pwd]);
      const next = [header].concat(v);
      sh.clearContents();
      sh.getRange(1, 1, next.length, 2).setValues(next);
      sh.getRange(1, 1, 1, 2).setFontWeight('bold');
      return json_({ ok: true });
    }
    if (action === 'deleteLogin') {
      const uname = String(body.targetUser || '').trim();
      const logins = readLogins_();
      if (logins.length <= 1) return json_({ ok: false, error: 'ต้องเหลือบัญชีแอดมินอย่างน้อย 1 บัญชี' });
      const sh = loginSheet_();
      const kept = logins.filter(function (u) { return u.username !== uname; });
      sh.clearContents();
      sh.getRange(1, 1, 1, 2).setValues([['username', 'password']]);
      if (kept.length) sh.getRange(2, 1, kept.length, 2).setValues(kept.map(function (u) { return [u.username, u.password]; }));
      sh.getRange(1, 1, 1, 2).setFontWeight('bold');
      return json_({ ok: true });
    }

    return json_({ ok: false, error: 'unknown action: ' + action });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}
