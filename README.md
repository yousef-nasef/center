---
title: CenterLogeen
emoji: 🎓
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 8080
pinned: false
---

# موقع إدارة السنتر التعليمي (MEAN Stack)

تطبيق إدارة سنتر تعليمي بواجهة عربية كاملة (`RTL`) مبني على **MongoDB / Mongoose + Express / Node.js + Angular**.

## المتطلبات
- Node.js 20+
- MongoDB (محلي على `mongodb://127.0.0.1:27017` أو عبر `MONGODB_URI`)

## التشغيل السريع

### 1. الخادم الخلفي (Backend)
```powershell
cd backend
copy .env.example .env
npm install
npm run seed   # اختياري: إضافة بيانات تجريبية
npm run dev
```
يعمل الـ API على `http://localhost:5000/api`.

### 2. الواجهة الأمامية (Angular RTL)
```powershell
cd frontend
npm install
npm start
```
تعمل الواجهة على `http://localhost:4200` وتقوم بتوجيه طلبات `/api` تلقائياً إلى الخادم الخلفي عبر `proxy.conf.json`.
