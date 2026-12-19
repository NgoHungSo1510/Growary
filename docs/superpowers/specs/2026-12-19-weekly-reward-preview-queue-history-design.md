# Design Spec: Admin Weekly Reward Preview, Reroll, Quiz 3-Slot Queue & History

**Date:** 2026-12-19  
**Target Area:** Growary Admin (`admin/`) + Backend (`backend/`) + Mobile (`mobile/`) + Shared Types (`shared/types/` & `backend/src/shared/`)  
**Related Modules:** `WeeklyRewardPool`, `GachaWeeklyEvent`, `QuizEvent`, `QuizManagementPage`, `Events` (`?tab=reward-pool`), `AvatarFrame` (`vip`), Mobile `EventScreen` / `CollectionScreen`, Mobile `VoucherRedeemModal` / `ProcessingModal`

---

## 1. Intent & Why

Currently, Admin can configure two-layer reward drop weights and coin/XP/ticket ranges inside **Sự kiện Kỷ Luật → 🏆 Kho Thưởng Tuần**, and run a non-persistent `Preview Roll`. However, Admin has **no visibility or control** over:
1. What Top 1–2–3 reward package next week's Gacha leaderboard will actually distribute (or the ability to reroll an unsatisfactory roll before Monday arrives).
2. What upcoming Top 1–2–3 reward packages will be attached to newly created Quiz contests.
3. A unified historical log of past Gacha weeks and past Quiz contests showing both the Top 1–2–3 reward packages and the Top 1–2–3 winning users after distribution.

This feature closes that operational loop by adopting the same proven **Monday auto-rotation + lazy fallback + Preview/Reroll** pattern already used in **Mở Khóa Nhân Vật** (`bossService.ts` `checkWeeklyRotation` + `rerollAdminBossPreview`).

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Separate Admin sub-tabs** inside **🏆 Kho Thưởng Tuần** so Gacha rewards and Quiz rewards are clearly separated from pool configuration:
  1. `⚙️ Cấu hình Tỷ lệ` (existing two-layer pool config + test roll)
  2. `🎡 Thưởng Vòng quay` (next-week preview with Reroll + current-week read-only + past-weeks history with winners)
  3. `🧠 Thưởng Quiz` (3-slot FIFO reward queue with Reroll + fast-create pending confirmation banner + past-contests history with winners)
- **Monday automatic pre-roll with lazy fallback** (mirroring `bossService.ts`): every Monday VN, automatically pre-roll next week's Gacha reward package AND automatically enqueue **1** new Quiz reward slot if the Quiz queue currently has `< 3` slots.
- **All-at-once Reroll**: Reroll always regenerates Top 1, Top 2, and Top 3 together as one bundle using the active `WeeklyRewardPool` config.
- **Strict immutability for running Gacha week**: Admin cannot reroll or edit the currently active Gacha week (or any distributed week).
- **Zero-friction Quiz fast-create flow with diverse contest profiles**:
  - Both **Tạo nhanh cuộc thi tuần** and **tự động tạo cuộc thi (auto-rotate / 3-month scheduler)** roll a diverse contest profile: randomized `questionsPerAttempt`, randomized `rewardPerCorrect`, and randomized `topicIds` count (`1` single-topic deep dive or mixed `3 / 5 / 7 / 9` topics) so every week feels fresh.
  - If the Quiz reward queue has `≥ 1` queued slot, clicking quick-create weekly Quiz immediately consumes the first queued slot (FIFO) and creates the contest.
  - If the Quiz reward queue is empty (`0` slots), quick-create rolls a pending reward package (alongside the rolled contest profile), notifies Admin, jumps to **Kho Thưởng Tuần → Quiz**, lets Admin reroll until satisfied, and completes contest creation once Admin clicks confirm.
- **History with Winners**: Both Gacha history and Quiz history show the Top 1–2–3 reward package (box, coins, XP, tickets, optional avatar frame) AND the Top 1–2–3 winning users (username + score) once distributed.

- **Lock Mobile Photo Collection (Concept 4) as Coming Soon**: Temporarily lock the user-facing photo `CollectionScreen` and its Concept 4 card in `EventScreen` under the **"Coming Soon"** label while keeping `BossCollection` (Bộ sưu tập Boss) and Admin data completely intact.
- **Add 12 Merchant/VIP Rank Avatar Frames (`sourcePool: 'vip'`)**: Seed 12 catalog frames matching the existing 12 `DEFAULT_VIP_TIERS` (`Lữ Khách` → `Hoàng Gia`) using their existing names, icons, and colors in a dedicated `'vip'` pool (catalog-only for now, without wiring auto-unlock logic yet and strictly isolated from Weekly Event drops).
- **Fix Mobile Voucher Approval Modal Dismissal**: Make `ProcessingModal` ("chờ Admin duyệt") auto-close after 3 seconds AND dismiss immediately when tapping the gray backdrop outside the modal (or Android hardware back button).

- **Hybrid 2s Hard-Timeout Task Completion (Option B) & Anti-Hang Networking**: Eliminate 60s+ Android hang on `"Đang lưu tiến độ..."` by enforcing JS-level `AbortController` hard timeouts across `api.ts`, bounding online task completion (+ optional proof upload) to a strict 2-second wall-clock window before seamlessly switching to local optimistic completion + background sync, sharing one `idempotencyKey` via `ProcessedAction` between `PATCH /complete` and `/plans/offline-sync` to guarantee zero double-credit, and adding a single-flight lock on `flushOfflineQueue()`.
- **Mobile Quiz UX & Theme Alignment**: Add the standard `ClayHeader` to `QuizEventScreen`, surface the live **Leaderboard inline at the top of `QuizLobbyView`** (auto-loaded on enter so users immediately see active competition), and align the leaderboard styling (inline card + full list modal) with Growary's warm Claymorphism theme.
- **Admin-Configurable Quiz Streak & Perfect Ticket Rewards**: Move Quiz streak milestone bonuses (e.g., `streak 3: +30 xu`, `streak 5: +50 xu`, `10`, `15`, `20`...) and Perfect Run ticket/XP bonuses out of hardcoded constants into `SystemConfig` with an Admin management UI inside Quiz Management so Admin can tune or disable ticket/coin bonuses to prevent inflation.

### Non-Goals
- No Mobile UI changes for the Admin Weekly Reward Preview / Queue screens (Mobile already reads `GachaWeeklyEvent.weeklyRewards` and `QuizEvent.weeklyRewards` dynamically).
- No auto-unlock or rank-up reward wiring yet for the 12 `'vip'` Merchant frames (catalog/seed/UI display only).
- No deletion or migration of Concept 4 Collection backend/admin data (only user-facing lock on Mobile).
- No individual per-rank reroll (no "reroll Top 1 only" button).
- No editing or rerolling of an already-active or distributed Gacha weekly event.
- No manual editing of individual coin/box fields inside queued Quiz slots or next-week Gacha preview beyond full-package Reroll (Admin adjusts probabilities/ranges in the `⚙️ Cấu hình Tỷ lệ` sub-tab, then rerolls).

### Anti-Goals (What would count as failure even if technically working)
- Missing Monday auto-roll when Render Free Tier is asleep at Monday 00:05 VN (must use lazy check + cron backup with atomic lock, never cron-only).
- Allowing Reroll on the currently running Gacha week, or accidentally overwriting an existing next-week Gacha preview when Monday rotation runs again.
- Creating a Quiz contest silently without confirmation when the queue was empty during fast-create, OR leaking orphaned `pending_confirm` records into the 3-slot queue cap.
- Breaking the 300-line file ceiling (`ARCHITECTURE_RULES.md`) or desyncing `shared/types/` and `backend/src/shared/`.

---

## 3. Decided Behavior & User Flows

### 3.1 Automatic Weekly Rotation (`checkWeeklyRewardRotation`)
Mirrors `bossService.ts` (`getStartOfWeek`, `lastBossRotation`, `rotationLock`):
- **Schedule:**
  - Cron backup: **Monday 00:05 Asia/Ho_Chi_Minh** (`5 0 * * 1`, timezone `Asia/Ho_Chi_Minh`).
  - Lazy trigger: invoked automatically on Admin Weekly Reward endpoints (Gacha/Quiz schedule reads) and `getOrCreateCurrentWeeklyEvent()` so a cold-booted server catches up immediately on the first request of the new week.
- **Idempotency & Lock:**
  - Stored in `SystemConfig`:
    - `lastWeeklyRewardRotation`: ISO `weekStart` string (`"YYYY-MM-DD"`) of the most recently processed VN week.
    - `weeklyRewardRotationLock`: `'locked' | 'unlocked'` with 60-second stale expiry (same atomic `findOneAndUpdate` pattern as `rotationLock`).
  - If `lastWeeklyRewardRotation === currentWeekStart`, skip immediately (no-op).
- **Actions performed once per VN week (deterministic order):**
  1. **Quiz auto-rotation first (when `autoRotateWeekly = true`):** Invoke `createWeeklyQuizEventForCurrentWeek(now, false)` first so that if Admin enabled weekly auto-rotate, the new week's Quiz contest consumes an existing queued slot (3 → 2) or auto-rolls if the queue was empty — guaranteeing identical results regardless of whether Render cold-starts on Quiz traffic or Gacha traffic.
  2. **Gacha current week promotion / fallback:** Ensure `GachaWeeklyEvent` for `currentWeekStart` exists (`isActive: true`). If it was already pre-rolled last week as next week's preview, keep its exact `weeklyRewards` untouched (do NOT re-roll it) and ensure `featuredBoxes` / `isActive: true` are valid.
  3. **Gacha next week pre-roll:** Compute `nextWeekStart` (`currentWeekStart + 7 days`) and `nextWeekEnd` (`nextWeekStart + 6 days`). If no `GachaWeeklyEvent` exists for `nextWeekStart`, create one with `weeklyRewards = await generateWeeklyRewards()`, `isActive: true`, `isDistributed: false`.
  4. **Quiz queue weekly top-up (+1 max):** Count documents in `QuizRewardQueue` with `status: 'queued'`. If `count < 3`, create **1** new document (`status: 'queued'`, `source: 'auto_weekly'`, `weeklyRewards = await generateUnifiedWeeklyRewards(undefined, { excludeFrameIds })`). Never add more than 1 per weekly rotation, and never exceed 3 `queued` slots. (Because step 1 runs before step 4, a 3-slot queue reliably transitions `3 → 2 → 3` and a 0-slot queue reliably leaves `1` previewable slot for Admin.)
- **First-time bootstrap (already mid-week when deployed):**
  - On first call when `lastWeeklyRewardRotation` does not exist, running `checkWeeklyRewardRotation()` immediately creates next week's Gacha preview (if missing) and enqueues 1 Quiz slot (if `< 3`), recording `lastWeeklyRewardRotation = currentWeekStart` so it will not fire again until next Monday.

### 3.2 Vòng Quay (Gacha) Sub-Tab
- **Top Section — `🔮 Thưởng Tuần Sau (Preview)`:**
  - Shows `nextWeekStart` → `nextWeekEnd` with full Top 1, Top 2, Top 3 cards (Mystery Box name/rarity/color, Coins, XP, Tickets, optional Avatar Frame with visual preview).
  - Button **`🎲 Reroll Tuần Sau`**:
    - Asks confirmation (same UX as Boss Reroll Preview), calls `POST /api/admin/weekly-reward-pool/gacha/reroll-next`.
    - Rerolls all 3 tiers (`top1`, `top2`, `top3`) together using current `WeeklyRewardPool` config and persists to the `nextWeekStart` `GachaWeeklyEvent`.
    - Backend guard: strictly only mutates the event whose `weekStart === nextWeekStart` (strictly `> currentWeekStart`) and `isDistributed !== true`. Any attempt to reroll current/past/distributed weeks is rejected (`400`/`409`).
- **Middle / Highlighted Row — `🔒 Tuần Đang Diễn Ra`:**
  - Shows `currentWeekStart` → `currentWeekEnd` with badge `Đang diễn ra (Đã khóa)` — read-only, no Reroll button.
- **Bottom Section — `📜 Lịch Sử Thưởng Vòng Quay`:**
  - Lists past & current `GachaWeeklyEvent`s (`weekStart <= currentWeekStart`), newest first.
  - Each row/card displays:
    - Date range (`weekStart` → `weekEnd`), status (`Đang diễn ra` / `Đã tổng kết` / `Chưa tổng kết`), `distributedAt` if available.
    - Top 1, Top 2, Top 3 reward summary (Box, Coins, XP, Tickets, Frame).
    - **Top 1–2–3 Winners** (`rank`, `username`, `score`) when distributed (or `"Chưa có người tham gia"` if distributed with 0 participants; `"Đang đua top"` if active).

### 3.3 Quiz Sub-Tab & 3-Slot Queue (`QuizRewardQueue`)
- **Queue Rules:**
  - Collection: `QuizRewardQueue` (MongoDB).
  - Status lifecycle:
    - `'queued'`: Ready in FIFO order (sorted by `createdAt ASC`) to be consumed by the next created Quiz contest. **Hard cap: max 3 `queued` documents.**
    - `'pending_confirm'`: Created temporarily ONLY when Admin triggers fast-create while `queued` count is `0`. Does **not** count toward the 3-slot `queued` cap; expires/can be cancelled by Admin. Stores optional `pendingEventOptions` so confirmation knows the exact contest settings to create.
    - `'consumed'`: Attached to a created `QuizEvent` (`quizEventId`, `quizEventTitle`, `consumedAt`).
- **Top Section (Conditional) — `⏳ Chờ Chốt Thưởng Tạo Cuộc Thi Quiz`:**
  - Appears when Admin arrives from Quiz fast-create with an empty queue (or if an unconfirmed `pending_confirm` slot exists).
  - Shows the newly rolled Top 1–2–3 reward package + three buttons:
    - **`🎲 Reroll`**: Rerolls Top 1–2–3 together on that `pending_confirm` slot.
    - **`✅ Xác nhận chốt & Tạo cuộc thi`**: Re-validates weekly quiz preconditions (no current-week duplicate, no active conflict), creates the `QuizEvent` with this slot's exact `weeklyRewards`, marks the slot `'consumed'`, shows success notice with quick link back to **Quiz & Minigame**.
    - **`✖ Hủy tạo cuộc thi`**: Deletes the `pending_confirm` slot without creating a contest.
- **Upper Section — `📦 Hàng Chờ Thưởng Quiz (X / 3 suất)`:**
  - Displays up to 3 `'queued'` slots in FIFO order, clearly labeled:
    - Slot #1: `Ưu tiên dùng tiếp theo`
    - Slot #2, Slot #3
  - Each slot shows Top 1–2–3 rewards (Box, Coins, XP, Tickets, Frame) and a **`🎲 Reroll`** button (rerolls Top 1–2–3 together and saves).
  - *(Builder call — sensible default)*: Also allow an optional **`+ Tạo thêm 1 suất`** button when `queuedCount < 3` so Admin can manually fill a slot if desired without waiting until Monday, still enforcing the strict max-3 cap on both UI and Backend.
- **Integration with Quiz Creation (`QuizManagementPage`):**
  - **Quick-create weekly contest (`POST /api/admin/quiz/events/weekly`):**
    - First runs existing precondition checks (`QUIZ_WEEKLY_ALREADY_EXISTS`, `QUIZ_ACTIVE_EVENT_CONFLICT`) so Admin never jumps to the reward tab only to fail on confirm.
    - If `options.weeklyRewards` is explicitly supplied by caller (backward compatibility for existing API/tests), uses it directly.
    - Otherwise, checks `QuizRewardQueue` for the oldest `'queued'` slot:
      - **Found (`queuedCount >= 1`):** Atomically claims that oldest `'queued'` slot (transitions `queued → consumed`), creates the weekly `QuizEvent` with its `weeklyRewards`, links `quizEventId` + `quizEventTitle`, and returns `201` `{ event, consumedQueueSlotId }`.
      - **Empty (`queuedCount === 0`):** Does NOT create the `QuizEvent`. Instead, rolls a fresh reward package into a `'pending_confirm'` `QuizRewardQueue` record (reusing/replacing any stale `pending_confirm` for the same admin action so repeated clicks don't pile up) and returns `202 Accepted` `{ requiresConfirmation: true, message: '...', pendingSlot }`.
    - On the Admin frontend (`useQuizAdmin` / `Events.tsx`): when `createWeeklyEvent` receives `requiresConfirmation: true`, it displays a clear notice (`notice` / toast) explaining that the Quiz reward queue is empty and navigates to `/events?tab=reward-pool&subtab=quiz&pendingSlotId=<slotId>` so Admin can reroll until satisfied and click confirm.
  - **3-Month Bulk Scheduler (`POST /api/admin/quiz/events/schedule-3-months`):**
    - *(Builder call — sensible default)*: When creating up to 12 weekly contests in bulk, consume any available `'queued'` slots FIFO for the earliest newly created weeks (marking them `'consumed'` with each created `quizEventId`), and auto-roll fresh rewards from `WeeklyRewardPool` for remaining weeks once the queue is drained (so 12-week batch scheduling is never blocked by the 3-slot cap).
  - **Manual `+ Tạo Sự Kiện` Modal (`POST /api/admin/quiz/events`):**
    - *(Builder call — sensible default)*: Keep existing manual modal behavior unchanged when Admin explicitly configures a custom event; only the weekly quick-create flow triggers queue consumption / empty-queue jump-to-confirm.
- **Bottom Section — `📜 Lịch Sử Thưởng Quiz`:**
  - Lists `QuizEvent`s that have `weeklyRewards` (all weekly contests + any custom contests with Top 1–2–3 rewards), sorted newest first (`startTime` DESC).
  - Each row/card displays:
    - Contest title, date range (`weekStart`..`weekEnd` or `startTime`..`endTime`), status badge (`Đang diễn ra` / `Sắp tới` / `Tạm dừng` / `Đã tổng kết`), `distributedAt` if available.
    - Top 1, Top 2, Top 3 reward summary (Box, Coins, XP, Tickets, Frame).
    - **Top 1–2–3 Winners** (`rank`, `username`, `score`) when distributed.

### 3.4 Persisting & Querying Top 1–2–3 Winners
- Add optional `distributedWinners?: Array<{ rank: 1 | 2 | 3; userId: ObjectId; username: string; score: number }>` to both `GachaWeeklyEvent` and `QuizEvent`.
- Populate `distributedWinners` atomically/immediately during `distributeWeeklyGachaRewards()` and `distributeWeeklyQuizRewards()`.
- For historical events already marked `isDistributed: true` **before** this feature deployed (where `distributedWinners` is undefined/empty), the Admin history service performs a batched fallback lookup from `GachaLeaderboard` (for Gacha) or `QuizAttempt` aggregation (for Quiz) joined with `User.username` so past history rows still show winners seamlessly.

### 3.5 Cross-Slot & Reroll Frame Deduplication *(Builder Call)*
- Currently `pickLeastOwnedEventFrame()` strictly picks from frames tied for the lowest `ownerCount` in `User`. Because queued Quiz slots and next-week Gacha previews are not yet distributed, calling it unchanged would cause Reroll to keep returning the exact same frame and all 3 queued Quiz slots to roll identical frames.
- Extend `generateUnifiedWeeklyRewards()` / `pickLeastOwnedEventFrame()` with an optional soft-exclusion list (`excludeFrameIds?: Iterable<string>`):
  - When **rerolling** next-week Gacha or a Quiz slot: pass the previous bundle's frame IDs + frame IDs held by sibling active queued/pending slots (and next-week Gacha) into `excludeFrameIds`.
  - When **enqueuing** a new Quiz slot or pre-rolling next-week Gacha: pass frame IDs already reserved in active `'queued'` / `'pending_confirm'` slots and next-week Gacha into `excludeFrameIds`.
  - **Soft fallback:** First filter eligible event frames excluding `excludeFrameIds` and apply least-owned selection among the remaining candidates; if all eligible frames are excluded (tiny pool), gracefully fall back to the full eligible pool (still deduplicating within the single Top 1–2–3 bundle).

### 3.6 Randomized Quiz Contest Profile (Questions, Coins & Topics)
Both **Tạo nhanh cuộc thi tuần** (`POST /api/admin/quiz/events/weekly`) and **tự động tạo cuộc thi** (`autoRotateWeekly` cron + `scheduleThreeMonthQuizSeries` when overrides are not explicitly provided) generate a diverse contest configuration via a shared `rollQuizContestProfile()` helper:

- **`QuizEvent.topicIds?: ObjectId[]` (new optional field):**
  - When empty/omitted (legacy or "tất cả chủ đề"), gameplay pulls from all eligible active `QuizTopic`s (100% backward compatible).
  - When non-empty (`1`, `3`, `5`, `7`, or `9` topic IDs): both online gameplay (`pickTopicAndQuestionsForAttempt`) and offline quiz packs (`getOfflineQuizPackForUser`) restrict question selection strictly to `event.topicIds` (filtered to active topics with sufficient questions, with graceful fallback to all eligible active topics only if the configured subset later becomes invalid/under-populated).
  - Exposed on `QuizEventDTO` as `topicIds?: string[]` and `topicNames?: string[]` (resolved for Admin tables/history/pending card).
- **Randomization Rules *(Builder defaults — adjustable by Admin or overridable via API payload)*:**
  - **Số chủ đề (`topicCount`):** Randomly choose a mode from `[1, 3, 5, 7, 9]` (clamped to the number of eligible active topics available in DB that have `>= questionsPerAttempt` questions; e.g., if only 6 eligible topics exist, eligible choices are `[1, 3, 5, 6]`), then shuffle and pick that exact number of distinct `QuizTopic`s.
    - `1` topic = **"Chuyên đề 1 chủ đề xuyên suốt"** (contest focuses entirely on that single topic).
    - `3 / 5 / 7 / 9` topics = **"Tổng hợp N chủ đề"** (contest mixes questions across the selected topics).
  - **Số câu mỗi lượt (`questionsPerAttempt`):** Randomly pick from `[5, 6, 8, 10, 12]` (filtered to values for which at least 1 active topic has enough questions in the bank, falling back to the max supported count if the bank is small).
  - **Số xu mỗi câu đúng (`rewardPerCorrect`):** Randomly pick a clean multiple of 10 from `[40, 50, 60, 70, 80, 90, 100]` (within existing `1..1000` validator bounds).
  - **Explicit overrides preserved:** If caller explicitly passes `questionsPerAttempt`, `rewardPerCorrect`, or `topicIds` (e.g., manual modal or API test payload), those explicit values take precedence over randomization.
- **Pending-Confirm Synergy:**
  - When quick-create hits an empty Quiz reward queue and jumps to **Kho Thưởng Tuần → Quiz**, the `pending_confirm` card displays BOTH the rolled Top 1–2–3 reward bundle AND the rolled contest parameters (số câu/lượt, số xu/câu, số chủ đề & tên các chủ đề). Clicking **🎲 Reroll** rerolls the reward package AND refreshes the contest profile (questions/coins/topics) together (or keeps explicit overrides if any), and clicking **✅ Xác nhận chốt & Tạo cuộc thi** creates the `QuizEvent` with those exact previewed settings.

### 3.7 Mobile — Lock Bộ Sưu Tập (Concept 4) as "Coming Soon"
- **Scope:** Strictly affects **Concept 4 (`CollectionScreen` — Photo Collection)** and its card in `mobile/src/screens/EventScreen.tsx`. Does **NOT** touch `BossCollectionScreen` ("Bộ sưu tập Boss").
- **`EventScreen.tsx`:** Update the Concept 4 card to locked "Coming Soon" styling (muted slate gradient, lock icon badge, title **"Coming Soon"** / subtitle **"Bộ Sưu Tập — Đang nâng cấp"**, descriptive copy noting upcoming revamp). Tapping opens the locked `CollectionScreen` Coming Soon view (or shows locked state without calling collection APIs).
- **`CollectionScreen.tsx`:** Replace active topic/photo UI with a clean Coming Soon placeholder screen (with `ClayHeader` title **"Coming Soon"** and back button, lock/sparkle illustration, and short message that the feature is temporarily locked for an upcoming revamp — zero network calls to `/collections/*`).

### 3.8 Avatar Frames — 12 Merchant / VIP Tier Frames (`sourcePool: 'vip'`)
- Extend `AvatarFrameSourcePool` in `shared/types/avatarFrame.ts` (and `backend/src/shared/avatarFrame.ts`), `AvatarFrame` Mongoose model, Zod validators, Admin filter tabs, and Mobile frame source labels to include `'vip'` (`👑 Hạng Thương Gia`).
- Keeping `'vip'` as its own `sourcePool` prevents these rank frames from accidentally being picked by `WeeklyRewardPool` (which only picks from `sourcePool: 'event'`).
- Add a new seed data file `backend/src/seeds/data/avatarFramesVip.ts` defining 12 frames directly from `DEFAULT_VIP_TIERS` (`vipUtils.ts`):
  - **Common (`solid`):** Tier 0 `Khung Lữ Khách` (`#9E9E9E`, `🚶`), Tier 1 `Khung Thương Nhân` (`#8D6E63`, `💼`), Tier 2 `Khung Thương Nhân Giàu` (`#795548`, `💰`).
  - **Rare (`split`):** Tier 3 `Khung Hào Phú` (`#78909C`, `🎩`), Tier 4 `Khung Quý Tộc` (`#90A4AE`, `🏅`), Tier 5 `Khung Bá Tước` (`#FFD54F`, `🥉`).
  - **Epic (`themed`):** Tier 6 `Khung Hầu Tước` (`#FFC107`, `🥈`), Tier 7 `Khung Công Tước` (`#00BCD4`, `🥇`), Tier 8 `Khung Vương Tôn` (`#26C6DA`, `🌟`).
  - **Legend (`animated`):** Tier 9 `Khung Lãnh Chúa` (`#E91E63`, `🏰`, `pulse`), Tier 10 `Khung Hoàng Thân` (`#AB47BC`, `👑`, `shimmer`), Tier 11 `Khung Hoàng Gia` (`#F9A825`, `💎`, `spin`).
- Include `VIP_AVATAR_FRAMES` in `seedAvatarFrames()` (`ALL_AVATAR_FRAMES` grows idempotently from `66` to `78` frames). No auto-grant or VIP claim logic changes yet ("cứ thêm vào chứ chưa cần chi").

### 3.9 Mobile — Fix Voucher Approval `ProcessingModal` Dismissal
- In `mobile/src/components/shop/VoucherRedeemModal.tsx`:
  - **`ProcessingModal`:**
    1. Add `useEffect` that starts a `3000ms` timeout calling `onClose()` whenever `visible === true`, and clears the timeout cleanly on close or unmount (no stale callback firing after manual dismiss).
    2. Replace the non-interactive outer `<View style={styles.modalOverlay}>` with a `Pressable` backdrop calling `onClose`, while wrapping the inner modal card in a `Pressable` with `onPress={(e) => e.stopPropagation()}` (or sibling overlay touch target) so tapping anywhere on the gray area outside closes the modal immediately while tapping inside does not accidentally dismiss.
    3. Add `onRequestClose={onClose}` to `<Modal>` for Android hardware back button support.
  - **`VoucherRedeemModal`:** Add `onRequestClose={onUseLater}` and backdrop tap to dismiss when `!isRedeeming` so both modals in the file behave consistently.

### 3.10 Mobile Task Completion — Hybrid 2s Hard Timeout (Option B) & Safe Background Sync
- **Root Cause Fixed:** On Android/React Native, Axios `config.timeout` relies on `XMLHttpRequest` and fails to abort stalled DNS/TCP/TLS sockets, causing `"Đang lưu tiến độ..."` to hang for 60–120s on weak networks or Render cold starts.
- **JS Hard Timeout (`AbortController`):**
  - Add a shared `requestWithHardTimeout` / `AbortController` interceptor/helper in `mobile/src/services/api.ts` so every write/upload/sync request is strictly aborted at its JS deadline (never hanging past timeout on Android).
- **Hybrid 2s Task Completion Flow (`QuestListContent.tsx` + `api.ts`):**
  - Generate one `idempotencyKey` (`idem_...`) before attempting online submission.
  - If `!isServerReachable()`, complete locally immediately (`< 50ms`) and enqueue with that `idempotencyKey`.
  - If online, attempt `uploadProofImage` (if attached) + `PATCH /api/plans/:id/tasks/:index/complete` (passing `idempotencyKey`) bounded by a strict **2000ms total wall-clock `AbortController` deadline**.
  - If the server responds within 2s → apply real server `plan` & `grantedRewards` immediately.
  - If it exceeds 2s or hits a network/5xx error → abort the wait immediately, run `applyOfflineTaskCompletion` using the **exact same `idempotencyKey`** (so UI completes & celebrates right at ≤ 2s), and trigger background `flushOfflineQueue()` / `wakeServerInBackground()`.
- **Backend Idempotency Guarantee (`PATCH /api/plans/:id/tasks/:index/complete`):**
  - Accept optional `idempotencyKey` on the online task-completion endpoint and record/check it in the existing `ProcessedAction` collection (same key namespace as `POST /api/plans/offline-sync`). If a 2s-aborted request actually finished on the server at 2.1s, the later offline-sync batch sees `ProcessedAction` already exists and safely marks it `duplicate_skipped` with zero double-credit.
- **Single-Flight Sync Mutex:**
  - Guard `flushOfflineQueue()` with an in-flight promise/mutex (re-running once if new items were enqueued while flushing) so completing multiple tasks rapidly never sends overlapping duplicate batches.

### 3.11 Mobile Quiz UI — Standard `ClayHeader`, Inline Top Leaderboard & Warm Theme
- **`QuizEventScreen.tsx`:** Replace the bare custom `topBar` with the app-standard `ClayHeader` (back button, title `"Tri Thức Đấu Trí"` or active topic during gameplay, live user coin/XP pills consistent with `BossEventScreen` / `GachaScreen`).
- **`useQuiz.ts`:** Automatically fetch leaderboard data alongside `getStatus()` when entering the lobby (and refresh after completing an attempt) so rankings are immediately visible without clicking a hidden icon.
- **`QuizLobbyView.tsx`:**
  - Place a compact **🏆 Bảng Xếp Hạng Trực Tiếp** card prominently **at the top of the lobby** (above or right under the compact event title strip) showing Top 3 podium/entries with `AvatarFrameRing`, scores, total participant count, and the current user's own rank + gap to next rank — plus a `"Xem đầy đủ"` trigger to open the full leaderboard modal.
  - Keep empty-state CTA motivating when nobody has played yet (`"Chưa có ai ghi điểm — hãy là người đầu tiên chiếm Top 1!"`).
- **`QuizLeaderboardModal.tsx` & Inline Card Styling:**
  - Unify colors, radii, borders, and shadows to Growary's warm Claymorphism theme (`COLORS.warmBg`, `COLORS.clayCard`, `COLORS.clayText`, `COLORS.clayAccent2`, `SHADOWS`), removing the jarring mismatched white/cold-slate modal header and rows.

### 3.12 Admin & Backend — Configurable Quiz Streak Milestones & Perfect Bonus (Anti-Inflation)
- **Stored Configuration (`SystemConfig` key `quiz_streak_reward_config`):**
  - Shared DTO `QuizStreakRewardConfigDTO`:
    - `enabled: boolean` (default `true`)
    - `milestones: Array<{ streak: number; bonusCoins: number }>` — sorted ascending by `streak`, unique streak numbers (`>= 2`), default: `[{ streak: 3, bonusCoins: 30 }, { streak: 5, bonusCoins: 50 }, { streak: 10, bonusCoins: 100 }, { streak: 15, bonusCoins: 150 }, { streak: 20, bonusCoins: 200 }]`.
    - `perfectTickets: number` (integer `0..10`, default `1` — Admin can set `0` to stop ticket inflation).
    - `perfectXpBonus: number` (integer `0..5000`, default `100`).
    - `speedBonusCoins: number` (integer `0..500`, default `10`).
- **Scoring Behavior (`quizScoring.ts`, `quizService.ts`, `quizOfflineService.ts`, `mobile/src/utils/quizOfflineEngine.ts`):**
  - When a player answers correctly and reaches `streakCount` matching a configured milestone (when `enabled === true`), award that milestone's exact `bonusCoins` (flat coins per milestone hit — e.g., hitting streak 3 gives +30 xu, hitting streak 5 gives +50 xu, hitting 10 gives +100 xu, etc.).
  - When a player finishes all questions of an attempt (`totalCorrect === questionsPerAttempt` and `endReason === 'finished'`), award `perfectTickets` (only show perfect ticket banner when `perfectTickets > 0`) and `perfectXpBonus`.
  - Keep `scoreAnswer` / `summarizeAttempt` backward-compatible when optional config is omitted so existing unit tests remain green while adding full unit + integration tests for custom milestones and `perfectTickets = 0`.
  - Include active `streakRewardConfig` in `QuizStatusResponse` (and offline quiz pack) so Mobile `QuizLobbyView` / `QuizResultView` and `quizOfflineEngine` display and calculate exact Admin-configured bonuses.
- **Admin UI (`QuizManagementPage` / `QuizWeeklyConfigBar` or dedicated `QuizStreakConfigPanel`):**
  - Add a clean **🔥 Cấu hình Thưởng Streak & Hoàn Hảo** panel inside Admin Quiz Management (`GET /api/admin/quiz/streak-config` & `PUT /api/admin/quiz/streak-config` with Zod validation):
    - Toggle bật/tắt thưởng streak.
    - Bảng chỉnh sửa trực tiếp các mốc Streak (`3`, `5`, `10`, `15`, `20`...) kèm số xu thưởng, hỗ trợ **thêm mốc mới / xóa mốc**.
    - Ô chỉnh **Vé Gacha khi đúng tuyệt đối (0 = tắt chống lạm phát)**, **EXP thưởng hoàn hảo**, và **Xu trả lời nhanh**.

---

## 4. Constraints & Architectural Boundaries

- **Shared Types Mirror:** All new DTOs (Gacha schedule/history item, Quiz queue slot, Quiz history item, Winner summary, pending-confirmation response) MUST be defined in `shared/types/weeklyRewardPool.ts` (and re-exported from `shared/types/index.ts`) and kept byte-identical with `backend/src/shared/weeklyRewardPool.ts` (`git diff --no-index shared/types backend/src/shared` must be 0 diff).
- **File Size Ceiling:** Follow `ARCHITECTURE_RULES.md` — keep each component/service/hook/route file clean and under 300 lines by splitting sub-tabs into dedicated components (e.g., `GachaWeeklyRewardsSubTab.tsx`, `QuizWeeklyRewardsSubTab.tsx`, shared `WeeklyRewardBundlePreview.tsx` card) and keeping backend rotation/history/queue logic cleanly modularized.
- **Concurrency & Idempotency:**
  - Queue consumption (FIFO pop) MUST use atomic `findOneAndUpdate({ status: 'queued' }, { $set: { status: 'consumed', ... } }, { sort: { createdAt: 1 }, new: true })` (with rollback back to `'queued'` if `QuizEvent.create` subsequently fails, e.g., on E11000 race).
  - Weekly rotation MUST use `SystemConfig` atomic lock (`weeklyRewardRotationLock`) just like `bossService.ts`.
- **Backward Compatibility:**
  - Existing tests for `createWeeklyQuizEventForCurrentWeek` (including `quizWeeklyRewards.test.ts` and `quizThreeMonthSchedule.test.ts`) and `gachaWeeklyJob.test.ts` MUST continue to pass without breaking existing contracts. Note carefully: `createWeeklyQuizEventForCurrentWeek(..., forceManual=true)` when called from automated cron (`forceManual=false`) must NEVER block on `pending_confirm` — automated Monday cron (when `autoRotateWeekly=true`) consumes queue if available or auto-generates if empty; ONLY the interactive Admin quick-create endpoint returns `requiresConfirmation: true` when the queue is empty!

---

## 5. What Is Left to the Builder

The builder has full discretion on:
- Exact Mongoose schema details, index choices, and helper file organization (within the 300-line ceiling).
- Exact REST endpoint paths under `/api/admin/weekly-reward-pool/*` and response envelope shapes (matching existing Admin conventions).
- Pagination / limit defaults for history lists (e.g., default 20 items with optional "Xem thêm" or page controls).
- Exact visual styling tokens and card layout inside `GachaWeeklyRewardsSubTab` and `QuizWeeklyRewardsSubTab` (reusing existing Admin CSS variables, `AvatarFrameCirclePreview`, and `ConfirmModal`).
- Unit & integration test structure (Jest + mongodb-memory-server covering Monday rotation idempotency, next-week Gacha reroll vs current-week lock, Quiz 3-slot queue cap & FIFO consumption, empty-queue fast-create pending-confirm flow, rollback on conflict, and winner history fallback).

