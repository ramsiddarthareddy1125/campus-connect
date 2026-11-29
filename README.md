# Campus Connect: University Lost & Found Management Portal

Campus Connect is a comprehensive, production-ready web platform developed for university campuses. It facilitates the organized reporting of lost personal belongings, cataloging of found property by good Samaritans or campus staff, verified ownership claim submissions, administrative moderation, and physical item handover tracking.

---

## 1. Features Overview

### Student Features
- **Account Registration & Authentication:** Secure sign-up with Student ID, academic department, and email validation; JWT-based sessions.
- **Reporting Lost Items:** Submit details regarding misplaced items (category, campus location, date, description, private contact details, and optional photo).
- **Reporting Found Items:** Submit discovered items for administrative verification before public release.
- **Browse Public Registry:** Search and filter verified found items by keyword, category, and campus building.
- **Ownership Claims:** Submit detailed proof-of-ownership statements to claim found items (prevents claiming self-reported items or duplicate claims).
- **Personal Dashboard & Tracking:** Real-time metrics, list of submitted reports with approval states, and claim resolution progress.
- **OTP Password Reset:** Email-based verification code dispatch and password recovery with attempt rate-limiting.

### Administrator Features
- **Dedicated Management Gateway:** Separate administrative sign-in and provisioning with `ADMIN_SETUP_KEY`.
- **Operations Dashboard:** Campus-wide statistics including total students, pending reports, open claims, and successfully returned items.
- **Report Moderation:** Inspect details, review uploaded photographs, approve or reject submissions, and attach administrative notes. Only approved found items appear on the public browse directory.
- **Claims Evaluation:** Review students' ownership statements and approve or reject claims. Approving a claim automatically rejects other pending claims for the same item.
- **Physical Handover Confirmation:** Record the official in-person handover of an approved item, marking the claim as `received` and updating the item's status to `returned`.

---

## 2. Technology Stack

- **Frontend:** Semantic HTML5, Modular CSS3 (Design System with CSS variables), Vanilla JavaScript (ES6+), Fetch API, Font Awesome 6.
- **Backend:** Node.js & Express.js (CommonJS modules).
- **Database:** MongoDB & Mongoose ODM.
- **Security & Utilities:** 
  - JWT (`jsonwebtoken`) for stateless session management
  - `bcryptjs` for secure password and OTP hashing
  - `multer` for secure image uploads
  - `nodemailer` for email dispatch with development console fallback
  - `helmet` for HTTP security headers
  - `express-rate-limit` to prevent brute force abuse

---

## 3. Project Directory Structure

```
campus-connect/
│
├── backend/
│   ├── config/
│   │   ├── database.js          # MongoDB connection handler
│   │   └── email.js             # Nodemailer configuration & console fallback
│   │
│   ├── middleware/
│   │   ├── authMiddleware.js    # JWT token verification
│   │   └── adminMiddleware.js   # Administrator role verification
│   │
│   ├── models/
│   │   ├── User.js              # Student & Admin schema
│   │   ├── Item.js              # Lost & Found items schema
│   │   ├── Claim.js             # Ownership claim schema
│   │   └── PasswordReset.js     # OTP password reset schema
│   │
│   ├── routes/
│   │   ├── authRoutes.js        # Registration & login endpoints
│   │   ├── passwordResetRoutes.js # OTP request & verification
│   │   ├── itemRoutes.js        # Item reporting & browsing
│   │   ├── claimRoutes.js       # Claim submission & retrieval
│   │   ├── dashboardRoutes.js   # Student & public metrics
│   │   └── adminRoutes.js       # Admin oversight, review & handover
│   │
│   └── server.js                # Express app entry point
│
├── public/
│   ├── assets/
│   │   └── logo-placeholder.svg # Official university crest emblem
│   ├── css/
│   │   └── style.css            # Unified university design system
│   ├── js/
│   │   ├── main.js              # Shared auth state, navigation & homepage loader
│   │   ├── login.js             # Student sign-in
│   │   ├── register.js          # Student sign-up
│   │   ├── student-dashboard.js # Metrics & reports table
│   │   ├── report.js            # Item reporting form handler
│   │   ├── browse.js            # Search, filter, and item grid
│   │   ├── claims.js            # Claim submission & personal claims view
│   │   ├── admin-login.js       # Admin login & setup provisioning
│   │   ├── admin-dashboard.js   # Admin operations metrics
│   │   ├── admin-items.js       # Admin report review & moderation
│   │   ├── admin-claims.js      # Admin claim adjudication & handover
│   │   ├── forgot-password.js   # OTP request handler
│   │   └── reset-password.js    # OTP verification & password update
│   │
│   ├── index.html               # Institutional landing page
│   ├── login.html               # Student login page
│   ├── register.html            # Student registration page
│   ├── student-dashboard.html   # Student dashboard
│   ├── report.html              # Item reporting page
│   ├── browse.html              # Public found items directory
│   ├── item-details.html        # Detailed item view & claim form
│   ├── my-reports.html          # Student's reports page
│   ├── my-claims.html           # Student's claims tracking
│   ├── admin-login.html         # Admin login & setup page
│   ├── admin-dashboard.html     # Security operations dashboard
│   ├── admin-items.html         # Reports management page
│   ├── admin-claims.html        # Claims & handover page
│   ├── forgot-password.html     # Password reset request
│   └── reset-password.html      # Password update with OTP
│
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## 4. Installation & Setup

### Prerequisites
- Node.js (version 18 or newer recommended)
- A local MongoDB instance OR a free MongoDB Atlas cluster URI

### Step 1: Install Dependencies
Open your terminal in the project root directory and execute:
```bash
npm install
```

### Step 2: Configure Environment Variables
Copy the template configuration file to `.env`:
```bash
cp .env.example .env
```
Open `.env` in your text editor and adjust the values:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/campus_connect
JWT_SECRET=your_super_secret_jwt_key_here
ADMIN_SETUP_KEY=campus_admin_secret_key_2026

# Optional: Nodemailer Gmail SMTP settings
# If omitted or left blank, OTP codes and notifications automatically log to the server console.
EMAIL_USER=your_email@gmail.com
EMAIL_APP_PASSWORD=your_gmail_app_password
EMAIL_FROM_NAME=Campus Connect
```

### Step 3: MongoDB Atlas Setup (Optional Cloud Database)
1. Sign in to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Create a free M0 cluster.
3. Under **Database Access**, create a user with read/write privileges.
4. Under **Network Access**, add IP `0.0.0.0/0` (Allow Access from Anywhere) or your current IP.
5. In **Database** -> **Connect** -> **Drivers**, copy the connection string and paste it as `MONGO_URI` in `.env`.

---

## 5. Running the Application

### Development Mode (with automatic server reload):
```bash
npm run dev
```

### Production / Standard Mode:
```bash
npm start
```

Once running, navigate to:
```
http://localhost:5000
```

---

## 6. Initial Administrator Account Setup

To bootstrap an administrator account:
1. Navigate to `http://localhost:5000/admin-login.html`.
2. Click on the **Admin Setup** tab.
3. Fill in your official Administrator Name, Email, and Desired Password.
4. Enter the `ADMIN_SETUP_KEY` defined in your `.env` file (`campus_admin_secret_key_2026`).
5. Click **Initialize Admin Account**.
6. Switch back to **Staff Login** to access the operations dashboard.

---

## 7. Main API Routes

| Endpoint | Method | Role | Description |
|---|---|---|---|
| `/api/auth/register` | POST | Public | Register new student |
| `/api/auth/login` | POST | Public | Student login (returns JWT) |
| `/api/auth/admin-login` | POST | Public | Administrator login |
| `/api/admin/setup-admin` | POST | Secret Key | Bootstrap admin account |
| `/api/password-reset/request-otp` | POST | Public | Send 6-digit verification code |
| `/api/password-reset/reset-password` | POST | Public | Verify OTP and set new password |
| `/api/items` | POST | Student/Admin | Report a lost or found item (Multipart) |
| `/api/items/browse` | GET | Public | Browse approved found items |
| `/api/items/my-reports` | GET | Student | List user's submitted reports |
| `/api/claims` | POST | Student | Submit ownership claim |
| `/api/claims/my-claims` | GET | Student | List user's submitted claims |
| `/api/dashboard/student` | GET | Student | Student dashboard statistics |
| `/api/dashboard/stats` | GET | Public | Public landing page metrics |
| `/api/admin/dashboard` | GET | Admin | Administrator operations metrics |
| `/api/admin/reports` | GET | Admin | View all submitted reports with filters |
| `/api/admin/reports/:id/status` | PUT | Admin | Approve or reject report |
| `/api/admin/claims` | GET | Admin | View all ownership claims |
| `/api/admin/claims/:id/status` | PUT | Admin | Approve/reject claim (auto-rejects competitors) |
| `/api/admin/claims/:id/handover` | POST | Admin | Confirm item physical handover |
