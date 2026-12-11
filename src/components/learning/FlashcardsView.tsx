import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Copy,
  Edit2,
  Image as ImageIcon,
  Layers,
  Play,
  Plus,
  RotateCcw,
  Search,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { uploadFlashcardImage } from '../../services/storageService';
import {
  Flashcard,
  FlashcardDeck,
  FlashcardDifficulty,
  FlashcardRating,
} from '../../types';
import { getDailyRevisionQueue, sanitizeExternalUrl } from '../../utils/learning';
import { ConfirmDialog } from '../common/ConfirmDialog';

const RESUME_INDEX_KEY = 'focusforge_flashcard_resume_v1';

function loadResumePositions(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(RESUME_INDEX_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveResumePosition(deckId: string, idx: number): void {
  if (typeof window === 'undefined') return;
  try {
    const map = loadResumePositions();
    map[deckId] = idx;
    localStorage.setItem(RESUME_INDEX_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

interface StudySessionState {
  active: boolean;
  mode: 'deck_due' | 'deck_all' | 'daily_revision';
  deckId?: string;
  title: string;
  queueIds: string[];
  currentIndex: number;
  isFlipped: boolean;
  shuffled: boolean;
  ratedThisSession: Record<string, FlashcardRating>;
  finished: boolean;
}

export const FlashcardsView: React.FC = () => {
  const {
    currentUser,
    flashcardDecks,
    flashcards,
    reviewEvents,
    subjectRecords,
    chapters,
    selectedDeckId,
    setSelectedDeckId,
    flashcardsInitialView,
    setFlashcardsInitialView,
    addFlashcardDeck,
    updateFlashcardDeck,
    duplicateFlashcardDeck,
    deleteFlashcardDeck,
    addFlashcard,
    updateFlashcard,
    duplicateFlashcard,
    deleteFlashcard,
    reorderFlashcards,
    rateFlashcard,
    recordRecentLearningAccess,
    startTimerForLearningItem,
    quickNewDeckModalOpen,
    setQuickNewDeckModalOpen,
  } = useApp();
  const { showToast } = useToast();

  const [viewMode, setViewMode] = useState<'decks' | 'revision'>(flashcardsInitialView);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSubjectId, setFilterSubjectId] = useState('');
  const [filterChapterId, setFilterChapterId] = useState('');

  // Deck Modal State
  const [deckModalOpen, setDeckModalOpen] = useState(false);
  const [editingDeck, setEditingDeck] = useState<FlashcardDeck | null>(null);
  const [deckTitle, setDeckTitle] = useState('');
  const [deckDesc, setDeckDesc] = useState('');
  const [deckSubjectId, setDeckSubjectId] = useState('');
  const [deckChapterId, setDeckChapterId] = useState('');
  const [deckTagsStr, setDeckTagsStr] = useState('');
  const [deckError, setDeckError] = useState('');
  const [confirmDeleteDeck, setConfirmDeleteDeck] = useState<FlashcardDeck | null>(null);

  // Card Modal State
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<Flashcard | null>(null);
  const [cardFront, setCardFront] = useState('');
  const [cardBack, setCardBack] = useState('');
  const [cardExplanation, setCardExplanation] = useState('');
  const [cardDifficulty, setCardDifficulty] = useState<FlashcardDifficulty>('medium');
  const [cardImageUrl, setCardImageUrl] = useState('');
  const [cardImageStoragePath, setCardImageStoragePath] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [imageError, setImageError] = useState('');
  const [cardError, setCardError] = useState('');
  const [confirmDeleteCard, setConfirmDeleteCard] = useState<Flashcard | null>(null);

  // Study Runner State
  const [studySession, setStudySession] = useState<StudySessionState | null>(null);

  useEffect(() => {
    setViewMode(flashcardsInitialView);
  }, [flashcardsInitialView]);

  // Escape handler for Deck and Card modals
  useEffect(() => {
    if (!deckModalOpen && !cardModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (cardModalOpen && !uploadingImage) {
          setCardModalOpen(false);
        } else if (deckModalOpen) {
          setDeckModalOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deckModalOpen, cardModalOpen, uploadingImage]);

  const subjectMap = useMemo(() => new Map(subjectRecords.map((s) => [s.id, s])), [subjectRecords]);
  const chapterMap = useMemo(() => new Map(chapters.map((c) => [c.id, c])), [chapters]);
  const cardMap = useMemo(() => new Map(flashcards.map((c) => [c.id, c])), [flashcards]);

  const revisionSummary = useMemo(
    () => getDailyRevisionQueue(flashcards, reviewEvents),
    [flashcards, reviewEvents]
  );

  const filterChapters = useMemo(
    () =>
      chapters
        .filter((c) => !filterSubjectId || c.subjectId === filterSubjectId)
        .sort((a, b) => (a.chapterNumber ?? 999) - (b.chapterNumber ?? 999)),
    [chapters, filterSubjectId]
  );

  const deckFormChapters = useMemo(
    () =>
      chapters
        .filter((c) => !deckSubjectId || c.subjectId === deckSubjectId)
        .sort((a, b) => (a.chapterNumber ?? 999) - (b.chapterNumber ?? 999)),
    [chapters, deckSubjectId]
  );

  const filteredDecks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return flashcardDecks.filter((d) => {
      if (filterSubjectId && d.subjectId !== filterSubjectId) return false;
      if (filterChapterId && d.chapterId !== filterChapterId) return false;
      if (q) {
        const hay = `${d.title} ${d.description || ''} ${d.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [flashcardDecks, filterSubjectId, filterChapterId, searchQuery]);

  const activeDeck = useMemo(
    () => (selectedDeckId ? flashcardDecks.find((d) => d.id === selectedDeckId) || null : null),
    [selectedDeckId, flashcardDecks]
  );

  const activeDeckCards = useMemo(() => {
    if (!activeDeck) return [];
    return flashcards
      .filter((c) => c.deckId === activeDeck.id)
      .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  }, [activeDeck, flashcards]);

  const getDeckStats = useCallback(
    (deckId: string) => {
      const deckCards = flashcards.filter((c) => c.deckId === deckId);
      const q = getDailyRevisionQueue(deckCards, reviewEvents);
      return {
        total: deckCards.length,
        dueCount: q.totalDueCount,
        masteredCount: q.masteredCards.length,
        masteryPct: deckCards.length > 0 ? Math.round((q.masteredCards.length / deckCards.length) * 100) : 0,
      };
    },
    [flashcards, reviewEvents]
  );

  // Study Session Launchers
  const startStudyDeck = (deck: FlashcardDeck, mode: 'deck_due' | 'deck_all', resume = false) => {
    const deckCards = flashcards
      .filter((c) => c.deckId === deck.id)
      .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
    const list =
      mode === 'deck_due'
        ? getDailyRevisionQueue(deckCards, reviewEvents).queueOrdered
        : deckCards;
    if (list.length === 0) return;

    const savedPos = resume ? loadResumePositions()[deck.id] || 0 : 0;
    const startIdx = Math.min(Math.max(0, savedPos), list.length - 1);

    recordRecentLearningAccess({
      resourceType: 'deck',
      resourceId: deck.id,
      title: deck.title,
      subjectId: deck.subjectId,
    });

    setStudySession({
      active: true,
      mode,
      deckId: deck.id,
      title: deck.title,
      queueIds: list.map((c) => c.id),
      currentIndex: startIdx,
      isFlipped: false,
      shuffled: false,
      ratedThisSession: {},
      finished: false,
    });
  };

  const startDailyRevisionSession = () => {
    if (revisionSummary.queueOrdered.length === 0) return;
    setStudySession({
      active: true,
      mode: 'daily_revision',
      title: 'Daily Revision Queue',
      queueIds: revisionSummary.queueOrdered.map((c) => c.id),
      currentIndex: 0,
      isFlipped: false,
      shuffled: false,
      ratedThisSession: {},
      finished: false,
    });
  };

  const handleToggleShuffleStudy = () => {
    if (!studySession) return;
    if (studySession.shuffled) {
      // Restore ordered
      const cards = studySession.queueIds
        .map((id) => cardMap.get(id))
        .filter((c): c is Flashcard => Boolean(c))
        .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
      setStudySession({
        ...studySession,
        queueIds: cards.map((c) => c.id),
        currentIndex: 0,
        isFlipped: false,
        shuffled: false,
      });
    } else {
      const copy = [...studySession.queueIds];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      setStudySession({
        ...studySession,
        queueIds: copy,
        currentIndex: 0,
        isFlipped: false,
        shuffled: true,
      });
    }
  };

  const handleRateCurrentCard = useCallback(
    (rating: FlashcardRating) => {
      if (!studySession || studySession.finished) return;
      const currentId = studySession.queueIds[studySession.currentIndex];
      if (!currentId) return;

      rateFlashcard(currentId, rating);

      const nextRated = { ...studySession.ratedThisSession, [currentId]: rating };
      const isLast = studySession.currentIndex >= studySession.queueIds.length - 1;

      if (studySession.deckId) {
        saveResumePosition(
          studySession.deckId,
          isLast ? 0 : studySession.currentIndex + 1
        );
      }

      if (isLast) {
        setStudySession({
          ...studySession,
          ratedThisSession: nextRated,
          finished: true,
          isFlipped: false,
        });
      } else {
        setStudySession({
          ...studySession,
          ratedThisSession: nextRated,
          currentIndex: studySession.currentIndex + 1,
          isFlipped: false,
        });
      }
    },
    [studySession, rateFlashcard]
  );

  // Study Mode keyboard shortcuts (Space/Enter flip, Arrows navigate, 1-4 rate)
  useEffect(() => {
    if (!studySession || !studySession.active || studySession.finished) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        setStudySession((prev) => (prev ? { ...prev, isFlipped: !prev.isFlipped } : prev));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setStudySession((prev) => {
          if (!prev) return prev;
          const nextIdx = Math.min(prev.queueIds.length - 1, prev.currentIndex + 1);
          if (prev.deckId) saveResumePosition(prev.deckId, nextIdx);
          return { ...prev, currentIndex: nextIdx, isFlipped: false };
        });
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setStudySession((prev) => {
          if (!prev) return prev;
          const nextIdx = Math.max(0, prev.currentIndex - 1);
          if (prev.deckId) saveResumePosition(prev.deckId, nextIdx);
          return { ...prev, currentIndex: nextIdx, isFlipped: false };
        });
      } else if (e.key === '1') {
        handleRateCurrentCard('again');
      } else if (e.key === '2') {
        handleRateCurrentCard('hard');
      } else if (e.key === '3') {
        handleRateCurrentCard('good');
      } else if (e.key === '4') {
        handleRateCurrentCard('easy');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [studySession, handleRateCurrentCard]);

  // Modal Handlers
  const openCreateDeckModal = useCallback(() => {
    setEditingDeck(null);
    setDeckTitle('');
    setDeckDesc('');
    setDeckSubjectId(filterSubjectId || '');
    setDeckChapterId(filterChapterId || '');
    setDeckTagsStr('');
    setDeckError('');
    setDeckModalOpen(true);
  }, [filterSubjectId, filterChapterId]);

  // Open create deck modal when triggered from Header Quick Actions
  useEffect(() => {
    if (quickNewDeckModalOpen) {
      setStudySession(null);
      setSelectedDeckId(null);
      setViewMode('decks');
      openCreateDeckModal();
      setQuickNewDeckModalOpen(false);
    }
  }, [quickNewDeckModalOpen, setQuickNewDeckModalOpen, setSelectedDeckId, openCreateDeckModal]);

  const openEditDeckModal = (deck: FlashcardDeck) => {
    setEditingDeck(deck);
    setDeckTitle(deck.title);
    setDeckDesc(deck.description || '');
    setDeckSubjectId(deck.subjectId || '');
    setDeckChapterId(deck.chapterId || '');
    setDeckTagsStr(deck.tags.join(', '));
    setDeckError('');
    setDeckModalOpen(true);
  };

  const handleSaveDeck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deckTitle.trim()) {
      setDeckError('Enter a deck title.');
      return;
    }
    const tags = deckTagsStr
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    if (editingDeck) {
      updateFlashcardDeck({
        ...editingDeck,
        title: deckTitle.trim(),
        description: deckDesc.trim() || undefined,
        subjectId: deckSubjectId || undefined,
        chapterId: deckChapterId || undefined,
        tags,
      });
      showToast({ title: 'Flashcard deck updated', variant: 'success' });
    } else {
      const created = addFlashcardDeck({
        title: deckTitle.trim(),
        description: deckDesc.trim() || undefined,
        subjectId: deckSubjectId || undefined,
        chapterId: deckChapterId || undefined,
        tags,
      });
      setSelectedDeckId(created.id);
      showToast({ title: 'Flashcard deck created', variant: 'success' });
    }
    setDeckModalOpen(false);
  };

  const openCreateCardModal = () => {
    setEditingCard(null);
    setCardFront('');
    setCardBack('');
    setCardExplanation('');
    setCardDifficulty('medium');
    setCardImageUrl('');
    setCardImageStoragePath('');
    setImageError('');
    setCardError('');
    setCardModalOpen(true);
  };

  const openEditCardModal = (card: Flashcard) => {
    setEditingCard(card);
    setCardFront(card.front);
    setCardBack(card.back);
    setCardExplanation(card.explanation || '');
    setCardDifficulty(card.difficulty || 'medium');
    setCardImageUrl(card.imageUrl || '');
    setCardImageStoragePath(card.imageStoragePath || '');
    setImageError('');
    setCardError('');
    setCardModalOpen(true);
  };

  const handleCardImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeDeck) return;
    if (!currentUser) {
      setImageError('Sign in with Firebase to upload flashcard images to Cloud Storage.');
      return;
    }
    setImageError('');
    setUploadingImage(true);
    setUploadPercent(0);
    const targetCardId = editingCard?.id || `card-${Date.now()}`;
    const res = await uploadFlashcardImage(
      currentUser.uid,
      activeDeck.id,
      targetCardId,
      file,
      setUploadPercent
    );
    setUploadingImage(false);
    if (!res.success || !res.url) {
      setImageError(res.error || 'Image upload failed.');
      return;
    }
    setCardImageUrl(res.url);
    setCardImageStoragePath(res.storagePath || '');
  };

  const handleSaveCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDeck) return;
    if (!cardFront.trim()) {
      setCardError('Enter a prompt for the front of the card.');
      return;
    }
    if (!cardBack.trim()) {
      setCardError('Enter an answer for the back of the card.');
      return;
    }

    const cleanImageUrl = cardImageUrl.trim() ? sanitizeExternalUrl(cardImageUrl) || '' : '';
    if (cardImageUrl.trim() && !cleanImageUrl) {
      setImageError('Image URL must start with https:// or http://');
      return;
    }

    if (editingCard) {
      updateFlashcard({
        ...editingCard,
        front: cardFront.trim(),
        back: cardBack.trim(),
        explanation: cardExplanation.trim() || undefined,
        difficulty: cardDifficulty,
        imageUrl: cleanImageUrl || undefined,
        imageStoragePath: cardImageStoragePath || undefined,
      });
      showToast({ title: 'Flashcard updated', variant: 'success' });
    } else {
      addFlashcard({
        deckId: activeDeck.id,
        front: cardFront.trim(),
        back: cardBack.trim(),
        explanation: cardExplanation.trim() || undefined,
        difficulty: cardDifficulty,
        imageUrl: cleanImageUrl || undefined,
        imageStoragePath: cardImageStoragePath || undefined,
      });
      showToast({ title: 'Flashcard added', variant: 'success' });
    }
    setCardModalOpen(false);
  };

  const handleMoveCard = (idx: number, direction: -1 | 1) => {
    if (!activeDeck) return;
    const nextIdx = idx + direction;
    if (nextIdx < 0 || nextIdx >= activeDeckCards.length) return;
    const ids = activeDeckCards.map((c) => c.id);
    [ids[idx], ids[nextIdx]] = [ids[nextIdx], ids[idx]];
    reorderFlashcards(activeDeck.id, ids);
  };

  // =========================================================================
  // Render Distraction-Free Study Mode
  // =========================================================================
  if (studySession && studySession.active) {
    const currentId = studySession.queueIds[studySession.currentIndex];
    const currentCard = currentId ? cardMap.get(currentId) : undefined;
    const total = studySession.queueIds.length;
    const progressPct = studySession.finished
      ? 100
      : Math.round(((studySession.currentIndex + 1) / Math.max(1, total)) * 100);

    const ratingCounts = Object.values(studySession.ratedThisSession).reduce(
      (acc, r) => {
        acc[r] = (acc[r] || 0) + 1;
        return acc;
      },
      {} as Record<FlashcardRating, number>
    );

    return (
      <div className="p-4 sm:p-8 lg:p-10 max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-neutral-200 dark:border-neutral-800">
          <button
            onClick={() => setStudySession(null)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white min-h-[36px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Exit Study</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {studySession.deckId && (
              <button
                onClick={() =>
                  startTimerForLearningItem({
                    type: 'deck',
                    id: studySession.deckId!,
                    title: studySession.title,
                    subjectId: activeDeck?.subjectId,
                    chapterId: activeDeck?.chapterId,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900"
              >
                <Play className="w-3 h-3" />
                <span>Start Focus</span>
              </button>
            )}
            <button
              onClick={handleToggleShuffleStudy}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-md transition-colors ${
                studySession.shuffled
                  ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                  : 'border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
              }`}
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>{studySession.shuffled ? 'Shuffled' : 'Shuffle'}</span>
            </button>
          </div>
        </div>

        {/* Title & Progress */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-neutral-500">
            <span className="font-medium text-neutral-950 dark:text-white">{studySession.title}</span>
            <span className="font-mono tabular-nums">
              {studySession.finished ? `${total} / ${total} Complete` : `Card ${studySession.currentIndex + 1} of ${total}`}
            </span>
          </div>
          <div className="w-full h-1.5 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-neutral-950 dark:bg-white transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {studySession.finished || !currentCard ? (
          <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-8 sm:p-10 text-center space-y-6">
            <CheckCircle2 className="w-8 h-8 text-neutral-950 dark:text-white mx-auto" />
            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-neutral-950 dark:text-white">
                Revision Session Complete
              </h2>
              <p className="text-xs text-neutral-500">
                Rated {Object.keys(studySession.ratedThisSession).length} cards in this session.
              </p>
            </div>

            <div className="grid grid-cols-4 gap-2 max-w-md mx-auto border border-neutral-200 dark:border-neutral-800 rounded-lg divide-x divide-neutral-200 dark:divide-neutral-800">
              {(['again', 'hard', 'good', 'easy'] as FlashcardRating[]).map((r) => (
                <div key={r} className="p-3">
                  <div className="text-[11px] uppercase tracking-wider text-neutral-500">{r}</div>
                  <div className="text-lg font-semibold font-mono text-neutral-950 dark:text-white mt-0.5">
                    {ratingCounts[r] || 0}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={() =>
                  setStudySession({
                    ...studySession,
                    currentIndex: 0,
                    isFlipped: false,
                    ratedThisSession: {},
                    finished: false,
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-800 dark:text-neutral-200"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Review Again</span>
              </button>
              <button
                onClick={() => setStudySession(null)}
                className="px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Flashcard Surface */}
            <button
              type="button"
              onClick={() =>
                setStudySession((prev) => (prev ? { ...prev, isFlipped: !prev.isFlipped } : prev))
              }
              className="w-full text-left border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-6 sm:p-10 min-h-[320px] flex flex-col justify-between hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors"
            >
              <div className="flex items-center justify-between text-[11px] uppercase tracking-widest text-neutral-400">
                <span>{studySession.isFlipped ? 'Answer' : 'Prompt'}</span>
                <span className="font-mono">
                  {currentCard.repetitionState} · {currentCard.difficulty || 'medium'}
                </span>
              </div>

              <div className="my-6 space-y-4 text-center">
                {!studySession.isFlipped ? (
                  <>
                    <p className="text-lg sm:text-xl font-medium text-neutral-950 dark:text-white whitespace-pre-wrap leading-relaxed">
                      {currentCard.front}
                    </p>
                    {currentCard.imageUrl && (
                      <img
                        src={currentCard.imageUrl}
                        alt="Flashcard attachment"
                        className="max-h-56 mx-auto rounded-md border border-neutral-200 dark:border-neutral-800 object-contain"
                      />
                    )}
                  </>
                ) : (
                  <>
                    <p className="text-lg sm:text-xl font-semibold text-neutral-950 dark:text-white whitespace-pre-wrap leading-relaxed">
                      {currentCard.back}
                    </p>
                    {currentCard.explanation && (
                      <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 max-w-xl mx-auto whitespace-pre-wrap">
                        {currentCard.explanation}
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="text-center text-[11px] text-neutral-400">
                Click card or press Space to flip · Keys 1–4 to rate · Arrows to step
              </div>
            </button>

            {/* Navigation & Rating Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    setStudySession((prev) => {
                      if (!prev) return prev;
                      const nextIdx = Math.max(0, prev.currentIndex - 1);
                      if (prev.deckId) saveResumePosition(prev.deckId, nextIdx);
                      return { ...prev, currentIndex: nextIdx, isFlipped: false };
                    })
                  }
                  disabled={studySession.currentIndex === 0}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300 disabled:opacity-40"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
                <button
                  onClick={() =>
                    setStudySession((prev) => (prev ? { ...prev, isFlipped: !prev.isFlipped } : prev))
                  }
                  className="px-3.5 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-900 dark:text-white"
                >
                  {studySession.isFlipped ? 'Show Front' : 'Flip Answer'}
                </button>
                <button
                  onClick={() =>
                    setStudySession((prev) => {
                      if (!prev) return prev;
                      const nextIdx = Math.min(prev.queueIds.length - 1, prev.currentIndex + 1);
                      if (prev.deckId) saveResumePosition(prev.deckId, nextIdx);
                      return { ...prev, currentIndex: nextIdx, isFlipped: false };
                    })
                  }
                  disabled={studySession.currentIndex >= total - 1}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300 disabled:opacity-40"
                >
                  <span>Next</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Spaced Repetition Ratings */}
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { rating: 'again', label: 'Again', sub: 'Today' },
                    { rating: 'hard', label: 'Hard', sub: '1d+' },
                    { rating: 'good', label: 'Good', sub: '1–3d+' },
                    { rating: 'easy', label: 'Easy', sub: '4d+' },
                  ] as const
                ).map((item, idx) => (
                  <button
                    key={item.rating}
                    onClick={() => handleRateCurrentCard(item.rating)}
                    className={`px-3 py-2 rounded-md border text-center transition-colors ${
                      item.rating === 'good'
                        ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900'
                    }`}
                  >
                    <div className="text-xs font-semibold">
                      {idx + 1}. {item.label}
                    </div>
                    <div className="text-[10px] opacity-70 font-mono">{item.sub}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // Render Deck Detail & Card Manager
  // =========================================================================
  if (activeDeck) {
    const stats = getDeckStats(activeDeck.id);
    const subj = activeDeck.subjectId ? subjectMap.get(activeDeck.subjectId) : undefined;
    const chap = activeDeck.chapterId ? chapterMap.get(activeDeck.chapterId) : undefined;
    const savedResumeIdx = loadResumePositions()[activeDeck.id] || 0;

    return (
      <div className="p-4 sm:p-8 lg:p-10 max-w-7xl mx-auto space-y-6">
        {/* Back + Header */}
        <div className="space-y-4 pb-5 border-b border-neutral-200 dark:border-neutral-800">
          <button
            onClick={() => setSelectedDeckId(null)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-950 dark:hover:text-white min-h-[36px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Flashcard Decks</span>
          </button>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                {subj && <span className="font-medium text-neutral-800 dark:text-neutral-200">{subj.name}</span>}
                {subj && chap && <span>·</span>}
                {chap && <span>{chap.title}</span>}
                <span>·</span>
                <span className="font-mono">{stats.total} cards · {stats.masteryPct}% mastered</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                {activeDeck.title}
              </h1>
              {activeDeck.description && (
                <p className="text-sm text-neutral-500 max-w-2xl">{activeDeck.description}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {stats.dueCount > 0 && (
                <button
                  onClick={() => startStudyDeck(activeDeck, 'deck_due')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md hover:bg-neutral-800 dark:hover:bg-neutral-200 min-h-[42px]"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Study Due ({stats.dueCount})</span>
                </button>
              )}
              {activeDeckCards.length > 0 && (
                <button
                  onClick={() => startStudyDeck(activeDeck, 'deck_all', savedResumeIdx > 0)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900 min-h-[42px]"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>
                    {savedResumeIdx > 0 && savedResumeIdx < activeDeckCards.length
                      ? `Resume (#${savedResumeIdx + 1})`
                      : `Study All (${activeDeckCards.length})`}
                  </span>
                </button>
              )}
              <button
                onClick={() =>
                  startTimerForLearningItem({
                    type: 'deck',
                    id: activeDeck.id,
                    title: activeDeck.title,
                    subjectId: activeDeck.subjectId,
                    chapterId: activeDeck.chapterId,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300 min-h-[42px]"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Focus</span>
              </button>
              <button
                onClick={openCreateCardModal}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md min-h-[42px]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Card</span>
              </button>
            </div>
          </div>
        </div>

        {/* Cards List */}
        {activeDeckCards.length === 0 ? (
          <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-12 text-center space-y-3">
            <Layers className="w-7 h-7 text-neutral-400 mx-auto" />
            <h2 className="text-base font-semibold text-neutral-950 dark:text-white">
              No flashcards in this deck yet
            </h2>
            <p className="text-xs text-neutral-500">
              Add question-and-answer cards to begin spaced repetition review.
            </p>
            <button
              onClick={openCreateCardModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add First Card</span>
            </button>
          </div>
        ) : (
          <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] divide-y divide-neutral-200 dark:divide-neutral-800">
            {activeDeckCards.map((card, idx) => (
              <div
                key={card.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <span className="text-xs font-mono text-neutral-400 pt-0.5 w-6 shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="text-sm font-medium text-neutral-950 dark:text-white whitespace-pre-wrap">
                      {card.front}
                    </div>
                    <div className="text-xs text-neutral-600 dark:text-neutral-400 whitespace-pre-wrap">
                      {card.back}
                    </div>
                    {card.explanation && (
                      <div className="text-[11px] text-neutral-500 italic">{card.explanation}</div>
                    )}
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono text-neutral-400">
                      <span className="uppercase">{card.repetitionState}</span>
                      <span>·</span>
                      <span>{card.difficulty || 'medium'}</span>
                      <span>·</span>
                      <span>Reviews: {card.reviewCount}</span>
                      {card.nextReviewAt && (
                        <>
                          <span>·</span>
                          <span>Next: {new Date(card.nextReviewAt).toLocaleDateString()}</span>
                        </>
                      )}
                    </div>
                  </div>
                  {card.imageUrl && (
                    <img
                      src={card.imageUrl}
                      alt="Card preview"
                      className="w-14 h-14 rounded border border-neutral-200 dark:border-neutral-800 object-cover shrink-0"
                    />
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0 self-end sm:self-start">
                  <button
                    onClick={() => handleMoveCard(idx, -1)}
                    disabled={idx === 0}
                    className="p-2 text-neutral-500 hover:text-neutral-950 dark:hover:text-white disabled:opacity-30"
                    aria-label="Move card up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleMoveCard(idx, 1)}
                    disabled={idx === activeDeckCards.length - 1}
                    className="p-2 text-neutral-500 hover:text-neutral-950 dark:hover:text-white disabled:opacity-30"
                    aria-label="Move card down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      duplicateFlashcard(card.id);
                      showToast({ title: 'Flashcard duplicated', variant: 'success' });
                    }}
                    className="p-2 text-neutral-500 hover:text-neutral-950 dark:hover:text-white"
                    aria-label="Duplicate card"
                    title="Duplicate card"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => openEditCardModal(card)}
                    className="p-2 text-neutral-500 hover:text-neutral-950 dark:hover:text-white"
                    aria-label="Edit card"
                    title="Edit card"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setConfirmDeleteCard(card)}
                    className="p-2 text-neutral-500 hover:text-neutral-950 dark:hover:text-white"
                    aria-label="Delete card"
                    title="Delete card"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Card Create / Edit Modal */}
        {cardModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
            role="dialog"
            aria-modal="true"
            onClick={() => !uploadingImage && setCardModalOpen(false)}
          >
            <form
              onSubmit={handleSaveCard}
              onClick={(e) => e.stopPropagation()}
              className="animate-ff-modal w-full max-w-lg bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-neutral-950 dark:text-white">
                  {editingCard ? 'Edit Flashcard' : 'New Flashcard'}
                </h3>
                <button
                  type="button"
                  onClick={() => !uploadingImage && setCardModalOpen(false)}
                  className="text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                  aria-label="Close flashcard dialog"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Front (Question / Cue)
                </label>
                <textarea
                  required
                  rows={3}
                  value={cardFront}
                  onChange={(e) => {
                    setCardFront(e.target.value);
                    if (cardError) setCardError('');
                  }}
                  placeholder="Enter prompt or concept..."
                  className="w-full px-3 py-2 text-sm bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none focus:border-neutral-950 dark:focus:border-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Back (Answer)
                </label>
                <textarea
                  required
                  rows={3}
                  value={cardBack}
                  onChange={(e) => {
                    setCardBack(e.target.value);
                    if (cardError) setCardError('');
                  }}
                  placeholder="Enter answer..."
                  className="w-full px-3 py-2 text-sm bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none focus:border-neutral-950 dark:focus:border-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Explanation (Optional)
                </label>
                <textarea
                  rows={2}
                  value={cardExplanation}
                  onChange={(e) => setCardExplanation(e.target.value)}
                  placeholder="Add context, formula derivation, or hint..."
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Difficulty
                  </label>
                  <select
                    value={cardDifficulty}
                    onChange={(e) => setCardDifficulty(e.target.value as FlashcardDifficulty)}
                    className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Diagram / Image
                  </label>
                  <label className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-900 text-neutral-700 dark:text-neutral-300">
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{uploadingImage ? `Uploading ${uploadPercent}%` : 'Upload Image'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleCardImageUpload}
                      className="sr-only"
                      disabled={uploadingImage}
                    />
                  </label>
                </div>
              </div>

              {cardImageUrl && (
                <div className="flex items-center justify-between p-2 border border-neutral-200 dark:border-neutral-800 rounded-md">
                  <img
                    src={cardImageUrl}
                    alt="Card attachment preview"
                    className="h-14 rounded object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setCardImageUrl('');
                      setCardImageStoragePath('');
                    }}
                    className="text-xs text-neutral-500 hover:text-neutral-950 dark:hover:text-white px-2"
                  >
                    Remove
                  </button>
                </div>
              )}
              {cardError && (
                <p className="text-xs text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 rounded-md">
                  {cardError}
                </p>
              )}
              {imageError && <p className="text-xs text-neutral-600 dark:text-neutral-400">{imageError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => setCardModalOpen(false)}
                  className="px-3.5 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadingImage}
                  className="px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md disabled:opacity-50"
                >
                  {editingCard ? 'Save Card' : 'Add Card'}
                </button>
              </div>
            </form>
          </div>
        )}

        <ConfirmDialog
          isOpen={Boolean(confirmDeleteCard)}
          title="Delete flashcard?"
          description="This card and its spaced repetition history will be permanently removed."
          confirmLabel="Delete Card"
          tone="destructive"
          onCancel={() => setConfirmDeleteCard(null)}
          onConfirm={() => {
            if (!confirmDeleteCard) return;
            deleteFlashcard(activeDeck.id, confirmDeleteCard.id);
            setConfirmDeleteCard(null);
            showToast({ title: 'Flashcard deleted' });
          }}
        />
      </div>
    );
  }

  // =========================================================================
  // Main Flashcards Workspace (Decks & Daily Revision Queue)
  // =========================================================================
  return (
    <div className="p-4 sm:p-8 lg:p-10 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-widest text-neutral-500">
            Learning Workspace
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white mt-1">
            Flashcards &amp; Spaced Repetition
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Active recall decks and scheduled daily revision queues.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex border border-neutral-200 dark:border-neutral-800 rounded-md p-0.5 bg-neutral-50 dark:bg-neutral-950">
            <button
              onClick={() => {
                setViewMode('decks');
                setFlashcardsInitialView('decks');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded ${
                viewMode === 'decks'
                  ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              Decks ({flashcardDecks.length})
            </button>
            <button
              onClick={() => {
                setViewMode('revision');
                setFlashcardsInitialView('revision');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded ${
                viewMode === 'revision'
                  ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              Daily Revision ({revisionSummary.totalDueCount})
            </button>
          </div>

          <button
            onClick={openCreateDeckModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md hover:bg-neutral-800 dark:hover:bg-neutral-200 min-h-[38px]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Deck</span>
          </button>
        </div>
      </div>

      {viewMode === 'revision' ? (
        <div className="space-y-6">
          {/* Revision Queue Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
            <div className="p-5">
              <div className="text-xs text-neutral-500">Overdue</div>
              <div className="text-2xl font-semibold font-mono text-neutral-950 dark:text-white mt-1">
                {revisionSummary.overdue.length}
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs text-neutral-500">Due Today</div>
              <div className="text-2xl font-semibold font-mono text-neutral-950 dark:text-white mt-1">
                {revisionSummary.dueToday.length}
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs text-neutral-500">New Cards</div>
              <div className="text-2xl font-semibold font-mono text-neutral-950 dark:text-white mt-1">
                {revisionSummary.newCards.length}
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs text-neutral-500">Mastered</div>
              <div className="text-2xl font-semibold font-mono text-neutral-950 dark:text-white mt-1">
                {revisionSummary.masteredCards.length}
              </div>
            </div>
          </div>

          <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-neutral-950 dark:text-white">
                  Today&apos;s Revision Queue
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Includes {revisionSummary.overdue.length} overdue, {revisionSummary.dueToday.length}{' '}
                  scheduled today, and {revisionSummary.newCards.length} new cards.
                </p>
              </div>
              <button
                onClick={startDailyRevisionSession}
                disabled={revisionSummary.queueOrdered.length === 0}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md disabled:opacity-40"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Start Daily Revision ({revisionSummary.totalDueCount})</span>
              </button>
            </div>

            {revisionSummary.queueOrdered.length === 0 ? (
              <div className="py-10 text-center text-xs text-neutral-500 border-t border-neutral-200 dark:border-neutral-800">
                All flashcards are caught up for today. Add new cards or study any deck freely.
              </div>
            ) : (
              <div className="border-t border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800">
                {revisionSummary.queueOrdered.slice(0, 20).map((card) => {
                  const deck = flashcardDecks.find((d) => d.id === card.deckId);
                  const subj = card.subjectId ? subjectMap.get(card.subjectId) : undefined;
                  return (
                    <div key={card.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-neutral-950 dark:text-white truncate">
                          {card.front}
                        </p>
                        <p className="text-[11px] text-neutral-500 mt-0.5">
                          {deck?.title || 'Deck'}
                          {subj ? ` · ${subj.name}` : ''} ·{' '}
                          <span className="font-mono uppercase">{card.repetitionState}</span>
                        </p>
                      </div>
                      {deck && (
                        <button
                          onClick={() => setSelectedDeckId(deck.id)}
                          className="text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white shrink-0"
                        >
                          Open Deck
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search decks or tags..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none focus:border-neutral-950 dark:focus:border-white"
              />
            </div>

            <select
              value={filterSubjectId}
              onChange={(e) => {
                setFilterSubjectId(e.target.value);
                setFilterChapterId('');
              }}
              aria-label="Filter decks by subject"
              className="px-3 py-2 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
            >
              <option value="">All Subjects</option>
              {subjectRecords.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={filterChapterId}
              onChange={(e) => setFilterChapterId(e.target.value)}
              aria-label="Filter decks by chapter"
              className="px-3 py-2 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
            >
              <option value="">All Chapters</option>
              {filterChapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.chapterNumber !== undefined ? `Ch ${c.chapterNumber}: ` : ''}
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          {/* Decks Grid */}
          {filteredDecks.length === 0 ? (
            <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-12 text-center space-y-3">
              <Layers className="w-8 h-8 text-neutral-400 mx-auto" />
              <h2 className="text-base font-semibold text-neutral-950 dark:text-white">
                No flashcard decks found
              </h2>
              <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                Create a deck linked to any subject or chapter to practice active recall.
              </p>
              <button
                onClick={openCreateDeckModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Flashcard Deck</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredDecks.map((deck) => {
                const stats = getDeckStats(deck.id);
                const subj = deck.subjectId ? subjectMap.get(deck.subjectId) : undefined;
                const chap = deck.chapterId ? chapterMap.get(deck.chapterId) : undefined;
                return (
                  <div
                    key={deck.id}
                    className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          onClick={() => setSelectedDeckId(deck.id)}
                          className="text-left text-base font-semibold text-neutral-950 dark:text-white hover:underline"
                        >
                          {deck.title}
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => {
                              duplicateFlashcardDeck(deck.id);
                              showToast({ title: 'Flashcard deck duplicated', variant: 'success' });
                            }}
                            className="p-1.5 text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                            title="Duplicate deck"
                            aria-label="Duplicate deck"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => openEditDeckModal(deck)}
                            className="p-1.5 text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                            title="Edit deck"
                            aria-label="Edit deck"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setConfirmDeleteDeck(deck)}
                            className="p-1.5 text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                            title="Delete deck"
                            aria-label="Delete deck"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="text-xs text-neutral-500">
                        {subj ? subj.name : 'General'}
                        {chap ? ` · ${chap.title}` : ''}
                      </div>

                      {deck.description && (
                        <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2">
                          {deck.description}
                        </p>
                      )}
                    </div>

                    <div className="space-y-3">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono text-neutral-500">
                          <span>
                            {stats.total} cards · {stats.dueCount} due
                          </span>
                          <span>{stats.masteryPct}% mastered</span>
                        </div>
                        <div className="w-full h-1 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-neutral-950 dark:bg-white"
                            style={{ width: `${stats.masteryPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={() =>
                            startStudyDeck(deck, stats.dueCount > 0 ? 'deck_due' : 'deck_all')
                          }
                          disabled={stats.total === 0}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md disabled:opacity-40"
                        >
                          <Play className="w-3 h-3" />
                          <span>{stats.dueCount > 0 ? `Study Due (${stats.dueCount})` : 'Study'}</span>
                        </button>
                        <button
                          onClick={() => setSelectedDeckId(deck.id)}
                          className="px-3 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900"
                        >
                          Cards
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Deck Create / Edit Modal */}
      {deckModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
          onClick={() => setDeckModalOpen(false)}
        >
          <form
            onSubmit={handleSaveDeck}
            onClick={(e) => e.stopPropagation()}
            className="animate-ff-modal w-full max-w-md bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-neutral-950 dark:text-white">
                {editingDeck ? 'Edit Flashcard Deck' : 'New Flashcard Deck'}
              </h3>
              <button
                type="button"
                onClick={() => setDeckModalOpen(false)}
                className="text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                aria-label="Close deck dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Deck Title
              </label>
              <input
                required
                autoFocus
                type="text"
                value={deckTitle}
                onChange={(e) => {
                  setDeckTitle(e.target.value);
                  if (deckError) setDeckError('');
                }}
                placeholder="e.g., Operating Systems Key Concepts"
                className="w-full px-3 py-2 text-sm bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none focus:border-neutral-950 dark:focus:border-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Description (Optional)
              </label>
              <textarea
                rows={2}
                value={deckDesc}
                onChange={(e) => setDeckDesc(e.target.value)}
                placeholder="Short summary of what this deck covers..."
                className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Subject
                </label>
                <select
                  value={deckSubjectId}
                  onChange={(e) => {
                    setDeckSubjectId(e.target.value);
                    setDeckChapterId('');
                  }}
                  className="w-full px-2.5 py-2 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
                >
                  <option value="">Unassigned</option>
                  {subjectRecords.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Chapter
                </label>
                <select
                  value={deckChapterId}
                  onChange={(e) => setDeckChapterId(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
                >
                  <option value="">No Chapter</option>
                  {deckFormChapters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.chapterNumber !== undefined ? `Ch ${c.chapterNumber}: ` : ''}
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Tags (comma-separated)
              </label>
              <input
                type="text"
                value={deckTagsStr}
                onChange={(e) => setDeckTagsStr(e.target.value)}
                placeholder="exam, formulas, definitions"
                className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
              />
            </div>

            {deckError && (
              <p className="text-xs text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 rounded-md">
                {deckError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeckModalOpen(false)}
                className="px-3.5 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
              >
                {editingDeck ? 'Save Deck' : 'Create Deck'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmDeleteDeck)}
        title="Delete flashcard deck?"
        description={
          confirmDeleteDeck
            ? `"${confirmDeleteDeck.title}" and all of its cards will be permanently deleted.`
            : ''
        }
        confirmLabel="Delete Deck"
        tone="danger"
        onCancel={() => setConfirmDeleteDeck(null)}
        onConfirm={() => {
          if (!confirmDeleteDeck) return;
          const title = confirmDeleteDeck.title;
          deleteFlashcardDeck(confirmDeleteDeck.id);
          setConfirmDeleteDeck(null);
          showToast({ title: 'Flashcard deck deleted', description: title });
        }}
      />
    </div>
  );
};
