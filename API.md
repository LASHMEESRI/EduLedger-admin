# LearnSphere Admin & Public Integration API Reference

Base URL: `<APP_URL>` (e.g., `http://localhost:3000` in development)

## Authentication & Role Isolation

Tokens and session cookies are strictly isolated across three distinct roles:

| Role | Token Source | JWT Secret Env Var | Session Cookie |
| :--- | :--- | :--- | :--- |
| **Administrator** (`admin` / `super_admin`) | `Authorization: Bearer <token>` or cookie + `X-Requested-With: XMLHttpRequest` | `JWT_SECRET` | `lbms_admin_session` |
| **Staff / Instructor** (`staff`, `accountStatus === 'Approved'`) | `Authorization: Bearer <token>` or cookie | `STAFF_JWT_SECRET` | `learnsphere_staff_session` |
| **Student** (`student`) | `Authorization: Bearer <token>` or cookie | `STUDENT_JWT_SECRET` | `learnsphere_student_session` |

Tokens from one role are rejected (`401`/`403`) on routes belonging to any other role.

### CORS Configuration
- Read-only `GET /api/public/courses`, `GET /api/public/courses/:courseId`, `GET /api/public/reviews`, and `GET /api/public/certificates/verify/:certificateId` allow `origin: '*'`.
- Authenticated and mutating `/api/public/*` routes allow origins configured in `LEARNSPHERE_URL`, `LEARNSPHERE_USER_URL`, `CORS_ALLOWED_ORIGINS`, `APP_URL`, `http://localhost:*`, and `https://*.run.app` with `credentials: true` and `Authorization` header support.

---

## 1. Health Check

### `GET /api/health`
Returns server and MongoDB Atlas status.
```json
{
  "success": true,
  "service": "learnsphere-admin-api",
  "dbConnected": true,
  "dbConfigured": true,
  "dbError": null
}
```

---

## 2. Public & LearnSphere Student API (`/api/public`)

### 2.1 Course Catalogue (Public, No Auth)

#### `GET /api/public/courses`
Lists published, non-archived courses. Never returns quiz questions or correct answers.
- **Query Params**: `category` (`Technical` | `Non-Technical`), `track` (string), `level` or `difficulty` (`Beginner` | `Intermediate` | `Advanced`), `search` (string)
- **Response (`200`)**:
```json
{
  "success": true,
  "data": [
    {
      "_id": "...",
      "courseId": "CRS-1001",
      "slug": "full-stack-web-development",
      "courseName": "Full-Stack Web Development",
      "title": "Full-Stack Web Development",
      "description": "...",
      "category": "Technical",
      "track": "Coding Classes",
      "level": "Intermediate",
      "difficulty": "Intermediate",
      "isPublished": true,
      "instructor": { "name": "...", "role": "..." },
      "duration": "12 Weeks",
      "price": 14999,
      "thumbnail": "https://...",
      "videoUrl": "https://youtu.be/XIR20HH8mNY?si=uk-uSveAObOHxv1i",
      "videoId": "XIR20HH8mNY",
      "embedUrl": "https://www.youtube-nocookie.com/embed/XIR20HH8mNY?rel=0",
      "quizPassMarks": 9,
      "quizTotalQuestions": 10,
      "quizCount": 10,
      "modules": [
        {
          "moduleId": "MOD-1",
          "title": "...",
          "description": "...",
          "order": 1,
          "topics": [
            {
              "topicId": "TOP-1-1",
              "title": "...",
              "duration": "25 mins",
              "summary": "...",
              "videoUrl": "https://youtu.be/...",
              "order": 1,
              "studyNotes": [{ "noteId": "...", "title": "...", "content": "..." }],
              "keyConcepts": [{ "conceptId": "...", "title": "...", "content": "..." }],
              "practicalExample": { "label": "...", "content": "..." },
              "resources": [{ "resourceId": "RES-1", "title": "Cheat Sheet", "type": "PDF", "url": "https://..." }]
            }
          ]
        }
      ]
    }
  ]
}
```

#### `GET /api/public/courses/:courseId`
Fetches a single published, non-archived course by `slug`, `courseId` (e.g. `CRS-1001`), or MongoDB `_id`.

---

### 2.2 Student Authentication (Rate-Limited)

#### `POST /api/public/student/signup`
Creates or activates a Student account (enforces one `Student` record per email).
- **Body**: `{ "fullName": "Asha Nair", "email": "asha@example.com", "password": "Password123", "phone": "+919876543210", "learningMode": "Online" }`
- **Response (`201`)**:
```json
{
  "success": true,
  "message": "Student account created successfully.",
  "data": {
    "student": {
      "_id": "...",
      "studentId": "STU-2026-0001",
      "fullName": "Asha Nair",
      "email": "asha@example.com",
      "phone": "+919876543210",
      "learningMode": "Online",
      "registrationDate": "...",
      "role": "student"
    },
    "token": "<student-jwt>"
  }
}
```

#### `POST /api/public/student/login`
- **Body**: `{ "email": "asha@example.com", "password": "Password123" }`
- **Response (`200`)**: `{ "success": true, "data": { "student": { ... }, "token": "<student-jwt>" } }`

#### `GET /api/public/student/me` *(Student JWT required)*
Returns student profile, active enrollments (with `progressPercentage`, `completedTopicIds`, `quizUnlocked`, and course metadata), and earned certificates.

---

### 2.3 Enrollment, Progress & Attendance *(Student JWT required)*

#### `POST /api/public/enroll`
Enrolls the authenticated student in a published course. Creates a `CourseEnrollment` and, if `course.price > 0`, records a `Payment`. Skips `Payment` creation for free courses (`price === 0`).
- **Body**: `{ "courseId": "full-stack-web-development", "paymentMethod": "UPI", "amountPaid": 14999, "transactionReference": "TXN123", "notes": "Optional" }`
  - `courseId` accepts `slug`, `courseId`, or `_id`.
  - `paymentMethod`: `'UPI' | 'Card' | 'Net Banking' | 'Cash' | 'Bank Transfer'` (optional, defaults to `'UPI'`).
  - `amountPaid`: optional, defaults to `course.price` (`0 <= amountPaid <= course.price`).
- **Response (`201`)**: `{ "success": true, "message": "...", "data": { "enrollment": { ... }, "payment": { ... } | null } }`

#### `PATCH /api/public/enrollments/:courseId/progress`
Server-recomputes `progressPercentage` and `completionStatus` from valid course topics.
- **Params**: `:courseId` (`slug`, `courseId`, or `_id`)
- **Body**: `{ "completedTopicIds": ["TOP-1-1", "TOP-1-2"] }` or `{ "topicId": "TOP-1-1", "completed": true }`
- **Response (`200`)**:
```json
{
  "success": true,
  "data": {
    "enrollment": { ... },
    "totalTopics": 6,
    "completedCount": 6,
    "quizUnlocked": true
  }
}
```

#### `POST /api/public/attendance/login`
Idempotent daily attendance marker for `Online` learning mode students (uses authenticated Student JWT).
- **Body**: `{ "courseId": "optional-course-id-or-slug", "sessionId": "optional-session-id" }`
- **Response (`201` on new / `200` if already recorded today)**: `{ "success": true, "alreadyRecorded": false, "data": { ... } }`

#### `POST /api/public/register` *(Legacy Guest Registration)*
Kept for backward compatibility with direct registration forms without student login.
- **Body**: `{ "fullName": "...", "email": "...", "phone": "...", "learningMode": "Online", "courseId": "...", "address": "..." }`

---

### 2.4 Quiz Engine & Certificates

#### `GET /api/public/courses/:courseId/quiz` *(Student JWT required)*
Unlocks ONLY when `completedTopicIds` covers 100% of course topics (`403` otherwise). Returns a fresh shuffled question order and per-question shuffled options. **Never returns `correctIndex` or `explanation`.**
- **Response (`200`)**:
```json
{
  "success": true,
  "data": {
    "attemptId": "...",
    "attemptNumber": 1,
    "courseId": "CRS-1001",
    "courseName": "Full-Stack Web Development",
    "passMarks": 9,
    "totalQuestions": 10,
    "questions": [
      { "questionId": "Q1", "question": "...", "options": ["...", "...", "...", "..."] }
    ]
  }
}
```

#### `POST /api/public/courses/:courseId/quiz/submit` *(Student JWT required)*
Strictly grades the attempt on the server and automatically issues a one-time unique `Certificate` (`CERT-YYYY-NNNN`) if `score >= passMarks`. Unlimited re-attempts are allowed.
- **Body**: `{ "attemptId": "...", "answers": [{ "questionId": "Q1", "selectedIndex": 2 }] }`
- **Response (`200`)**:
```json
{
  "success": true,
  "data": {
    "attemptId": "...",
    "attemptNumber": 1,
    "score": 9,
    "total": 10,
    "passMarks": 9,
    "passed": true,
    "submittedAt": "...",
    "review": [
      {
        "questionId": "Q1",
        "question": "...",
        "selectedOption": "...",
        "correctOption": "...",
        "isCorrect": true,
        "explanation": "..."
      }
    ],
    "certificate": {
      "certificateId": "CERT-2026-0001",
      "studentName": "Asha Nair",
      "courseName": "Full-Stack Web Development",
      "issuedAt": "...",
      "score": 9,
      "total": 10,
      "directorName": "...",
      "directorSignatureUrl": "...",
      "instructorName": "...",
      "organisationName": "LearnSphere",
      "logoUrl": "..."
    }
  }
}
```

#### `GET /api/public/certificates/me` *(Student JWT required)*
Lists all certificates earned by the authenticated student.

#### `GET /api/public/certificates/verify/:certificateId` *(Public, No Auth)*
Verifies a certificate ID (e.g., `CERT-2026-0001`) and returns its authentic metadata or `404`.

---

### 2.5 Student Doubts *(Student JWT required)*

#### `GET /api/public/doubts`
Lists doubts submitted by the authenticated student (`?courseId=` optional). Returns `doubtId` (`DBT-YYYY-NNNN`), `moduleId`, `moduleTitle`, `topicId`, `topicTitle`, `subject`, `question`, `attachmentUrl`, `attachmentName`, normalized `status` (`Pending` | `In Progress` | `Answered` | `Resolved`), and full `replies[]` history.

#### `POST /api/public/doubts`
Requires enrollment in the target course. Creates a new doubt with `status: 'Pending'` and auto-generated `doubtId` (`DBT-YYYY-NNNN`).
- **Body**: `{ "courseId": "full-stack-web-development", "moduleId": "MOD-1", "moduleTitle": "optional", "topicId": "TOP-1-1", "topicTitle": "React Hooks", "subject": "optional", "question": "...", "message": "alias for question", "attachmentUrl": "optional safe http(s) or / path", "attachmentName": "optional" }`

#### `POST /api/public/doubts/:id/reply`
Appends a student follow-up reply to their own doubt (`doubt.student === req.student._id`) and reopens `Answered`/`Resolved` doubts to `Pending`.
- **Body**: `{ "message": "..." }`

---

### 2.6 Course & Platform Reviews

#### `GET /api/public/reviews` *(Public, No Auth)*
Returns ONLY `Approved` reviews. Optional `?courseId=` (`_id`, `slug`, or `courseId`).

#### `POST /api/public/reviews` *(Student JWT required)*
Submits a review with initial status `'Pending'` awaiting Admin approval. If `courseId` is supplied, verifies enrollment.
- **Body**: `{ "courseId": "optional", "rating": 5, "headline": "Great course", "comment": "Well structured curriculum..." }`

---

## 3. Staff Portal API (`/api/staff-auth` & `/api/staff-portal`)

### Staff Authentication (`/api/staff-auth`)
- `POST /api/staff-auth/signup` — Staff creates password on an existing active Admin-created Staff email (`accountStatus` becomes `'Pending'` until Admin approves).
- `POST /api/staff-auth/login` — Issues `staff` JWT + cookie (`learnsphere_staff_session`) only when `accountStatus === 'Approved'` and not `'Resigned'`.
- `GET /api/staff-auth/session` *(Staff JWT required)* — Returns active staff identity and portal profile fields.
- `POST /api/staff-auth/logout` — Clears staff cookie.

### Staff Portal Workspace (`/api/staff-portal`, *Staff JWT required + CSRF header `X-Requested-With: XMLHttpRequest` on cookie mutations*)
Strictly scoped to courses where `Course.trainer === req.staff._id` (zero access to fees, payments, other staff, or unassigned courses):
- `GET /api/staff-portal/dashboard` — Overview stats (`assignedCoursesCount`, `totalEnrolledStudents`, `totalModulesCount`, `totalTopicsCount`, `pendingDoubtsCount`, `inProgressDoubtsCount`, `answeredDoubtsCount`, `resolvedDoubtsCount`, `recentActivities`, `recentDoubts`, `courses`, `doubts`, `students`, `reviews`).
- `GET /api/staff-portal/courses` — Assigned courses summary list with optional `?search=`, `?status=`, `?level=`.
- `GET /api/staff-portal/courses/:courseId` — Detailed workspace payload for one assigned course (course metadata, full `modules -> topics` + `videoUrl` + `resources[]`, enrolled students with progress/quiz/certificate status, course doubts, approved course reviews, and `contentRequests[]` approval history). Returns `403` for unassigned courses.
- `PATCH /api/staff-portal/courses/:courseId/content` — Submits a content alteration proposal (`modules[]`, `videoUrl`, optional `changeSummary`) for Administrator approval (`202 Accepted`, `pendingApproval: true`) without immediately altering live course curriculum. Updates an existing `Pending` `CourseContentRequest` for that course/staff pair if one is active. Strictly rejects (`403`) restricted administrative fields (`trainer`, `price`, `courseId`, `isPublished`, `status`, `delete_status`, `slug`, `category`, `courseName`).
- `DELETE /api/staff-portal/content-requests/:requestId` — Withdraws the signed-in staff member's own `Pending` content change request (`404` if not found, `400` if already reviewed).
- `GET /api/staff-portal/students` — Paginated/searchable list of enrolled students across assigned courses with progress %, completed topics, quiz attempts/best score, certificate status, and attendance count (`?search=`, `?courseId=`, `?status=`, `?page=`, `?limit=`). Zero fee/payment fields.
- `GET /api/staff-portal/students/:studentId` — Detailed student progress modal data scoped exclusively to the signed-in staff member's assigned courses (enrollments, quiz attempts, attendance dates, doubts). Returns `404`/`403` if student has no enrollments in staff's courses.
- `GET /api/staff-portal/doubts` — Filterable/paginated doubts across assigned courses (`?courseId=`, `?status=Pending|In Progress|Answered|Resolved`, `?search=`, `?page=`, `?limit=`).
- `POST /api/staff-portal/doubts/:id/reply` — Post an instructor reply to a doubt in an assigned course (optionally passing `status`: `'In Progress' | 'Answered' | 'Resolved'`).
- `PATCH /api/staff-portal/doubts/:id/status` — Update doubt status (`Pending` | `In Progress` | `Answered` | `Resolved`, accepts legacy `'Open'`) for an assigned course.
- `GET /api/staff-portal/notifications` — Database-derived notifications for open doubts, recent student enrollments, and earned certificates across assigned courses.
- `GET /api/staff-portal/profile` — Full staff profile, assigned course summary, and workload totals.

---

## 4. Administrator API (`/api/auth` & `/api`)

### Admin Auth (`/api/auth`)
- `GET /api/auth/setup-status`
- `POST /api/auth/setup` *(Rate-limited)*
- `POST /api/auth/login` *(Rate-limited)*
- `GET /api/auth/session`
- `POST /api/auth/logout`
- `PUT /api/auth/profile` *(Admin JWT)*
- `PUT /api/auth/password` *(Admin JWT)*

### Admin Management Endpoints *(Admin JWT required)*
- **Dashboard & Reports**: `GET /api/dashboard`, `GET /api/reports`
- **Staff & Account Requests**: `GET /api/staff/account-requests` (`?status=Pending|Approved|Rejected|All`, `?search=`, returns `data` with `assignedCourses[]`, `counts`, `availableCourses[]`), `GET /api/staff`, `GET /api/staff/:id`, `POST /api/staff`, `PUT /api/staff/:id`, `POST /api/staff/:id/resign`, `DELETE /api/staff/:id`, `POST /api/staff/:id/restore`, `PATCH /api/staff/:id/account-approve` (optional `{ "assignCourseId": "..." }`), `PATCH /api/staff/:id/account-reject`
- **Courses & Content Builder**: `GET /api/courses/next-id`, `POST /api/courses/seed-learnsphere`, `GET /api/courses` (lightweight projection excluding full `modules`/`quiz`), `GET /api/courses/:id` (full course), `POST /api/courses`, `PUT /api/courses/:id`, `PATCH /api/courses/:id/assign-trainer`, `POST /api/courses/:id/archive`, `DELETE /api/courses/:id`, `POST /api/courses/:id/restore`
- **Staff Content Approvals**: `GET /api/content-requests` (`?status=Pending|Approved|Rejected|All`, `?courseId=`, returns `counts`), `PATCH /api/content-requests/:id/approve` (validates and applies proposed video/modules to live `Course`), `PATCH /api/content-requests/:id/reject` (records `adminNote` feedback without modifying live `Course`)
- **Students & Enrollments**: `GET /api/students/next-id`, `GET /api/students`, `GET /api/students/:id`, `POST /api/students`, `PUT /api/students/:id`, `DELETE /api/students/:id`, `POST /api/students/:id/restore`, `GET /api/enrollments`, `PATCH /api/enrollments/:id/progress`
- **Fees & Attendance**: `GET /api/fees/overview`, `POST /api/payments`, `GET /api/attendance/students`, `GET /api/attendance/students/offline-sheet`, `POST /api/attendance/students/offline`, `GET /api/attendance/staff`, `POST /api/attendance/staff`
- **Certificates**: `GET /api/settings/certificate`, `PUT /api/settings/certificate`, `GET /api/certificates`
- **Doubts Inbox**: `GET /api/doubts` (returns `data`, `overallCounts`, `courseSummaries`, `pagination`), `POST /api/doubts/:id/reply`, `PATCH /api/doubts/:id/status`
- **Reviews Moderation**: `GET /api/reviews` (`?status=All|Pending|Approved|Rejected`, `?courseId=<id>|platform`, returns `data`, `counts`, `overallStats`, `courseSummaries`, `pagination`), `PATCH /api/reviews/:id/approve`, `PATCH /api/reviews/:id/reject`, `DELETE /api/reviews/:id`
