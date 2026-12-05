import { useState, useRef } from 'react';
import { UploadCloud, Image as ImageIcon, Trash2, AlertCircle } from 'lucide-react';
import { taskService } from '../../services/taskService';
import { extractApiError } from '../../services/api';
import { formatFileSize } from '../../utils/dateFormat';
import { useToast } from '../../context/ToastContext';
import ConfirmModal from '../modals/ConfirmModal';

const ALLOWED_EXTENSIONS = ['.png', '.jpg', '.jpeg'];
const ALLOWED_MIMES = ['image/png', 'image/jpeg', 'image/jpg'];
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const AttachmentManager = ({ taskId, attachments = [], onTaskUpdated }) => {
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const validateFile = (file) => {
    if (!file) return 'No file selected.';
    const lowerName = (file.name || '').toLowerCase();
    const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    const hasValidMime = ALLOWED_MIMES.includes((file.mimeType || file.type || '').toLowerCase());

    if (!hasValidExt || !hasValidMime) {
      return 'Unsupported file format. Only PNG, JPG, and JPEG files are allowed.';
    }
    if (file.size > MAX_SIZE_BYTES) {
      return 'File size exceeds the 5 MB maximum limit.';
    }
    return '';
  };

  const handleFileUpload = async (file) => {
    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      toast.error(validationError);
      return;
    }

    setError('');
    setUploading(true);
    setProgress(0);

    try {
      const res = await taskService.uploadAttachment(taskId, file, (evt) => {
        if (evt.total) {
          setProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      });
      toast.success('Attachment uploaded successfully');
      if (onTaskUpdated && res.data?.task) {
        onTaskUpdated(res.data.task);
      }
    } catch (err) {
      const msg = extractApiError(err, 'Failed to upload attachment');
      setError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
      setProgress(0);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await taskService.deleteAttachment(taskId, deleteTarget._id);
      toast.success('Attachment removed');
      if (onTaskUpdated && res.data?.task) {
        onTaskUpdated(res.data.task);
      }
      setDeleteTarget(null);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to remove attachment'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="rounded-2xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Attachments</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload PNG, JPG, or JPEG images (max 5 MB per file).
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
          {attachments.length} file{attachments.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
          isDragging
            ? 'border-navy-600 bg-navy-50/50'
            : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".png,.jpg,.jpeg,image/png,image/jpeg"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFileUpload(file);
          }}
          className="hidden"
          id="attachment-file-input"
        />

        <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-navy-700 shadow-xs">
          <UploadCloud className="h-5 w-5" />
        </div>
        <p className="text-sm font-medium text-slate-700">
          Drag and drop an image here, or{' '}
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="text-navy-700 font-semibold hover:underline disabled:opacity-50"
          >
            browse files
          </button>
        </p>
        <p className="mt-1 text-xs text-slate-400">PNG, JPG, JPEG up to 5 MB</p>

        {uploading && (
          <div className="mt-4 max-w-xs mx-auto space-y-1.5">
            <div className="flex justify-between text-xs font-medium text-navy-700">
              <span>Uploading...</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-navy-700 transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Attachments List */}
      {attachments.length === 0 ? (
        <p className="text-sm text-slate-400 text-center py-2">
          No image attachments uploaded to this task yet.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
          {attachments.map((att) => (
            <li
              key={att._id}
              className="flex items-center justify-between gap-3 p-3 bg-white hover:bg-slate-50 transition-colors"
            >
              <a
                href={att.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 min-w-0 flex-1 group"
              >
                <div className="h-10 w-10 rounded-lg border border-slate-200 bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                  <img
                    src={att.url}
                    alt={att.originalName}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      const fallback = e.currentTarget.nextElementSibling;
                      if (fallback) fallback.classList.remove('hidden');
                    }}
                  />
                  <ImageIcon className="h-4 w-4 text-slate-400 hidden" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800 group-hover:text-navy-700 truncate">
                    {att.originalName}
                  </p>
                  <p className="text-xs text-slate-400">{formatFileSize(att.size)}</p>
                </div>
              </a>

              <button
                type="button"
                onClick={() => setDeleteTarget(att)}
                className="rounded-lg p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                title="Remove attachment"
                aria-label={`Remove ${att.originalName}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Attachment"
        message={`Are you sure you want to permanently remove "${deleteTarget?.originalName}"?`}
        confirmText="Delete"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default AttachmentManager;

