# Security Specification for FocusForge Firestore & Storage

## 1. Data Invariants

1. **User Identity Boundary**: Every document under `/users/{userId}/...` and every Storage object under `/users/{userId}/...` strictly belongs to the authenticated user (`request.auth.uid == userId`). No user may read, list, create, update, or delete another user's profile, tasks, academic records, learning notes, flashcards, quizzes, study materials, or sessions.
2. **Immutable Ownership**: The `userId` field inside every Firestore document must match `request.auth.uid` upon creation and can never be changed in updates. Path keys (`id`, `subjectId`, `chapterId`, `deckId`, `quizId`) must remain immutable across updates.
3. **Valid Identifiers**: Path IDs (`userId`, `taskId`, `subjectId`, `chapterId`, `topicId`, `assignmentId`, `classId`, `examId`, `noteId`, `deckId`, `cardId`, `reviewId`, `quizId`, `questionId`, `attemptId`, `materialId`, `sessionId`, `planId`, `dateId`, `settingId`) must match `^[a-zA-Z0-9_-]+$` with length `1..128`.
4. **Master Gate Relational Integrity**:
   - Creating a syllabus chapter under `/users/{userId}/subjects/{subjectId}/chapters/{chapterId}` requires the parent `/users/{userId}/subjects/{subjectId}` document to exist.
   - Creating a syllabus topic under `.../chapters/{chapterId}/topics/{topicId}` requires the parent chapter document to exist.
   - Creating a flashcard under `/users/{userId}/flashcardDecks/{deckId}/cards/{cardId}` requires the parent deck `/users/{userId}/flashcardDecks/{deckId}` to exist and `incoming().deckId == deckId`.
   - Creating a quiz question under `/users/{userId}/quizzes/{quizId}/questions/{questionId}` requires the parent quiz `/users/{userId}/quizzes/{quizId}` to exist and `incoming().quizId == quizId`.
5. **Learning Workspace Entities Integrity**:
   - **Note**: `title` `1..200`, `contentHtml` `<=60000`, `plainText` `<=40000`, `tags` list `<=20`, `pinned` & `favorite` booleans.
   - **FlashcardDeck**: `title` `1..160`, optional `description` `<=1000`, `tags` list `<=20`, optional `cardCount` `0..5000`.
   - **Flashcard**: `front` `1..4000`, `back` `1..4000`, optional `explanation` `<=4000`, `repetitionState` in `['new', 'learning', 'review', 'mastered']`, optional `lastRating` in `['again', 'hard', 'good', 'easy']`, `easeFactor` `1.3..3.5`, `intervalDays` `0..36500`.
   - **ReviewEvent**: immutable log under `/reviewEvents/{reviewId}` (`rating` in `['again', 'hard', 'good', 'easy']`).
   - **Quiz**: `title` `1..200`, `passingPercentage` `0..100`, optional `timeLimitMinutes` `1..600`.
   - **QuizQuestion**: `type` in `['multiple_choice', 'true_false', 'short_answer']`, `prompt` `1..3000`, `options` list `<=10`, `correctAnswer` `1..2000`, `marks` `1..1000`.
   - **QuizAttempt**: `answers` list `<=200`, `percentage` `0..100`, `totalMarks` `0..100000`, `obtainedMarks` `0..100000`, `passed` boolean, `timeTakenSeconds` `0..86400`.
   - **StudyMaterial**: `title` `1..200`, `type` in `['pdf', 'image', 'document', 'youtube', 'link']`, `url` `1..2048` (strictly `https://` or `http://`), optional `fileSizeBytes` `0..26214400` (25 MB), `pinned` boolean.
6. **Cloud Storage Isolation & Allowlist**:
   - `/users/{userId}/profile/{fileName}`: raster images only (`image/jpeg|png|webp|gif`), max `5 MB`.
   - `/users/{userId}/flashcards/{deckId}/{cardId}/{fileName}`: raster images only (`image/jpeg|png|webp|gif`), max `5 MB`.
   - `/users/{userId}/study-materials/{materialId}/{fileName}`: max `25 MB`, restricted to `application/pdf`, `image/jpeg|png|webp|gif`, `text/plain`, `text/markdown`, and Microsoft Office/CSV document MIME types (no HTML or SVG uploads to prevent stored XSS).
7. **Default Deny**: Global catch-all rejects every unmapped Firestore and Storage path.

## 2. The "Dirty Dozen" Payloads

1. **P1 (Identity Spoofing)**: Write note/deck/quiz/material under `/users/victim_123/...` as `attacker_456` -> `PERMISSION_DENIED`.
2. **P2 (Unauthenticated Read)**: Read `/users/student_001/notes/...` or `/quizAttempts/...` with `auth == null` -> `PERMISSION_DENIED`.
3. **P3 (Cross-User List Scraping)**: List `/users/user_456/flashcardDecks` or `studyMaterials` as `user_123` -> `PERMISSION_DENIED`.
4. **P4 (Owner / Parent Tampering on Update)**: Change `userId`, `deckId`, or `quizId` on existing documents -> `PERMISSION_DENIED`.
5. **P5 (Oversized String Denial of Wallet)**: Note `contentHtml` > 60000 chars, Flashcard `front` > 4000 chars, or Material `url` > 2048 chars -> `PERMISSION_DENIED`.
6. **P6 (Invalid Enum Spoofing)**: Question `type: "essay"`, Flashcard `repetitionState: "archived"`, or Material `type: "executable"` -> `PERMISSION_DENIED`.
7. **P7 (Negative / Out-of-Range Number)**: Quiz `passingPercentage: 150`, Flashcard `easeFactor: 0.2`, or QuizAttempt `timeTakenSeconds: -5` -> `PERMISSION_DENIED`.
8. **P8 (Path Poisoning)**: Note ID or Deck ID `../admin` or `<script>alert(1)</script>` -> `PERMISSION_DENIED`.
9. **P9 (Unbounded Array Injection)**: Note `tags` > 20, Question `options` > 10, or QuizAttempt `answers` > 200 -> `PERMISSION_DENIED`.
10. **P10 (Orphaned Subcollection Write)**: Creating a flashcard without an existing parent deck or a question without an existing parent quiz -> `PERMISSION_DENIED`.
11. **P11 (Shadow Field Injection)**: Adding `isAdmin: true` or `serverScore: 100` on create or update -> `PERMISSION_DENIED`.
12. **P12 (Storage Cross-User / Unsafe Type / Oversize Write)**: Uploading > 25MB, `text/html`, `image/svg+xml`, or writing to another user's `/users/{otherUid}/study-materials/...` -> `PERMISSION_DENIED`.
