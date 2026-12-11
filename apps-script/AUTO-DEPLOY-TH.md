# ให้ GitHub อัปเดตโค้ดเข้า Apps Script อัตโนมัติ (clasp + GitHub Actions)

เป้าหมาย: แก้ `apps-script/Code.gs` บน GitHub แล้ว **โค้ดเข้าโปรเจกต์ Apps Script เองอัตโนมัติ** ไม่ต้องก๊อปวาง

ไฟล์ที่ตั้งค่าให้แล้วในโปรเจกต์:
- `.clasp.json` — ชี้ไปยัง Script ID ของคุณ (`1OZPVLYWH6MFLza5ui8QHsPnB_hXwvQeq1fd6p751LFZANUcpeldfwu-g`)
- `apps-script/appsscript.json` — manifest (เขตเวลา Asia/Bangkok, web app = Anyone)
- `.github/workflows/deploy-appsscript.yml` — รัน `clasp push` อัตโนมัติเมื่อ push เข้า `main`

## สิ่งที่คุณต้องทำครั้งเดียว (ผมทำแทนไม่ได้ เพราะต้องใช้บัญชี Google ของคุณ)

### 1) เปิด Apps Script API
ไปที่ https://script.google.com/home/usersettings → เปิด **Google Apps Script API = On**

### 2) สร้างกุญแจล็อกอิน clasp (บนเครื่องคุณ)
ติดตั้ง Node.js ก่อน แล้วรันใน Terminal/CMD:
```bash
npm install -g @google/clasp@2.4.2
clasp login
```
- เบราว์เซอร์จะเปิดให้ล็อกอิน Google (ใช้บัญชีที่เป็นเจ้าของโปรเจกต์ Apps Script) แล้วกด Allow
- เสร็จแล้วจะได้ไฟล์กุญแจที่ `~/.clasprc.json` (Windows: `C:\Users\<ชื่อคุณ>\.clasprc.json`)

### 3) เอากุญแจไปใส่เป็น GitHub Secret
- เปิดไฟล์ `~/.clasprc.json` คัดลอกเนื้อหา **ทั้งหมด** (เป็น JSON)
- ไปที่ repo บน GitHub → **Settings → Secrets and variables → Actions → New repository secret**
  - **Name:** `CLASPRC_JSON`
  - **Secret:** วางเนื้อหาไฟล์ทั้งหมด
- กด **Add secret**

> ⚠️ ไฟล์นี้คือกุญแจเข้าบัญชี อย่า commit ลงโค้ด ให้ใส่เป็น Secret เท่านั้น (ใส่ใน GitHub Secret ปลอดภัย เพราะถูกเข้ารหัสและไม่แสดงใน log)

### 4) เสร็จ — ทดสอบ
- แก้ `apps-script/Code.gs` อะไรก็ได้แล้ว push เข้า `main` (หรือไปแท็บ **Actions → Deploy to Google Apps Script → Run workflow**)
- Actions จะรัน `clasp push` อัปเดตโค้ดเข้าโปรเจกต์ให้เอง

## (ไม่บังคับ) ให้ Web App /exec อัปเดตอัตโนมัติด้วย โดยไม่เปลี่ยน URL
`clasp push` อัปเดตแค่ "โค้ด" แต่ Web App ที่เปิดใช้งาน (URL `/exec`) ยังชี้เวอร์ชันเดิม ถ้าต้องการให้ URL เดิมใช้โค้ดใหม่ทุกครั้ง:
1. Deploy เป็น Web App ครั้งแรกด้วยมือ (ตาม `DEPLOY-TH.md`) จะได้ **Deployment ID** (ขึ้นต้น `AKfycb...`) และ **Web app URL** (`/exec`)
2. เพิ่ม GitHub Secret ชื่อ **`DEPLOYMENT_ID`** = Deployment ID นั้น
3. workflow จะรัน `clasp deploy -i <DEPLOYMENT_ID>` ให้อัตโนมัติ — URL `/exec` เดิมจะใช้โค้ดใหม่ทุก push
4. นำ **Web app URL** (`/exec`) ไปวางใน `index.html` ที่ `const APPS_SCRIPT_URL = '...';` (ครั้งเดียว)

## หมายเหตุ
- workflow ตั้งให้ทำงานเมื่อ push เข้า **`main`** — งานที่อยู่บน branch อื่นจะยังไม่ trigger จนกว่าจะ merge เข้า main
- ถ้า Actions ขึ้น error ว่าไม่พบ `CLASPRC_JSON` แปลว่ายังไม่ได้เพิ่ม Secret ในขั้นตอนที่ 3
