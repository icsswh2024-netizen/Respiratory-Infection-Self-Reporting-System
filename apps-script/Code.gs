/**
 * Backend สำหรับ "แบบรายงานตนเองการติดเชื้อโควิด-19 ของเจ้าหน้าที่โรงพยาบาล"
 * เขียนต่อท้ายชีตเดิม (แท็บ "แบบตอบกลับ") ให้ตรงคอลัมน์ A–R และอ่านกลับมาแสดงบนแดชบอร์ด
 *
 * โครงสร้างคอลัมน์ (ต้องตรงกับหัวตารางเดิม):
 *   A ประทับเวลา | B เดือน | C ปี | D ชื่อ-นามสกุล | E อายุ | F หน่วยงาน | G หน่วยงาน(มาตรฐาน)
 *   H กลุ่มงาน | I กลุ่มภารกิจ | J ตำแหน่ง | K จำนวนวัคซีนโควิด-19 | L วันที่ ATK positive
 *   M สัมผัสเชื้อจาก | N ชื่อผู้ป่วยที่สัมผัส/HN | O วันที่ PCR Detected | P สถานที่รักษา
 *   Q ยาที่ได้รับ | R ครั้งที่ติดเชื้อ
 *
 * วิธี deploy (ทำครั้งเดียว) — ดูรายละเอียดใน DEPLOY-TH.md:
 *   1) เปิด Google Sheet เดิม -> เมนู Extensions (ส่วนขยาย) -> Apps Script
 *   2) วางโค้ดนี้ -> Save
 *   3) Deploy -> New deployment -> Web app
 *        Execute as: Me | Who has access: Anyone -> Deploy -> Authorize
 *   4) คัดลอก Web app URL (ลงท้าย /exec) ไปวางใน index.html ที่ const APPS_SCRIPT_URL = '...';
 */

const SHEET_ID   = '';              // '' = ใช้ชีตที่ผูกกับสคริปต์นี้ (แนะนำ) | หรือใส่ ID ของชีตเป้าหมาย
const SHEET_NAME = 'แบบตอบกลับ';    // ชื่อแท็บที่เก็บข้อมูล (ต้องตรงกับของเดิม)

const THAI_MONTHS = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน',
                     'กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];

// ลำดับ key ให้ตรงกับคอลัมน์ A–R (A ประทับเวลา จัดการแยกต่างหาก)
const FIELD_ORDER = [
  'month', 'year', 'fullName', 'age', 'unit', 'department', 'workGroup',
  'missionGroup', 'position', 'covidVaccineDoses', 'atkPositiveDate', 'exposureFrom',
  'contactPatient', 'pcrDate', 'treatmentPlace', 'medication', 'infectionEpisode'
];

function getSheet_() {
  const ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('หา Spreadsheet ไม่พบ: ตั้งค่า SHEET_ID หรือใช้สคริปต์ที่ผูกกับชีต');
  const sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) throw new Error('ไม่พบแท็บชื่อ "' + SHEET_NAME + '" ในชีต');
  return sh;
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function fmtDate_(v) {
  if (v instanceof Date) {
    return v.getDate() + '/' + (v.getMonth() + 1) + '/' + v.getFullYear();
  }
  return v == null ? '' : String(v);
}

/** GET: ส่งรายงานทั้งหมดกลับ (ใหม่สุดอยู่บน) */
function doGet() {
  try {
    const sh = getSheet_();
    const values = sh.getDataRange().getValues();
    values.shift(); // ตัดหัวตารางออก
    const reports = values
      .filter(function (row) { return String(row[3] || '').trim() !== ''; }) // ต้องมีชื่อ (คอลัมน์ D)
      .map(function (row) {
        return {
          timestamp: fmtDate_(row[0]),
          month: row[1] || '',
          year: row[2] || '',
          fullName: row[3] || '',
          age: row[4] || '',
          unit: row[5] || '',
          department: row[6] || '',
          workGroup: row[7] || '',
          missionGroup: row[8] || '',
          position: row[9] || '',
          covidVaccineDoses: row[10] || '',
          atkPositiveDate: fmtDate_(row[11]),
          exposureFrom: row[12] || '',
          contactPatient: row[13] || '',
          pcrDate: fmtDate_(row[14]),
          treatmentPlace: row[15] || '',
          medication: row[16] || '',
          infectionEpisode: row[17] || ''
        };
      })
      .reverse();
    return json_({ ok: true, count: reports.length, reports: reports });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

/** POST: บันทึกรายงาน 1 รายการ ต่อท้ายแท็บ (body = JSON string, content-type text/plain เลี่ยง CORS preflight) */
function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const sh = getSheet_();
    const now = new Date();
    // ประทับเวลา (A) + เดือน/ปี (B,C) คำนวณฝั่งเซิร์ฟเวอร์เพื่อความถูกต้อง
    body.month = THAI_MONTHS[now.getMonth()];
    body.year = String(now.getFullYear() + 543);
    const row = [now].concat(FIELD_ORDER.map(function (k) {
      return body[k] == null ? '' : body[k];
    }));
    sh.appendRow(row);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}
