# UPSC & APPSC AI Academy — Architecture

## Product decisions
- Audience: registered students.
- Business model: freemium; plans and entitlements are configurable.
- Languages: English, Telugu, Hindi.
- Exams: UPSC Civil Services Examination and APPSC Group 1, with separate, versioned official syllabus structures.
- Coverage: Prelims, Mains, all officially offered optional subjects for the relevant exam, verified topic-wise PYQs, current affairs, interview/personality-test preparation, AI tutoring, notes, mock tests, answer evaluation, analytics, study planning, and PDF/book analysis.

## Existing foundation to preserve
- Frontend: React + Vite.
- Backend: FastAPI + SQLAlchemy.
- Database: PostgreSQL-compatible SQLAlchemy configuration (Neon in deployment).
- Authentication: existing registration/login, JWT bearer authentication, owner role, and user-scoped records.
- Existing tracker collections: topics, logs, tasks, revisions, tests, settings.
Do not replace the authentication system or migrate/delete existing tracker data as part of the first phase.

## Application modules
1. Identity and student profile: account, language, target exam, attempt, selected optional subject, preparation preferences.
2. Syllabus explorer: exam > stage > paper > subject > chapter > micro-topic; syllabus version/effective notification.
3. PYQ bank: original question text, exam, year, stage, paper, subject, chapter, micro-topic, question type, options, official key (when published), verified explanation, source citation, verification status.
4. Notes and learning resources: topic-linked notes, multilingual versions, references, admin review and revision history.
5. AI tutor: syllabus-aware responses, language selection, citations to approved content where available, usage metering and safety limits.
6. Prelims practice: topic tests, sectional tests, full mocks, timed sessions, scoring rules, explanations and attempt history.
7. Mains lab: answer prompts, word limits, structured rubric, feedback, self-review and progress history.
8. Optional subjects: exam-specific official subject catalogue, Paper I/Paper II syllabus trees, PYQs, notes and tests. Never assume UPSC and APPSC offer identical optionals.
9. Current affairs: dated items, subject/topic tags, exam relevance, source links, editorial summary and linked practice questions.
10. Interview lab: DAF/profile question sets, state/district and education prompts, situational questions, mock interview sessions and feedback.
11. Study planner and revision: daily/weekly plans, targets, reminders, spaced revision and completion tracking.
12. Document library: PDF upload, extraction, page-aware references, user privacy, storage quotas and document Q&A.
13. Analytics: accuracy, attempts, time, topic mastery, weak areas, revision status and trend reports.
14. Freemium entitlements: plan catalogue, feature limits, usage ledger, subscription state and billing-provider integration (provider to be selected later).
15. Admin content studio: syllabus versions, PYQ ingestion/review, answer keys, notes, current affairs and user/content moderation.

## Core data model (planned)
- exam, exam_stage, exam_paper
- optional_subject, syllabus_version, syllabus_node
- content_source, pyq_question, pyq_option, pyq_answer, pyq_tag
- note, note_translation, learning_resource
- question_set, question_set_item, test_attempt, test_response
- mains_prompt, mains_submission, mains_evaluation
- current_affair, current_affair_tag
- interview_question, interview_session, interview_response
- student_profile, study_plan, study_task, revision_event
- document, document_chunk
- plan, entitlement, subscription, usage_event
- content_review, audit_event
User-owned records must be scoped to the authenticated user. Shared educational content is read-only for students and writable only through authorised admin workflows. Do not expose private uploads, answers, or analytics across accounts.

## Content quality and provenance
- Distinguish verified original PYQs from AI-generated practice questions.
- Store source title, issuing body, exam/year/paper, source URL or file reference, page number where known, verification state, and reviewer.
- Do not invent official answer keys. Mark unavailable or disputed keys explicitly.
- Version syllabus content against the relevant official notification; keep UPSC and APPSC structures separate.
- Label AI-generated notes, model answers and evaluations as AI-assisted, not official examiner material.
- Respect copyright: store metadata and links for copyrighted books; only process user-provided documents within permitted use. Do not publish full copyrighted books or coaching material without rights.

## API design principles
- Keep existing /api/auth/* and tracker endpoints backward-compatible.
- Add versioned domain endpoints under /api/v1/ for syllabus, PYQs, content, tests, submissions, interview, documents, analytics and entitlements.
- Enforce authentication, role checks, per-user ownership, request validation, pagination and rate/usage limits on the server.
- Keep AI provider credentials on the backend only. Never put API keys in Vite client code.
- Log AI usage and estimated cost per user; apply free-tier quotas and premium entitlements server-side.

## Delivery phases
1. Foundation: inspect current app, create safe feature branch, document architecture, add schema/migration and admin content foundation.
2. Syllabus and PYQ engine: versioned UPSC/APPSC syllabus trees, micro-topics, verified PYQ ingestion and topic filters.
3. Student learning: notes, resource library, multilingual preferences and progress links.
4. Practice: Prelims mocks, question bank, scoring and analytics.
5. Mains and optional: answer submissions, rubric-based AI feedback, optional subject content.
6. AI tutor and document analysis: retrieval from reviewed sources, citations, quotas and secure uploads.
7. Current affairs and interview: dated editorial content, question bank and mock sessions.
8. Freemium and launch: plans, payment integration, admin tooling, security review, load testing and staged deployment.

## Initial non-goals
- Do not change the production Netlify/Render deployment until the feature branch passes tests.
- Do not add payment collection until plan rules, provider, tax/refund terms and webhook verification are designed.
- Do not claim unlimited AI usage or guaranteed exam outcomes.