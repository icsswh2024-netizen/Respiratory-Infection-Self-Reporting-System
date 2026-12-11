/**
 * Backend สำหรับ "ระบบรายงานตนเองโรคติดเชื้อทางเดินหายใจของบุคลากร"
 * Respiratory Infection Self-Reporting System — Google Apps Script Web App
 *
 * หน้าที่:
 *   - doPost : รับข้อมูลจากฟอร์ม (index.html) แล้ว append ลง Google Sheet
 *   - doGet  : ส่งข้อมูลทั้งหมดกลับเป็น JSON ให้แดชบอร์ดแสดงผล
 *
 * วิธี deploy (ทำครั้งเดียว):
 *   1) เปิด Google Sheet ที่จะใช้เก็บข้อมูล
 *   2) เมนู Extensions (ส่วนขยาย) -> Apps Script
 *   3) ลบโค้ดเดิมทั้งหมด แล้ววางโค้ดนี้แทน -> กด Save (ดิสก์)
 *   4) ปุ่ม Deploy -> New deployment -> เลือกชนิด "Web app"
 *        - Execute as:        Me (อีเมลคุณ)
 *        - Who has access:    Anyone
 *      -> Deploy -> Authorize access (อนุญาตสิทธิ์)
 *   5) คัดลอก "Web app URL" (ลงท้ายด้วย /exec)
 *   6) นำ URL ไปวางในไฟล์ index.html ที่บรรทัด const APPS_SCRIPT_URL = '...';
 *
 * หมายเหตุ: ถ้าใช้สคริปต์แบบผูกกับ Sheet (ตามขั้นตอนข้างบน) ไม่ต้องแก้ SHEET_ID
 *           ถ้าเป็นสคริปต์แยก (standalone) ให้ใส่ SHEET_ID ของชีตที่ต้องการ
 */

const SHEET_ID   = '';          // '' = ใช้ Sheet ที่ผูกกับสคริปต์นี้ | หรือใส่ ID ของชีตเป้าหมาย
const SHEET_NAME = 'Reports';   // ชื่อแท็บ/ชีตที่ใช้เก็บข้อมูล

const HEADERS = [
  'timestamp', 'id', 'reportDate', 'staffId', 'fullName', 'position', 'department',
  'phone', 'symptoms', 'onsetDate', 'exposureHistory', 'pathogenType', 'fluSubtype',
  'testResult', 'testMethod', 'testDate', 'workStatus', 'fluVaccine', 'notes'
];

/** คืนค่าออบเจกต์ชีต พร้อมสร้างแท็บ/หัวตารางให้อัตโนมัติถ้ายังไม่มี */
function getSheet_() {
  const ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('หา Spreadsheet ไม่พบ: ตั้งค่า SHEET_ID หรือใช้สคริปต์ที่ผูกกับชีต');
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) sh = ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/** GET: ส่งรายงานทั้งหมดกลับ (ใหม่สุดอยู่บน) */
function doGet() {
  try {
    const sh = getSheet_();
    const values = sh.getDataRange().getValues();
    const headers = values.shift() || HEADERS;
    const reports = values.map(function (row) {
      const o = {};
      headers.forEach(function (h, i) { o[h] = row[i]; });
      // แปลง symptoms กลับเป็น array ให้ frontend ใช้งานต่อได้
      o.symptoms = (typeof o.symptoms === 'string' && o.symptoms)
        ? o.symptoms.split(' / ')
        : (o.symptoms || []);
      return o;
    }).reverse();
    return json_({ ok: true, count: reports.length, reports: reports });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

/** POST: บันทึกรายงาน 1 รายการ (ส่ง body เป็น JSON string, content-type text/plain เพื่อเลี่ยง CORS preflight) */
function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const sh = getSheet_();
    const symptoms = Array.isArray(body.symptoms) ? body.symptoms.join(' / ') : (body.symptoms || '');
    sh.appendRow([
      new Date(),
      body.id || '', body.reportDate || '', body.staffId || '', body.fullName || '',
      body.position || '', body.department || '', body.phone || '', symptoms, body.onsetDate || '',
      body.exposureHistory || '', body.pathogenType || '', body.fluSubtype || '', body.testResult || '',
      body.testMethod || '', body.testDate || '', body.workStatus || '', body.fluVaccine || '', body.notes || ''
    ]);
    return json_({ ok: true, id: body.id });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}
