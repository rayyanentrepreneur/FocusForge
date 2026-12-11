import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { SubjectRecord } from '../../types';

interface SubjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjectToEdit?: SubjectRecord | null;
  onCreated?: (subject: SubjectRecord) => void;
}

export const SubjectModal: React.FC<SubjectModalProps> = ({
  isOpen,
  onClose,
  subjectToEdit,
  onCreated,
}) => {
  const { addSubjectRecord, updateSubjectRecord, subjectRecords } = useApp();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (subjectToEdit) {
      setName(subjectToEdit.name);
      setCode(subjectToEdit.code || '');
      setTeacherName(subjectToEdit.teacherName || '');
      setDescription(subjectToEdit.description || '');
    } else {
      setName('');
      setCode('');
      setTeacherName('');
      setDescription('');
    }
    setError('');
  }, [isOpen, subjectToEdit]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Subject name is required.');
      return;
    }

    const duplicate = subjectRecords.some(
      (s) =>
        s.name.trim().toLowerCase() === cleanName.toLowerCase() &&
        s.id !== subjectToEdit?.id
    );
    if (duplicate) {
      setError('A subject with this name already exists.');
      return;
    }

    if (subjectToEdit) {
      updateSubjectRecord({
        ...subjectToEdit,
        name: cleanName,
        code: code.trim() || undefined,
        teacherName: teacherName.trim() || undefined,
        description: description.trim() || undefined,
      });
      showToast({ title: 'Subject updated', description: cleanName, variant: 'success' });
    } else {
      const created = addSubjectRecord({
        name: cleanName,
        code: code.trim() || undefined,
        teacherName: teacherName.trim() || undefined,
        description: description.trim() || undefined,
      });
      onCreated?.(created);
      showToast({ title: 'Subject created', description: cleanName, variant: 'success' });
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="subject-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-lg bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 shadow-xl overflow-hidden animate-ff-modal"
      >
        <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <h2 id="subject-modal-title" className="text-sm font-semibold text-neutral-950 dark:text-white">
            {subjectToEdit ? 'Edit Subject' : 'Create Subject'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-neutral-500 hover:text-neutral-950 dark:hover:text-white rounded-md"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-md border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs text-neutral-900 dark:text-neutral-100">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
              Subject Name <span className="text-neutral-400">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g., Data Structures & Algorithms"
              maxLength={80}
              autoFocus
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                Subject Code <span className="text-neutral-400">(optional)</span>
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g., CS 301"
                maxLength={24}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                Teacher / Instructor <span className="text-neutral-400">(optional)</span>
              </label>
              <input
                type="text"
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                placeholder="e.g., Prof. A. Mehta"
                maxLength={80}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
              Description <span className="text-neutral-400">(optional)</span>
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="Course scope, textbook notes, or grading focus..."
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300 resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900 min-h-[42px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md hover:bg-neutral-800 dark:hover:bg-neutral-200 min-h-[42px]"
            >
              {subjectToEdit ? 'Save Changes' : 'Create Subject'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
