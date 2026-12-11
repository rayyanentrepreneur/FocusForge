import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bold,
  CheckSquare,
  Code,
  Copy,
  FileText,
  Heading1,
  Heading2,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Pin,
  Play,
  Plus,
  Search,
  Star,
  Tag,
  Trash2,
  Underline,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { NoteRecord } from '../../types';
import { sanitizeExternalUrl, sanitizeRichHtml, stripHtmlToText } from '../../utils/learning';
import { ConfirmDialog } from '../common/ConfirmDialog';

type NoteBrowseTab = 'all' | 'recent' | 'pinned' | 'favorites' | 'by_subject' | 'by_chapter';
type NoteSortMode = 'updated' | 'created' | 'title';

export const NotesView: React.FC = () => {
  const {
    notes,
    subjectRecords,
    chapters,
    topics,
    selectedNoteId,
    setSelectedNoteId,
    addNote,
    updateNote,
    duplicateNote,
    deleteNote,
    recordRecentLearningAccess,
    startTimerForLearningItem,
  } = useApp();
  const { showToast } = useToast();

  const [browseTab, setBrowseTab] = useState<NoteBrowseTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSubjectId, setFilterSubjectId] = useState<string>('');
  const [filterChapterId, setFilterChapterId] = useState<string>('');
  const [sortMode, setSortMode] = useState<NoteSortMode>('updated');
  const [mobileShowEditor, setMobileShowEditor] = useState<boolean>(Boolean(selectedNoteId));

  // Active Draft Editor State
  const [draftTitle, setDraftTitle] = useState('');
  const [draftHtml, setDraftHtml] = useState('');
  const [draftSubjectId, setDraftSubjectId] = useState('');
  const [draftChapterId, setDraftChapterId] = useState('');
  const [draftTopicId, setDraftTopicId] = useState('');
  const [draftTags, setDraftTags] = useState<string[]>([]);
  const [draftPinned, setDraftPinned] = useState(false);
  const [draftFavorite, setDraftFavorite] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'dirty'>('saved');

  // Inline link popover & delete confirm modal (no window.prompt / window.confirm)
  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState('https://');
  const [linkLabelInput, setLinkLabelInput] = useState('');
  const [linkError, setLinkError] = useState('');
  const [confirmDeleteNote, setConfirmDeleteNote] = useState<NoteRecord | null>(null);

  const editorRef = useRef<HTMLDivElement | null>(null);
  const loadedNoteIdRef = useRef<string | null>(null);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestDraftRef = useRef<{
    id: string;
    title: string;
    contentHtml: string;
    subjectId: string;
    chapterId: string;
    topicId: string;
    tags: string[];
    pinned: boolean;
    favorite: boolean;
    createdAt: string;
  } | null>(null);
  const dirtyRef = useRef(false);

  const subjectMap = useMemo(() => new Map(subjectRecords.map((s) => [s.id, s])), [subjectRecords]);
  const chapterMap = useMemo(() => new Map(chapters.map((c) => [c.id, c])), [chapters]);

  const filterChapters = useMemo(() => {
    return chapters
      .filter((c) => !filterSubjectId || c.subjectId === filterSubjectId)
      .sort((a, b) => (a.chapterNumber ?? 999) - (b.chapterNumber ?? 999));
  }, [chapters, filterSubjectId]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = notes.filter((n) => {
      if (browseTab === 'pinned' && !n.pinned) return false;
      if (browseTab === 'favorites' && !n.favorite) return false;
      if (filterSubjectId && n.subjectId !== filterSubjectId) return false;
      if (filterChapterId && n.chapterId !== filterChapterId) return false;
      if (q) {
        const hay = `${n.title} ${n.plainText} ${n.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      if (browseTab === 'all' && a.pinned !== b.pinned) {
        return a.pinned ? -1 : 1;
      }
      if (sortMode === 'title') {
        return a.title.localeCompare(b.title);
      }
      if (sortMode === 'created') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    if (browseTab === 'recent') {
      list = list.slice(0, 15);
    }
    return list;
  }, [notes, browseTab, filterSubjectId, filterChapterId, searchQuery, sortMode]);

  const groupedNotes = useMemo(() => {
    if (browseTab !== 'by_subject' && browseTab !== 'by_chapter') {
      return [{ key: 'all', label: '', items: filteredNotes }];
    }
    const groups = new Map<string, { key: string; label: string; items: NoteRecord[] }>();
    for (const note of filteredNotes) {
      if (browseTab === 'by_subject') {
        const subj = note.subjectId ? subjectMap.get(note.subjectId) : undefined;
        const key = subj ? subj.id : 'unassigned';
        const label = subj ? subj.name : 'Unassigned Subject';
        const cur = groups.get(key) || { key, label, items: [] };
        cur.items.push(note);
        groups.set(key, cur);
      } else {
        const chap = note.chapterId ? chapterMap.get(note.chapterId) : undefined;
        const subj = chap ? subjectMap.get(chap.subjectId) : note.subjectId ? subjectMap.get(note.subjectId) : undefined;
        const key = chap ? chap.id : 'unassigned';
        const label = chap
          ? `${subj ? `${subj.name} — ` : ''}${chap.chapterNumber !== undefined ? `Ch ${chap.chapterNumber}: ` : ''}${chap.title}`
          : subj
          ? `${subj.name} — No Chapter`
          : 'No Chapter Assigned';
        const cur = groups.get(key) || { key, label, items: [] };
        cur.items.push(note);
        groups.set(key, cur);
      }
    }
    return Array.from(groups.values());
  }, [browseTab, filteredNotes, subjectMap, chapterMap]);

  // Keep valid selection on desktop
  useEffect(() => {
    if (selectedNoteId && notes.some((n) => n.id === selectedNoteId)) {
      return;
    }
    if (!selectedNoteId && notes.length > 0 && typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setSelectedNoteId(notes[0].id);
    }
  }, [selectedNoteId, notes, setSelectedNoteId]);

  const activeNote = useMemo(
    () => (selectedNoteId ? notes.find((n) => n.id === selectedNoteId) || null : null),
    [selectedNoteId, notes]
  );

  const flushPendingSave = useCallback(() => {
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    if (!dirtyRef.current || !latestDraftRef.current) return;
    const d = latestDraftRef.current;
    dirtyRef.current = false;
    setSaveState('saving');
    const cleanHtml = sanitizeRichHtml(d.contentHtml);
    updateNote({
      id: d.id,
      title: d.title.trim() || 'Untitled Note',
      contentHtml: cleanHtml,
      plainText: stripHtmlToText(cleanHtml),
      subjectId: d.subjectId || undefined,
      chapterId: d.chapterId || undefined,
      topicId: d.topicId || undefined,
      tags: d.tags,
      pinned: d.pinned,
      favorite: d.favorite,
      createdAt: d.createdAt,
      updatedAt: new Date().toISOString(),
    });
    setSaveState('saved');
  }, [updateNote]);

  // Flush on unmount
  useEffect(() => {
    return () => {
      flushPendingSave();
    };
  }, [flushPendingSave]);

  // Close link popover on Escape
  useEffect(() => {
    if (!linkPopoverOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setLinkPopoverOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [linkPopoverOpen]);

  // Sync draft when switching active note
  useEffect(() => {
    if (loadedNoteIdRef.current && loadedNoteIdRef.current !== activeNote?.id) {
      flushPendingSave();
    }

    if (!activeNote) {
      loadedNoteIdRef.current = null;
      latestDraftRef.current = null;
      dirtyRef.current = false;
      setSaveState('saved');
      return;
    }

    if (loadedNoteIdRef.current !== activeNote.id) {
      loadedNoteIdRef.current = activeNote.id;
      const safeHtml = sanitizeRichHtml(activeNote.contentHtml || '<p></p>');
      setDraftTitle(activeNote.title);
      setDraftHtml(safeHtml);
      setDraftSubjectId(activeNote.subjectId || '');
      setDraftChapterId(activeNote.chapterId || '');
      setDraftTopicId(activeNote.topicId || '');
      setDraftTags(activeNote.tags || []);
      setDraftPinned(activeNote.pinned);
      setDraftFavorite(activeNote.favorite);
      setSaveState('saved');
      dirtyRef.current = false;
      latestDraftRef.current = {
        id: activeNote.id,
        title: activeNote.title,
        contentHtml: safeHtml,
        subjectId: activeNote.subjectId || '',
        chapterId: activeNote.chapterId || '',
        topicId: activeNote.topicId || '',
        tags: activeNote.tags || [],
        pinned: activeNote.pinned,
        favorite: activeNote.favorite,
        createdAt: activeNote.createdAt,
      };
      if (editorRef.current) {
        editorRef.current.innerHTML = safeHtml;
      }
      recordRecentLearningAccess({
        resourceType: 'note',
        resourceId: activeNote.id,
        title: activeNote.title,
        subjectId: activeNote.subjectId,
      });
    }
  }, [activeNote, flushPendingSave, recordRecentLearningAccess]);

  const scheduleAutosave = useCallback(
    (nextDraft: NonNullable<typeof latestDraftRef.current>, immediate = false) => {
      latestDraftRef.current = nextDraft;
      dirtyRef.current = true;
      setSaveState(immediate ? 'saving' : 'dirty');
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
      }
      if (immediate) {
        flushPendingSave();
      } else {
        autosaveTimerRef.current = setTimeout(() => {
          flushPendingSave();
        }, 1200);
      }
    },
    [flushPendingSave]
  );

  const handleEditorHtmlChange = useCallback(() => {
    if (!editorRef.current || !latestDraftRef.current) return;
    const rawHtml = editorRef.current.innerHTML;
    setDraftHtml(rawHtml);
    scheduleAutosave({
      ...latestDraftRef.current,
      contentHtml: rawHtml,
    });
  }, [scheduleAutosave]);

  const handleSelectNote = (noteId: string) => {
    flushPendingSave();
    setSelectedNoteId(noteId);
    setMobileShowEditor(true);
  };

  const handleCreateNote = () => {
    flushPendingSave();
    const created = addNote({
      title: 'Untitled Study Note',
      contentHtml: '<p></p>',
      subjectId: filterSubjectId || undefined,
      chapterId: filterChapterId || undefined,
    });
    setSelectedNoteId(created.id);
    setMobileShowEditor(true);
  };

  const handleDuplicateActive = () => {
    if (!activeNote) return;
    flushPendingSave();
    const copy = duplicateNote(activeNote.id);
    if (copy) {
      setSelectedNoteId(copy.id);
      setMobileShowEditor(true);
      showToast({ title: 'Note duplicated', variant: 'success' });
    }
  };

  const runExecCommand = (command: string, value?: string) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    document.execCommand(command, false, value);
    handleEditorHtmlChange();
  };

  const insertChecklistItem = () => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    const html =
      '<div data-checklist="true"><input type="checkbox" data-checklist-item="true"> <span>Action item</span></div>';
    document.execCommand('insertHTML', false, html);
    handleEditorHtmlChange();
  };

  const insertCodeBlock = () => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    const html = '<pre><code>// code or formula note</code></pre><p><br></p>';
    document.execCommand('insertHTML', false, html);
    handleEditorHtmlChange();
  };

  const handleInsertLink = (e: React.FormEvent) => {
    e.preventDefault();
    const safeUrl = sanitizeExternalUrl(linkUrlInput);
    if (!safeUrl) {
      setLinkError('Enter a valid http:// or https:// URL.');
      return;
    }
    const label = (linkLabelInput.trim() || safeUrl)
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const escapedHref = safeUrl.replace(/"/g, '&quot;');
    if (editorRef.current) {
      editorRef.current.focus();
      document.execCommand(
        'insertHTML',
        false,
        `<a href="${escapedHref}" target="_blank" rel="noopener noreferrer">${label}</a>`
      );
      handleEditorHtmlChange();
    }
    setLinkError('');
    setLinkUrlInput('https://');
    setLinkLabelInput('');
    setLinkPopoverOpen(false);
  };

  const handleEditorClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'checkbox') {
      const cb = target as HTMLInputElement;
      if (cb.checked) {
        cb.setAttribute('checked', 'checked');
      } else {
        cb.removeAttribute('checked');
      }
      handleEditorHtmlChange();
    }
  };

  const handleEditorPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const html = e.clipboardData.getData('text/html');
    if (html) {
      e.preventDefault();
      const cleaned = sanitizeRichHtml(html);
      document.execCommand('insertHTML', false, cleaned);
      handleEditorHtmlChange();
    }
  };

  const addTagToDraft = () => {
    const clean = tagInput.trim().replace(/^#/, '').slice(0, 32);
    if (!clean || !latestDraftRef.current) return;
    if (draftTags.includes(clean) || draftTags.length >= 20) {
      setTagInput('');
      return;
    }
    const nextTags = [...draftTags, clean];
    setDraftTags(nextTags);
    setTagInput('');
    scheduleAutosave({ ...latestDraftRef.current, tags: nextTags }, true);
  };

  const removeTagFromDraft = (tagToRemove: string) => {
    if (!latestDraftRef.current) return;
    const nextTags = draftTags.filter((t) => t !== tagToRemove);
    setDraftTags(nextTags);
    scheduleAutosave({ ...latestDraftRef.current, tags: nextTags }, true);
  };

  const draftChapters = useMemo(
    () =>
      chapters
        .filter((c) => !draftSubjectId || c.subjectId === draftSubjectId)
        .sort((a, b) => (a.chapterNumber ?? 999) - (b.chapterNumber ?? 999)),
    [chapters, draftSubjectId]
  );

  const draftTopics = useMemo(
    () => topics.filter((t) => draftChapterId && t.chapterId === draftChapterId),
    [topics, draftChapterId]
  );

  const tabs: { id: NoteBrowseTab; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'recent', label: 'Recent' },
    { id: 'pinned', label: 'Pinned' },
    { id: 'favorites', label: 'Favourites' },
    { id: 'by_subject', label: 'By Subject' },
    { id: 'by_chapter', label: 'By Chapter' },
  ];

  return (
    <div className="p-4 sm:p-8 lg:p-10 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-widest text-neutral-500">
            Learning Workspace
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white mt-1">
            Study Notes
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Structured notes linked to subjects, chapters, and topics with live autosave.
          </p>
        </div>

        <button
          onClick={handleCreateNote}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md hover:bg-neutral-800 dark:hover:bg-neutral-200 min-h-[42px] shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Note</span>
        </button>
      </div>

      {/* Main Two-Pane Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Notes Sidebar List */}
        <div
          className={`lg:col-span-4 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] overflow-hidden ${
            mobileShowEditor && activeNote ? 'hidden lg:block' : 'block'
          }`}
        >
          {/* Browse Tabs */}
          <div className="p-2 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap gap-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setBrowseTab(t.id)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  browseTab === t.id
                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                    : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Search & Filters */}
          <div className="p-3 border-b border-neutral-200 dark:border-neutral-800 space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, text, or #tags..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none focus:border-neutral-950 dark:focus:border-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={filterSubjectId}
                onChange={(e) => {
                  setFilterSubjectId(e.target.value);
                  setFilterChapterId('');
                }}
                aria-label="Filter notes by subject"
                className="px-2.5 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
              >
                <option value="">All Subjects</option>
                {subjectRecords.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>

              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as NoteSortMode)}
                aria-label="Sort notes"
                className="px-2.5 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
              >
                <option value="updated">Sort: Modified</option>
                <option value="created">Sort: Created</option>
                <option value="title">Sort: Title</option>
              </select>
            </div>

            {filterChapters.length > 0 && (
              <select
                value={filterChapterId}
                onChange={(e) => setFilterChapterId(e.target.value)}
                aria-label="Filter notes by chapter"
                className="w-full px-2.5 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
              >
                <option value="">All Chapters</option>
                {filterChapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.chapterNumber !== undefined ? `Ch ${c.chapterNumber}: ` : ''}
                    {c.title}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* List Items */}
          <div className="max-h-[640px] overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800/80">
            {filteredNotes.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <FileText className="w-6 h-6 text-neutral-400 mx-auto" />
                <p className="text-sm font-medium text-neutral-950 dark:text-white">
                  No matching notes
                </p>
                <p className="text-xs text-neutral-500">
                  Create a new note or clear filters to see your library.
                </p>
              </div>
            ) : (
              groupedNotes.map((group) => (
                <div key={group.key}>
                  {group.label && (
                    <div className="px-3.5 py-2 bg-neutral-50 dark:bg-neutral-900/70 text-[11px] font-semibold uppercase tracking-wider text-neutral-500 border-b border-neutral-100 dark:border-neutral-800">
                      {group.label} ({group.items.length})
                    </div>
                  )}
                  {group.items.map((note) => {
                    const isSelected = activeNote?.id === note.id;
                    const subj = note.subjectId ? subjectMap.get(note.subjectId) : undefined;
                    const chap = note.chapterId ? chapterMap.get(note.chapterId) : undefined;
                    return (
                      <button
                        key={note.id}
                        onClick={() => handleSelectNote(note.id)}
                        className={`w-full text-left px-4 py-3.5 transition-colors block border-b border-neutral-100 dark:border-neutral-800/60 last:border-b-0 ${
                          isSelected
                            ? 'bg-neutral-100 dark:bg-neutral-900'
                            : 'hover:bg-neutral-50 dark:hover:bg-neutral-900/50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-medium text-neutral-950 dark:text-white line-clamp-1">
                            {note.title || 'Untitled Note'}
                          </span>
                          <div className="flex items-center gap-1 shrink-0 text-neutral-500">
                            {note.pinned && <Pin className="w-3 h-3 text-neutral-900 dark:text-white" />}
                            {note.favorite && (
                              <Star className="w-3 h-3 fill-neutral-900 text-neutral-900 dark:fill-white dark:text-white" />
                            )}
                          </div>
                        </div>
                        <p className="text-xs text-neutral-500 line-clamp-2 mt-1 leading-relaxed">
                          {note.plainText || 'Empty note'}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-2 text-[11px] text-neutral-400">
                          {subj && (
                            <span className="text-neutral-700 dark:text-neutral-300 font-medium">
                              {subj.name}
                            </span>
                          )}
                          {chap && <span>· {chap.title}</span>}
                          <span className="font-mono ml-auto">
                            {new Date(note.updatedAt).toLocaleDateString()}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Editor Pane */}
        <div
          className={`lg:col-span-8 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] ${
            !mobileShowEditor && notes.length > 0 ? 'hidden lg:block' : 'block'
          }`}
        >
          {!activeNote ? (
            <div className="p-12 text-center space-y-3">
              <FileText className="w-8 h-8 text-neutral-400 mx-auto" />
              <h2 className="text-base font-semibold text-neutral-950 dark:text-white">
                Select or create a study note
              </h2>
              <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                Organize lecture summaries, formulas, checklists, and exam notes by subject and chapter.
              </p>
              <button
                onClick={handleCreateNote}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md hover:bg-neutral-800 dark:hover:bg-neutral-200"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create First Note</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col">
              {/* Mobile back & Top Action Row */}
              <div className="px-4 sm:px-6 py-3 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      flushPendingSave();
                      setMobileShowEditor(false);
                    }}
                    className="lg:hidden inline-flex items-center gap-1 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white pr-2"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Notes</span>
                  </button>
                  <span className="text-[11px] font-mono tabular-nums text-neutral-500">
                    {saveState === 'saving'
                      ? 'Saving...'
                      : saveState === 'dirty'
                      ? 'Unsaved edits'
                      : `Saved · ${new Date(activeNote.updatedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}`}
                  </span>
                  {saveState === 'dirty' && (
                    <button
                      type="button"
                      onClick={() => {
                        flushPendingSave();
                        showToast({ title: 'Note saved', variant: 'success' });
                      }}
                      className="px-2 py-0.5 text-[11px] font-medium border border-neutral-300 dark:border-neutral-700 rounded text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-900"
                    >
                      Save now
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => {
                      if (!latestDraftRef.current) return;
                      const next = !draftPinned;
                      setDraftPinned(next);
                      scheduleAutosave({ ...latestDraftRef.current, pinned: next }, true);
                    }}
                    className={`p-2 rounded-md border text-xs transition-colors ${
                      draftPinned
                        ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                    }`}
                    title={draftPinned ? 'Unpin note' : 'Pin note'}
                    aria-label={draftPinned ? 'Unpin note' : 'Pin note'}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => {
                      if (!latestDraftRef.current) return;
                      const next = !draftFavorite;
                      setDraftFavorite(next);
                      scheduleAutosave({ ...latestDraftRef.current, favorite: next }, true);
                    }}
                    className={`p-2 rounded-md border text-xs transition-colors ${
                      draftFavorite
                        ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                    }`}
                    title={draftFavorite ? 'Remove from favourites' : 'Add to favourites'}
                    aria-label={draftFavorite ? 'Remove from favourites' : 'Add to favourites'}
                  >
                    <Star className={`w-3.5 h-3.5 ${draftFavorite ? 'fill-current' : ''}`} />
                  </button>

                  <button
                    onClick={handleDuplicateActive}
                    className="p-2 rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                    title="Duplicate note"
                    aria-label="Duplicate note"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => {
                      flushPendingSave();
                      startTimerForLearningItem({
                        type: 'note',
                        id: activeNote.id,
                        title: draftTitle.trim() || activeNote.title,
                        subjectId: draftSubjectId || undefined,
                        chapterId: draftChapterId || undefined,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-neutral-200 dark:border-neutral-800 text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900"
                  >
                    <Play className="w-3 h-3" />
                    <span>Focus</span>
                  </button>

                  <button
                    onClick={() => setConfirmDeleteNote(activeNote)}
                    className="p-2 rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                    title="Delete note"
                    aria-label="Delete note"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Title + Academic Links */}
              <div className="px-4 sm:px-6 pt-5 pb-4 border-b border-neutral-200 dark:border-neutral-800 space-y-4">
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraftTitle(val);
                    if (latestDraftRef.current) {
                      scheduleAutosave({ ...latestDraftRef.current, title: val });
                    }
                  }}
                  onBlur={() => flushPendingSave()}
                  placeholder="Note title..."
                  className="w-full text-xl sm:text-2xl font-semibold tracking-tight bg-transparent text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none"
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <select
                    value={draftSubjectId}
                    onChange={(e) => {
                      const nextSubj = e.target.value;
                      setDraftSubjectId(nextSubj);
                      setDraftChapterId('');
                      setDraftTopicId('');
                      if (latestDraftRef.current) {
                        scheduleAutosave(
                          {
                            ...latestDraftRef.current,
                            subjectId: nextSubj,
                            chapterId: '',
                            topicId: '',
                          },
                          true
                        );
                      }
                    }}
                    aria-label="Linked subject"
                    className="px-2.5 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
                  >
                    <option value="">No Subject</option>
                    {subjectRecords.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={draftChapterId}
                    onChange={(e) => {
                      const nextChap = e.target.value;
                      const chapObj = chapters.find((c) => c.id === nextChap);
                      const resolvedSubj = chapObj ? chapObj.subjectId : draftSubjectId;
                      setDraftSubjectId(resolvedSubj);
                      setDraftChapterId(nextChap);
                      setDraftTopicId('');
                      if (latestDraftRef.current) {
                        scheduleAutosave(
                          {
                            ...latestDraftRef.current,
                            subjectId: resolvedSubj,
                            chapterId: nextChap,
                            topicId: '',
                          },
                          true
                        );
                      }
                    }}
                    aria-label="Linked chapter"
                    className="px-2.5 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
                  >
                    <option value="">No Chapter</option>
                    {draftChapters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.chapterNumber !== undefined ? `Ch ${c.chapterNumber}: ` : ''}
                        {c.title}
                      </option>
                    ))}
                  </select>

                  <select
                    value={draftTopicId}
                    disabled={!draftChapterId}
                    onChange={(e) => {
                      const nextTopic = e.target.value;
                      setDraftTopicId(nextTopic);
                      if (latestDraftRef.current) {
                        scheduleAutosave(
                          { ...latestDraftRef.current, topicId: nextTopic },
                          true
                        );
                      }
                    }}
                    aria-label="Linked topic"
                    className="px-2.5 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white disabled:opacity-50 focus:outline-none"
                  >
                    <option value="">No Topic</option>
                    {draftTopics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Tags Editor */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-neutral-400 mr-1" />
                  {draftTags.map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium border border-neutral-200 dark:border-neutral-800 rounded bg-neutral-50 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300"
                    >
                      #{t}
                      <button
                        type="button"
                        onClick={() => removeTagFromDraft(t)}
                        className="text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                        aria-label={`Remove tag ${t}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault();
                        addTagToDraft();
                      }
                    }}
                    onBlur={() => {
                      if (tagInput.trim()) addTagToDraft();
                    }}
                    placeholder="Add tag + Enter"
                    className="text-xs bg-transparent text-neutral-700 dark:text-neutral-300 placeholder:text-neutral-400 focus:outline-none px-1 py-0.5 min-w-[110px]"
                  />
                </div>
              </div>

              {/* Formatting Toolbar */}
              <div className="px-4 sm:px-6 py-2 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/40 flex flex-wrap items-center gap-1 relative">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => runExecCommand('formatBlock', 'H1')}
                  className="p-1.5 rounded text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 hover:text-neutral-950 dark:hover:text-white"
                  title="Heading 1"
                >
                  <Heading1 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => runExecCommand('formatBlock', 'H2')}
                  className="p-1.5 rounded text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 hover:text-neutral-950 dark:hover:text-white"
                  title="Heading 2"
                >
                  <Heading2 className="w-4 h-4" />
                </button>
                <span className="w-px h-4 bg-neutral-200 dark:bg-neutral-800 mx-1" />
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => runExecCommand('bold')}
                  className="p-1.5 rounded text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 hover:text-neutral-950 dark:hover:text-white"
                  title="Bold"
                >
                  <Bold className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => runExecCommand('italic')}
                  className="p-1.5 rounded text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 hover:text-neutral-950 dark:hover:text-white"
                  title="Italic"
                >
                  <Italic className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => runExecCommand('underline')}
                  className="p-1.5 rounded text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 hover:text-neutral-950 dark:hover:text-white"
                  title="Underline"
                >
                  <Underline className="w-4 h-4" />
                </button>
                <span className="w-px h-4 bg-neutral-200 dark:bg-neutral-800 mx-1" />
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => runExecCommand('insertUnorderedList')}
                  className="p-1.5 rounded text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 hover:text-neutral-950 dark:hover:text-white"
                  title="Bullet list"
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => runExecCommand('insertOrderedList')}
                  className="p-1.5 rounded text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 hover:text-neutral-950 dark:hover:text-white"
                  title="Numbered list"
                >
                  <ListOrdered className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={insertChecklistItem}
                  className="p-1.5 rounded text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 hover:text-neutral-950 dark:hover:text-white"
                  title="Checklist item"
                >
                  <CheckSquare className="w-4 h-4" />
                </button>
                <span className="w-px h-4 bg-neutral-200 dark:bg-neutral-800 mx-1" />
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setLinkError('');
                    setLinkPopoverOpen((v) => !v);
                  }}
                  className="p-1.5 rounded text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 hover:text-neutral-950 dark:hover:text-white"
                  title="Insert link"
                >
                  <LinkIcon className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={insertCodeBlock}
                  className="p-1.5 rounded text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 hover:text-neutral-950 dark:hover:text-white"
                  title="Code block"
                >
                  <Code className="w-4 h-4" />
                </button>

                {linkPopoverOpen && (
                  <form
                    onSubmit={handleInsertLink}
                    className="w-full mt-2 pt-2 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center gap-2"
                  >
                    <input
                      type="url"
                      required
                      value={linkUrlInput}
                      onChange={(e) => setLinkUrlInput(e.target.value)}
                      placeholder="https://example.com"
                      className="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded text-neutral-950 dark:text-white focus:outline-none"
                    />
                    <input
                      type="text"
                      value={linkLabelInput}
                      onChange={(e) => setLinkLabelInput(e.target.value)}
                      placeholder="Link text (optional)"
                      className="flex-1 min-w-[140px] px-2.5 py-1.5 text-xs bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded text-neutral-950 dark:text-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 text-xs font-medium bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded"
                    >
                      Insert
                    </button>
                    <button
                      type="button"
                      onClick={() => setLinkPopoverOpen(false)}
                      className="px-2.5 py-1.5 text-xs text-neutral-500 hover:text-neutral-950 dark:hover:text-white"
                    >
                      Cancel
                    </button>
                    {linkError && <p className="w-full text-[11px] text-neutral-600">{linkError}</p>}
                  </form>
                )}
              </div>

              {/* Editable Rich-Text Canvas */}
              <div className="p-4 sm:p-6">
                <div
                  ref={editorRef}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={handleEditorHtmlChange}
                  onBlur={() => flushPendingSave()}
                  onClick={handleEditorClick}
                  onPaste={handleEditorPaste}
                  aria-label="Study note body editor"
                  className="min-h-[380px] text-sm leading-relaxed text-neutral-800 dark:text-neutral-200 focus:outline-none space-y-2.5 [&_h1]:text-xl [&_h1]:font-semibold [&_h1]:text-neutral-950 dark:[&_h1]:text-white [&_h1]:mt-3 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-neutral-950 dark:[&_h2]:text-white [&_h2]:mt-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:underline [&_a]:text-neutral-950 dark:[&_a]:text-white [&_pre]:p-3 [&_pre]:rounded-md [&_pre]:bg-neutral-100 dark:[&_pre]:bg-neutral-900 [&_pre]:font-mono [&_pre]:text-xs [&_pre]:overflow-x-auto [&_blockquote]:border-l-2 [&_blockquote]:border-neutral-300 dark:[&_blockquote]:border-neutral-700 [&_blockquote]:pl-3 [&_blockquote]:text-neutral-600 dark:[&_blockquote]:text-neutral-400"
                />
                {!draftHtml || stripHtmlToText(draftHtml) === '' ? (
                  <p className="text-[11px] text-neutral-400 mt-2">
                    Tip: Use the toolbar above for headings, lists, checklists, links, or code notes.
                  </p>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(confirmDeleteNote)}
        title="Delete note?"
        description={
          confirmDeleteNote
            ? `"${confirmDeleteNote.title || 'Untitled Note'}" will be permanently deleted from your workspace.`
            : ''
        }
        confirmLabel="Delete Note"
        tone="destructive"
        onCancel={() => setConfirmDeleteNote(null)}
        onConfirm={() => {
          if (!confirmDeleteNote) return;
          const idToDel = confirmDeleteNote.id;
          const title = confirmDeleteNote.title || 'Untitled Note';
          dirtyRef.current = false;
          setConfirmDeleteNote(null);
          deleteNote(idToDel);
          setMobileShowEditor(false);
          showToast({ title: 'Note deleted', description: title });
        }}
      />
    </div>
  );
};
