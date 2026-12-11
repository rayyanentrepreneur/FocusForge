import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ExternalLink,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Link2,
  Pin,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
  Video,
  X,
  Edit2,
  Download,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { StudyMaterial, StudyMaterialType } from '../../types';
import {
  uploadStudyMaterialFile,
  validateStudyMaterialFile,
} from '../../services/storageService';
import { extractYouTubeEmbedUrl, sanitizeExternalUrl } from '../../utils/learning';
import { ConfirmDialog } from '../common/ConfirmDialog';

type MaterialSort = 'pinned_newest' | 'newest' | 'oldest' | 'title';

function formatBytes(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getDomainLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'External link';
  }
}

function MaterialTypeIcon({ type, className = 'w-4 h-4' }: { type: StudyMaterialType; className?: string }) {
  switch (type) {
    case 'pdf':
    case 'document':
      return <FileText className={className} />;
    case 'image':
      return <ImageIcon className={className} />;
    case 'youtube':
      return <Video className={className} />;
    case 'link':
    default:
      return <Link2 className={className} />;
  }
}

function formatTypeBadge(type: StudyMaterialType): string {
  switch (type) {
    case 'pdf':
      return 'PDF';
    case 'image':
      return 'Image';
    case 'document':
      return 'Document';
    case 'youtube':
      return 'YouTube';
    case 'link':
    default:
      return 'Link';
  }
}

export const MaterialsView: React.FC = () => {
  const {
    currentUser,
    setAuthModalOpen,
    setAuthModalTab,
    studyMaterials,
    subjectRecords,
    chapters,
    topics,
    selectedMaterialId,
    setSelectedMaterialId,
    addStudyMaterial,
    updateStudyMaterial,
    deleteStudyMaterial,
    recordRecentLearningAccess,
    startTimerForLearningItem,
  } = useApp();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | StudyMaterialType>('all');
  const [filterSubjectId, setFilterSubjectId] = useState<string>('all');
  const [filterChapterId, setFilterChapterId] = useState<string>('all');
  const [sortBy, setSortBy] = useState<MaterialSort>('pinned_newest');

  // Preview modal
  const [previewMaterial, setPreviewMaterial] = useState<StudyMaterial | null>(null);

  // Upload File Modal
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadDesc, setUploadDesc] = useState('');
  const [uploadSubjectId, setUploadSubjectId] = useState('');
  const [uploadChapterId, setUploadChapterId] = useState('');
  const [uploadTopicId, setUploadTopicId] = useState('');
  const [uploadPinned, setUploadPinned] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Add Link / YouTube Modal
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkDesc, setLinkDesc] = useState('');
  const [linkSubjectId, setLinkSubjectId] = useState('');
  const [linkChapterId, setLinkChapterId] = useState('');
  const [linkTopicId, setLinkTopicId] = useState('');
  const [linkPinned, setLinkPinned] = useState(false);
  const [linkError, setLinkError] = useState('');

  // Edit Modal
  const [editingMaterial, setEditingMaterial] = useState<StudyMaterial | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editSubjectId, setEditSubjectId] = useState('');
  const [editChapterId, setEditChapterId] = useState('');
  const [editTopicId, setEditTopicId] = useState('');
  const [editPinned, setEditPinned] = useState(false);
  const [editError, setEditError] = useState('');

  // Delete Confirm Modal
  const [confirmDelete, setConfirmDelete] = useState<StudyMaterial | null>(null);

  const subjectMap = useMemo(
    () => new Map(subjectRecords.map((s) => [s.id, s])),
    [subjectRecords]
  );
  const chapterMap = useMemo(
    () => new Map(chapters.map((c) => [c.id, c])),
    [chapters]
  );
  const topicMap = useMemo(
    () => new Map(topics.map((t) => [t.id, t])),
    [topics]
  );

  // Sync deep-link from GlobalSearch / Dashboard / Subject / Chapter
  useEffect(() => {
    if (selectedMaterialId) {
      const found = studyMaterials.find((m) => m.id === selectedMaterialId);
      if (found) {
        setPreviewMaterial(found);
        recordRecentLearningAccess({
          resourceType: 'material',
          resourceId: found.id,
          title: found.title,
          subjectId: found.subjectId,
        });
      }
      setSelectedMaterialId(null);
    }
  }, [selectedMaterialId, studyMaterials, setSelectedMaterialId, recordRecentLearningAccess]);

  // Escape handler for preview/upload/link/edit modals
  useEffect(() => {
    if (!previewMaterial && !uploadModalOpen && !linkModalOpen && !editingMaterial) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (editingMaterial) setEditingMaterial(null);
        else if (linkModalOpen) setLinkModalOpen(false);
        else if (uploadModalOpen && !isUploading) setUploadModalOpen(false);
        else if (previewMaterial) setPreviewMaterial(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewMaterial, uploadModalOpen, linkModalOpen, editingMaterial, isUploading]);

  const filterChapters = useMemo(() => {
    if (filterSubjectId === 'all') return chapters;
    return chapters.filter((c) => c.subjectId === filterSubjectId);
  }, [chapters, filterSubjectId]);

  const filteredMaterials = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = studyMaterials.filter((m) => {
      if (filterType !== 'all' && m.type !== filterType) return false;
      if (filterSubjectId !== 'all' && m.subjectId !== filterSubjectId) return false;
      if (filterChapterId !== 'all' && m.chapterId !== filterChapterId) return false;
      if (!q) return true;
      const subjName = m.subjectId ? subjectMap.get(m.subjectId)?.name.toLowerCase() || '' : '';
      const chapTitle = m.chapterId ? chapterMap.get(m.chapterId)?.title.toLowerCase() || '' : '';
      return (
        m.title.toLowerCase().includes(q) ||
        (m.description && m.description.toLowerCase().includes(q)) ||
        (m.fileName && m.fileName.toLowerCase().includes(q)) ||
        subjName.includes(q) ||
        chapTitle.includes(q)
      );
    });

    list.sort((a, b) => {
      if (sortBy === 'pinned_newest') {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }
      if (sortBy === 'newest') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      return a.title.localeCompare(b.title);
    });

    return list;
  }, [studyMaterials, filterType, filterSubjectId, filterChapterId, search, sortBy, subjectMap, chapterMap]);

  const openUploadModal = () => {
    setUploadFile(null);
    setUploadTitle('');
    setUploadDesc('');
    setUploadSubjectId(filterSubjectId !== 'all' ? filterSubjectId : '');
    setUploadChapterId(filterChapterId !== 'all' ? filterChapterId : '');
    setUploadTopicId('');
    setUploadPinned(false);
    setUploadProgress(0);
    setUploadError('');
    setUploadModalOpen(true);
  };

  const openLinkModal = () => {
    setLinkUrl('');
    setLinkTitle('');
    setLinkDesc('');
    setLinkSubjectId(filterSubjectId !== 'all' ? filterSubjectId : '');
    setLinkChapterId(filterChapterId !== 'all' ? filterChapterId : '');
    setLinkTopicId('');
    setLinkPinned(false);
    setLinkError('');
    setLinkModalOpen(true);
  };

  const openEditModal = (m: StudyMaterial) => {
    setEditingMaterial(m);
    setEditTitle(m.title);
    setEditDesc(m.description || '');
    setEditUrl(m.url);
    setEditSubjectId(m.subjectId || '');
    setEditChapterId(m.chapterId || '');
    setEditTopicId(m.topicId || '');
    setEditPinned(m.pinned);
    setEditError('');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setUploadError('');
    if (!file) {
      setUploadFile(null);
      return;
    }
    const err = validateStudyMaterialFile(file);
    if (err) {
      setUploadError(err);
      setUploadFile(null);
      return;
    }
    setUploadFile(file);
    if (!uploadTitle.trim()) {
      const stripped = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      setUploadTitle(stripped || file.name);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      setUploadError('Sign in to your account to upload files to cloud storage.');
      return;
    }
    if (!uploadFile) {
      setUploadError('Please select a file to upload.');
      return;
    }
    setUploadError('');
    setIsUploading(true);
    setUploadProgress(5);
    const materialTempId = `mat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    try {
      const res = await uploadStudyMaterialFile(
        currentUser.uid,
        materialTempId,
        uploadFile,
        (pct) => setUploadProgress(pct)
      );

      if (!res.success || !res.url) {
        setUploadError(res.error || 'Upload failed.');
        setIsUploading(false);
        return;
      }

      const created = addStudyMaterial({
        title: uploadTitle.trim() || uploadFile.name,
        description: uploadDesc.trim() || undefined,
        type: res.materialType || 'document',
        subjectId: uploadSubjectId || undefined,
        chapterId: uploadChapterId || undefined,
        topicId: uploadTopicId || undefined,
        url: res.url,
        storagePath: res.storagePath,
        fileName: uploadFile.name,
        fileSizeBytes: uploadFile.size,
        mimeType: res.mimeType,
        pinned: uploadPinned,
      });

      if (!created) {
        setUploadError('Failed to save uploaded file metadata.');
        setIsUploading(false);
        return;
      }

      setUploadModalOpen(false);
      showToast({
        title: 'Study material uploaded',
        description: created.title,
        variant: 'success',
      });
    } finally {
      setIsUploading(false);
    }
  };

  const detectedYouTube = useMemo(() => extractYouTubeEmbedUrl(linkUrl), [linkUrl]);

  const handleLinkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const safe = sanitizeExternalUrl(linkUrl);
    if (!safe) {
      setLinkError('Enter a valid URL starting with https:// or http://');
      return;
    }
    const yt = extractYouTubeEmbedUrl(safe);
    const created = addStudyMaterial({
      title: linkTitle.trim() || (yt ? 'YouTube Lecture' : getDomainLabel(safe)),
      description: linkDesc.trim() || undefined,
      type: yt ? 'youtube' : 'link',
      subjectId: linkSubjectId || undefined,
      chapterId: linkChapterId || undefined,
      topicId: linkTopicId || undefined,
      url: yt ? yt.watchUrl : safe,
      pinned: linkPinned,
    });
    if (!created) {
      setLinkError('Invalid or unsafe link URL.');
      return;
    }
    setLinkModalOpen(false);
    showToast({
      title: yt ? 'Video resource saved' : 'Link resource saved',
      description: created.title,
      variant: 'success',
    });
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMaterial) return;

    const cleanTitle = editTitle.trim();
    if (!cleanTitle) {
      setEditError('Enter a title for this study material.');
      return;
    }

    let finalUrl = editingMaterial.url;
    let finalType = editingMaterial.type;
    if (editingMaterial.type === 'link' || editingMaterial.type === 'youtube') {
      const safe = sanitizeExternalUrl(editUrl);
      if (!safe) {
        setEditError('Enter a valid URL starting with https:// or http://');
        return;
      }
      const yt = extractYouTubeEmbedUrl(safe);
      finalUrl = yt ? yt.watchUrl : safe;
      finalType = yt ? 'youtube' : 'link';
    }

    const updatedRecord: StudyMaterial = {
      ...editingMaterial,
      title: cleanTitle,
      description: editDesc.trim() || undefined,
      type: finalType,
      url: finalUrl,
      subjectId: editSubjectId || undefined,
      chapterId: editChapterId || undefined,
      topicId: editTopicId || undefined,
      pinned: editPinned,
    };

    updateStudyMaterial(updatedRecord);
    if (previewMaterial?.id === editingMaterial.id) {
      setPreviewMaterial(updatedRecord);
    }
    setEditingMaterial(null);
    showToast({ title: 'Study material updated', variant: 'success' });
  };

  const handleOpenPreview = (material: StudyMaterial) => {
    setPreviewMaterial(material);
    recordRecentLearningAccess({
      resourceType: 'material',
      resourceId: material.id,
      title: material.title,
      subjectId: material.subjectId,
    });
  };

  const statsSummary = useMemo(() => {
    const pinnedCount = studyMaterials.filter((m) => m.pinned).length;
    const filesCount = studyMaterials.filter((m) => Boolean(m.storagePath)).length;
    const linksCount = studyMaterials.length - filesCount;
    return { total: studyMaterials.length, pinnedCount, filesCount, linksCount };
  }, [studyMaterials]);

  return (
    <div className="p-4 sm:p-8 lg:p-10 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
            Study Materials
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">
            Organize lecture PDFs, diagrams, reference sheets, external resources, and study videos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={openLinkModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900 min-h-[42px]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Link / Video</span>
          </button>
          <button
            onClick={openUploadModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md hover:bg-neutral-800 dark:hover:bg-neutral-200 min-h-[42px]"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload File</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
        <div className="p-4">
          <div className="text-xs text-neutral-500">Total Resources</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
            {statsSummary.total}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-neutral-500">Uploaded Files</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
            {statsSummary.filesCount}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-neutral-500">Links &amp; Videos</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
            {statsSummary.linksCount}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-neutral-500">Pinned</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
            {statsSummary.pinnedCount}
          </div>
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search materials by title, file, subject..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
          />
        </div>

        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value as 'all' | StudyMaterialType)}
          aria-label="Filter by material type"
          className="px-3 py-2.5 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300"
        >
          <option value="all">All Types</option>
          <option value="pdf">PDFs</option>
          <option value="image">Images</option>
          <option value="document">Documents</option>
          <option value="youtube">YouTube Videos</option>
          <option value="link">Web Links</option>
        </select>

        <select
          value={filterSubjectId}
          onChange={(e) => {
            setFilterSubjectId(e.target.value);
            setFilterChapterId('all');
          }}
          aria-label="Filter by subject"
          className="px-3 py-2.5 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300"
        >
          <option value="all">All Subjects</option>
          {subjectRecords.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <select
            value={filterChapterId}
            onChange={(e) => setFilterChapterId(e.target.value)}
            aria-label="Filter by chapter"
            className="flex-1 min-w-0 px-3 py-2.5 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300"
          >
            <option value="all">All Chapters</option>
            {filterChapters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.chapterNumber !== undefined ? `Ch ${c.chapterNumber} · ` : ''}
                {c.title}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as MaterialSort)}
            aria-label="Sort materials"
            className="px-3 py-2.5 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300"
          >
            <option value="pinned_newest">Pinned First</option>
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="title">Title (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Materials Grid */}
      {filteredMaterials.length === 0 ? (
        <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-12 text-center space-y-4">
          <FolderOpen className="w-7 h-7 text-neutral-400 mx-auto stroke-[1.5]" />
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
              {studyMaterials.length === 0 ? 'No study materials saved yet' : 'No matching materials'}
            </h2>
            <p className="text-xs text-neutral-500 max-w-md mx-auto">
              {studyMaterials.length === 0
                ? 'Upload textbook PDFs, lecture slides, diagrams, or save YouTube lectures and articles tied directly to your subjects and chapters.'
                : 'Try adjusting your search query or filters.'}
            </p>
          </div>
          {studyMaterials.length === 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={openLinkModal}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Link / Video</span>
              </button>
              <button
                onClick={openUploadModal}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload File</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredMaterials.map((mat) => {
            const subj = mat.subjectId ? subjectMap.get(mat.subjectId) : undefined;
            const chap = mat.chapterId ? chapterMap.get(mat.chapterId) : undefined;
            const safeUrl = sanitizeExternalUrl(mat.url);

            return (
              <div
                key={mat.id}
                className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-5 flex flex-col justify-between gap-4 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs text-neutral-500">
                      <MaterialTypeIcon type={mat.type} className="w-4 h-4 text-neutral-700 dark:text-neutral-300" />
                      <span className="font-mono font-medium uppercase text-[11px] text-neutral-700 dark:text-neutral-300">
                        {formatTypeBadge(mat.type)}
                      </span>
                      {mat.fileSizeBytes ? (
                        <span className="font-mono text-[11px] text-neutral-400">
                          · {formatBytes(mat.fileSizeBytes)}
                        </span>
                      ) : (
                        <span className="font-mono text-[11px] text-neutral-400 truncate max-w-[140px]">
                          · {getDomainLabel(mat.url)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        onClick={() => updateStudyMaterial({ ...mat, pinned: !mat.pinned })}
                        className={`p-1.5 rounded transition-colors ${
                          mat.pinned
                            ? 'text-neutral-950 dark:text-white'
                            : 'text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                        }`}
                        title={mat.pinned ? 'Unpin' : 'Pin material'}
                        aria-label={mat.pinned ? 'Unpin material' : 'Pin material'}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => openEditModal(mat)}
                        className="p-1.5 text-neutral-400 hover:text-neutral-950 dark:hover:text-white rounded"
                        aria-label={`Edit ${mat.title}`}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setConfirmDelete(mat)}
                        className="p-1.5 text-neutral-400 hover:text-neutral-950 dark:hover:text-white rounded"
                        aria-label={`Delete ${mat.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <button
                    onClick={() => handleOpenPreview(mat)}
                    className="text-left block w-full group"
                  >
                    <h3 className="text-sm font-semibold text-neutral-950 dark:text-white group-hover:underline underline-offset-4 line-clamp-2">
                      {mat.title}
                    </h3>
                  </button>

                  {mat.description && (
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2 leading-relaxed">
                      {mat.description}
                    </p>
                  )}

                  {(subj || chap) && (
                    <div className="text-[11px] text-neutral-500 truncate">
                      {[subj?.name, chap ? (chap.chapterNumber !== undefined ? `Ch ${chap.chapterNumber}: ${chap.title}` : chap.title) : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleOpenPreview(mat)}
                      className="px-3 py-1.5 text-xs font-medium bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors"
                    >
                      Preview
                    </button>
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-neutral-200 dark:border-neutral-800 rounded text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Open</span>
                      </a>
                    )}
                  </div>

                  <button
                    onClick={() =>
                      startTimerForLearningItem({
                        type: 'material',
                        id: mat.id,
                        title: mat.title,
                        subjectId: mat.subjectId,
                        chapterId: mat.chapterId,
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                    title="Start focus timer for this resource"
                  >
                    <Play className="w-3 h-3" />
                    <span>Focus</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Preview Modal */}
      {previewMaterial && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewMaterial(null)}
        >
          <div
            className="animate-ff-modal w-full max-w-4xl max-h-[92vh] flex flex-col rounded-lg bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] font-mono text-neutral-500">
                  <span>{formatTypeBadge(previewMaterial.type)}</span>
                  {previewMaterial.subjectId && subjectMap.get(previewMaterial.subjectId) && (
                    <span>· {subjectMap.get(previewMaterial.subjectId)?.name}</span>
                  )}
                  {previewMaterial.chapterId && chapterMap.get(previewMaterial.chapterId) && (
                    <span>· {chapterMap.get(previewMaterial.chapterId)?.title}</span>
                  )}
                  {previewMaterial.topicId && topicMap.get(previewMaterial.topicId) && (
                    <span>· {topicMap.get(previewMaterial.topicId)?.title}</span>
                  )}
                </div>
                <h2 className="text-base font-semibold text-neutral-950 dark:text-white truncate mt-0.5">
                  {previewMaterial.title}
                </h2>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => {
                    startTimerForLearningItem({
                      type: 'material',
                      id: previewMaterial.id,
                      title: previewMaterial.title,
                      subjectId: previewMaterial.subjectId,
                      chapterId: previewMaterial.chapterId,
                    });
                    setPreviewMaterial(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Focus</span>
                </button>
                {sanitizeExternalUrl(previewMaterial.url) && (
                  <a
                    href={sanitizeExternalUrl(previewMaterial.url)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Tab</span>
                  </a>
                )}
                <button
                  onClick={() => setPreviewMaterial(null)}
                  className="p-1.5 text-neutral-500 hover:text-neutral-950 dark:hover:text-white"
                  aria-label="Close preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {previewMaterial.type === 'pdf' && sanitizeExternalUrl(previewMaterial.url) && (
                <div className="space-y-3">
                  <iframe
                    src={sanitizeExternalUrl(previewMaterial.url)!}
                    title={previewMaterial.title}
                    className="w-full h-[65vh] rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950"
                  />
                  <div className="flex items-center justify-between text-xs text-neutral-500">
                    <span>
                      {previewMaterial.fileName || previewMaterial.title}{' '}
                      {previewMaterial.fileSizeBytes ? `(${formatBytes(previewMaterial.fileSizeBytes)})` : ''}
                    </span>
                    <a
                      href={sanitizeExternalUrl(previewMaterial.url)!}
                      download={previewMaterial.fileName || previewMaterial.title}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-neutral-950 dark:text-white underline underline-offset-4"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download PDF</span>
                    </a>
                  </div>
                </div>
              )}

              {previewMaterial.type === 'image' && sanitizeExternalUrl(previewMaterial.url) && (
                <div className="flex flex-col items-center gap-3">
                  <img
                    src={sanitizeExternalUrl(previewMaterial.url)!}
                    alt={previewMaterial.title}
                    className="max-h-[68vh] w-auto rounded-md border border-neutral-200 dark:border-neutral-800 object-contain"
                  />
                  <a
                    href={sanitizeExternalUrl(previewMaterial.url)!}
                    download={previewMaterial.fileName || previewMaterial.title}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 underline underline-offset-4"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Image</span>
                  </a>
                </div>
              )}

              {previewMaterial.type === 'youtube' && (() => {
                const yt = extractYouTubeEmbedUrl(previewMaterial.url);
                if (!yt) return null;
                return (
                  <div className="aspect-video w-full rounded-md overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-black">
                    <iframe
                      src={yt.embedUrl}
                      title={previewMaterial.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full"
                    />
                  </div>
                );
              })()}

              {(previewMaterial.type === 'document' || previewMaterial.type === 'link') && (
                <div className="p-6 rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#0D0D0D] space-y-4">
                  <div className="flex items-center gap-3">
                    <MaterialTypeIcon type={previewMaterial.type} className="w-5 h-5 text-neutral-600 dark:text-neutral-400" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-neutral-950 dark:text-white truncate">
                        {previewMaterial.fileName || getDomainLabel(previewMaterial.url)}
                      </div>
                      <div className="text-xs text-neutral-500 font-mono truncate">
                        {previewMaterial.fileSizeBytes
                          ? formatBytes(previewMaterial.fileSizeBytes)
                          : previewMaterial.url}
                      </div>
                    </div>
                  </div>
                  {sanitizeExternalUrl(previewMaterial.url) && (
                    <a
                      href={sanitizeExternalUrl(previewMaterial.url)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>
                        {previewMaterial.type === 'document' ? 'Open / Download File' : 'Open External Resource'}
                      </span>
                    </a>
                  )}
                </div>
              )}

              {previewMaterial.description && (
                <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500 mb-1">
                    Notes
                  </div>
                  <p className="text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed whitespace-pre-wrap">
                    {previewMaterial.description}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Upload File Modal */}
      {uploadModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
          onClick={() => !isUploading && setUploadModalOpen(false)}
        >
          <div
            className="animate-ff-modal w-full max-w-lg rounded-lg bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Upload Study Material
              </h2>
              <button
                onClick={() => !isUploading && setUploadModalOpen(false)}
                className="p-1 text-neutral-500 hover:text-neutral-950 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!currentUser ? (
              <div className="p-6 space-y-4">
                <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  Cloud file uploads (up to 25 MB per PDF, image, or document) require a signed-in account.
                  You can still save YouTube lectures and external web links right away, or sign in to upload files.
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setUploadModalOpen(false)}
                    className="px-4 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md"
                  >
                    Close
                  </button>
                  <button
                    onClick={() => {
                      setUploadModalOpen(false);
                      setAuthModalTab('login');
                      setAuthModalOpen(true);
                    }}
                    className="px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
                  >
                    Sign In
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleUploadSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Select File (PDF, Images, Docs, Slides — Max 25 MB)
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.txt,.md,.csv,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
                    onChange={handleFileChange}
                    disabled={isUploading}
                    className="w-full text-xs text-neutral-600 dark:text-neutral-400 file:mr-3 file:py-2 file:px-3.5 file:rounded-md file:border file:border-neutral-200 dark:file:border-neutral-800 file:text-xs file:font-medium file:bg-neutral-50 dark:file:bg-neutral-900 file:text-neutral-900 dark:file:text-neutral-100"
                  />
                  {uploadFile && (
                    <div className="text-[11px] font-mono text-neutral-500 mt-1.5">
                      {uploadFile.name} · {formatBytes(uploadFile.size)}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Title
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={180}
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    disabled={isUploading}
                    placeholder="e.g., Week 4 Lecture Notes"
                    className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                      Subject (optional)
                    </label>
                    <select
                      value={uploadSubjectId}
                      onChange={(e) => {
                        setUploadSubjectId(e.target.value);
                        setUploadChapterId('');
                        setUploadTopicId('');
                      }}
                      disabled={isUploading}
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                    >
                      <option value="">Unassigned</option>
                      {subjectRecords.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                      Chapter (optional)
                    </label>
                    <select
                      value={uploadChapterId}
                      onChange={(e) => {
                        setUploadChapterId(e.target.value);
                        setUploadTopicId('');
                      }}
                      disabled={isUploading || !uploadSubjectId}
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md disabled:opacity-50"
                    >
                      <option value="">None</option>
                      {chapters
                        .filter((c) => c.subjectId === uploadSubjectId)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.chapterNumber !== undefined ? `Ch ${c.chapterNumber} · ` : ''}
                            {c.title}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                {uploadChapterId && (
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                      Topic (optional)
                    </label>
                    <select
                      value={uploadTopicId}
                      onChange={(e) => setUploadTopicId(e.target.value)}
                      disabled={isUploading}
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                    >
                      <option value="">None</option>
                      {topics
                        .filter((t) => t.chapterId === uploadChapterId)
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.title}
                          </option>
                        ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Description (optional)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={600}
                    value={uploadDesc}
                    onChange={(e) => setUploadDesc(e.target.value)}
                    disabled={isUploading}
                    placeholder="Pages to focus on, summary..."
                    className="w-full px-3.5 py-2 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md resize-none"
                  />
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={uploadPinned}
                    onChange={(e) => setUploadPinned(e.target.checked)}
                    disabled={isUploading}
                    className="accent-neutral-950 dark:accent-white"
                  />
                  <span>Pin to top of library</span>
                </label>

                {isUploading && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-mono text-neutral-500">
                      <span>Uploading...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-neutral-950 dark:bg-white transition-all"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {uploadError && (
                  <div className="p-3 text-xs border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 rounded-md text-neutral-900 dark:text-neutral-100">
                    {uploadError}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => setUploadModalOpen(false)}
                    className="px-4 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isUploading || !uploadFile}
                    className="px-5 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md disabled:opacity-50"
                  >
                    {isUploading ? `Uploading (${uploadProgress}%)` : 'Upload & Save'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Add Link / YouTube Modal */}
      {linkModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
          onClick={() => setLinkModalOpen(false)}
        >
          <div
            className="animate-ff-modal w-full max-w-lg rounded-lg bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Add Link or YouTube Video
              </h2>
              <button
                onClick={() => setLinkModalOpen(false)}
                className="p-1 text-neutral-500 hover:text-neutral-950 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleLinkSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Resource URL
                </label>
                <input
                  type="url"
                  required
                  value={linkUrl}
                  onChange={(e) => {
                    setLinkUrl(e.target.value);
                    setLinkError('');
                  }}
                  placeholder="https://youtube.com/watch?v=... or https://..."
                  autoFocus
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                />
                {detectedYouTube && (
                  <div className="text-[11px] font-mono text-neutral-500 mt-1">
                    YouTube video detected — inline player will be available.
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={180}
                  value={linkTitle}
                  onChange={(e) => setLinkTitle(e.target.value)}
                  placeholder="e.g., MIT 18.06 Linear Algebra Lecture 1"
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Subject (optional)
                  </label>
                  <select
                    value={linkSubjectId}
                    onChange={(e) => {
                      setLinkSubjectId(e.target.value);
                      setLinkChapterId('');
                      setLinkTopicId('');
                    }}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                  >
                    <option value="">Unassigned</option>
                    {subjectRecords.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Chapter (optional)
                  </label>
                  <select
                    value={linkChapterId}
                    onChange={(e) => {
                      setLinkChapterId(e.target.value);
                      setLinkTopicId('');
                    }}
                    disabled={!linkSubjectId}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md disabled:opacity-50"
                  >
                    <option value="">None</option>
                    {chapters
                      .filter((c) => c.subjectId === linkSubjectId)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.chapterNumber !== undefined ? `Ch ${c.chapterNumber} · ` : ''}
                          {c.title}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {linkChapterId && (
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Topic (optional)
                  </label>
                  <select
                    value={linkTopicId}
                    onChange={(e) => setLinkTopicId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                  >
                    <option value="">None</option>
                    {topics
                      .filter((t) => t.chapterId === linkChapterId)
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Description (optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={linkDesc}
                  onChange={(e) => setLinkDesc(e.target.value)}
                  placeholder="Key timestamps, summary..."
                  className="w-full px-3.5 py-2 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md resize-none"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={linkPinned}
                  onChange={(e) => setLinkPinned(e.target.checked)}
                  className="accent-neutral-950 dark:accent-white"
                />
                <span>Pin to top of library</span>
              </label>

              {linkError && (
                <div className="p-3 text-xs border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 rounded-md text-neutral-900 dark:text-neutral-100">
                  {linkError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setLinkModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
                >
                  Save Resource
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Metadata Modal */}
      {editingMaterial && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingMaterial(null)}
        >
          <div
            className="animate-ff-modal w-full max-w-lg rounded-lg bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Edit Study Material
              </h2>
              <button
                onClick={() => setEditingMaterial(null)}
                className="p-1 text-neutral-500 hover:text-neutral-950 dark:hover:text-white"
                aria-label="Close edit dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={180}
                  value={editTitle}
                  onChange={(e) => {
                    setEditTitle(e.target.value);
                    if (editError) setEditError('');
                  }}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                />
              </div>

              {(editingMaterial.type === 'link' || editingMaterial.type === 'youtube') && (
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Resource URL
                  </label>
                  <input
                    type="url"
                    required
                    value={editUrl}
                    onChange={(e) => {
                      setEditUrl(e.target.value);
                      setEditError('');
                    }}
                    className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Subject
                  </label>
                  <select
                    value={editSubjectId}
                    onChange={(e) => {
                      setEditSubjectId(e.target.value);
                      setEditChapterId('');
                      setEditTopicId('');
                    }}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                  >
                    <option value="">Unassigned</option>
                    {subjectRecords.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Chapter
                  </label>
                  <select
                    value={editChapterId}
                    onChange={(e) => {
                      setEditChapterId(e.target.value);
                      setEditTopicId('');
                    }}
                    disabled={!editSubjectId}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md disabled:opacity-50"
                  >
                    <option value="">None</option>
                    {chapters
                      .filter((c) => c.subjectId === editSubjectId)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.chapterNumber !== undefined ? `Ch ${c.chapterNumber} · ` : ''}
                          {c.title}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {editChapterId && (
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Topic
                  </label>
                  <select
                    value={editTopicId}
                    onChange={(e) => setEditTopicId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                  >
                    <option value="">None</option>
                    {topics
                      .filter((t) => t.chapterId === editChapterId)
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Description
                </label>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md resize-none"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editPinned}
                  onChange={(e) => setEditPinned(e.target.checked)}
                  className="accent-neutral-950 dark:accent-white"
                />
                <span>Pinned</span>
              </label>

              {editError && (
                <div className="p-3 text-xs border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 rounded-md">
                  {editError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingMaterial(null)}
                  className="px-4 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        title={confirmDelete ? `Delete "${confirmDelete.title}"?` : 'Delete study material?'}
        description={
          confirmDelete?.storagePath
            ? 'This permanently removes this study material and deletes the uploaded file from cloud storage.'
            : 'This permanently removes this saved resource from your Study Materials library.'
        }
        confirmLabel="Delete Material"
        tone="destructive"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (!confirmDelete) return;
          const idToDel = confirmDelete.id;
          const title = confirmDelete.title;
          deleteStudyMaterial(idToDel);
          if (previewMaterial?.id === idToDel) {
            setPreviewMaterial(null);
          }
          setConfirmDelete(null);
          showToast({ title: 'Study material deleted', description: title });
        }}
      />
    </div>
  );
};
