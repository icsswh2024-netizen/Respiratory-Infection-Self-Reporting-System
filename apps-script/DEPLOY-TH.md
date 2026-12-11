# วิธีเชื่อมระบบกับ Google Sheet (Apps Script)

ทำให้ฟอร์มรายงานเก็บข้อมูลจริงลง Google Sheet (ไม่หายเมื่อรีเฟรช) โดยไม่ต้องมีเซิร์ฟเวอร์ ใช้ของฟรีจาก Google ทั้งหมด

## ขั้นตอน (ทำครั้งเดียว ~5 นาที)

### 1) สร้าง Google Sheet
- ไปที่ https://sheets.google.com สร้างชีตเปล่า 1 ไฟล์ ตั้งชื่อเช่น `Respiratory Reports`
- (ไม่ต้องสร้างหัวตารางเอง สคริปต์จะสร้างแท็บ `Reports` + หัวตารางให้อัตโนมัติ)

### 2) เปิด Apps Script
- ในชีตนั้น เมนู **Extensions (ส่วนขยาย) → Apps Script**
- ลบโค้ดเดิมทั้งหมด แล้ววางเนื้อหาจากไฟล์ [`Code.gs`](./Code.gs) ลงไป
- กด **Save** (ไอคอนดิสก์)

### 3) Deploy เป็น Web App
- กดปุ่ม **Deploy → New deployment**
- ไอคอนเฟือง ⚙️ เลือก **Web app**
- ตั้งค่า:
  - **Execute as:** `Me` (อีเมลคุณ)
  - **Who has access:** `Anyone`
- กด **Deploy → Authorize access** แล้วอนุญาตสิทธิ์ของบัญชีคุณ
  - ถ้าเจอหน้าเตือน "Google hasn't verified this app" → กด **Advanced → Go to (ชื่อโปรเจกต์) (unsafe)** แล้ว **Allow** (ปลอดภัย เพราะเป็นสคริปต์ของคุณเอง)

### 4) คัดลอก URL มาใส่ในเว็บ
- หลัง Deploy สำเร็จ จะได้ **Web app URL** ลงท้ายด้วย `/exec` → คัดลอกไว้
- เปิดไฟล์ `index.html` หาบรรทัด:
  ```js
  const APPS_SCRIPT_URL = '';
  ```
  แล้วใส่ URL ลงไป เช่น:
  ```js
  const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfyc.../exec';
  ```
- Commit/push ขึ้น GitHub → GitHub Pages จะอัปเดตเอง

## เสร็จแล้ว
- กดส่งรายงานในเว็บ → ข้อมูลจะไป append ที่แท็บ `Reports` ใน Google Sheet
- แดชบอร์ดจะดึงข้อมูลจริงมาแสดง (ถ้า `APPS_SCRIPT_URL` ว่าง ระบบจะทำงานแบบ demo ในหน่วยความจำเหมือนเดิม)

## แก้ไขเมื่อแก้โค้ด Code.gs ภายหลัง
ทุกครั้งที่แก้ `Code.gs` ต้อง **Deploy → Manage deployments → แก้ไข (ดินสอ) → Version: New version → Deploy** เพื่อให้ URL เดิมใช้โค้ดใหม่

## หมายเหตุด้านความปลอดภัย / PDPA
- "Who has access: Anyone" หมายถึงใครก็ยิง URL ส่งข้อมูลได้ เหมาะกับฟอร์มรายงานภายในที่ไม่เปิดเผย URL
- ข้อมูลบุคลากรเป็นข้อมูลส่วนบุคคล/สุขภาพ ควรจำกัดสิทธิ์การเข้าถึงไฟล์ Google Sheet ให้เฉพาะผู้ดูแล (IC/ผู้ที่เกี่ยวข้อง)
- หากต้องการความปลอดภัยสูงขึ้น สามารถเพิ่ม token ลับใน `doPost` ให้ตรวจก่อนบันทึกได้
