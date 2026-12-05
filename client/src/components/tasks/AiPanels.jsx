import { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  FileText,
  Send,
  Upload,
  Trash2,
  BookOpen,
  AlertCircle,
  Loader2,
  Info,
} from 'lucide-react';
import { aiService } from '../../services/aiService';
import { extractApiError } from '../../services/api';
import { formatFileSize, formatDateTime } from '../../utils/dateFormat';
import { useToast } from '../../context/ToastContext';

const DOC_EXTENSIONS = ['.pdf', '.docx', '.txt', '.md'];

const AiPanels = ({ task, onTaskUpdated }) => {
  const toast = useToast();
  const docInputRef = useRef(null);

  // AI Summary state
  const [summaryData, setSummaryData] = useState(
    task?.aiSummary?.text
      ? {
          summary: task.aiSummary.text,
          provider: task.aiSummary.provider,
          isFallback: task.aiSummary.isFallback,
          generatedAt: task.aiSummary.generatedAt,
          notice: task.aiSummary.isFallback
            ? 'Local extractive summary generated because AI_API_KEY is not configured.'
            : null,
        }
      : null
  );
  const [summarizing, setSummarizing] = useState(false);
  const [summaryError, setSummaryError] = useState('');

  // Document upload & Q&A state
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docError, setDocError] = useState('');
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [qaError, setQaError] = useState('');
  const [qaResult, setQaResult] = useState(null);

  useEffect(() => {
    setSummaryData(
      task?.aiSummary?.text
        ? {
            summary: task.aiSummary.text,
            provider: task.aiSummary.provider,
            isFallback: task.aiSummary.isFallback,
            generatedAt: task.aiSummary.generatedAt,
            notice: task.aiSummary.isFallback
              ? 'Local extractive summary generated because AI_API_KEY is not configured.'
              : null,
          }
        : null
    );
    setSummaryError('');
    setDocError('');
    setQuestion('');
    setQaError('');
    setQaResult(null);
  }, [task?._id, task?.aiSummary?.text, task?.aiSummary?.provider, task?.aiSummary?.isFallback, task?.aiSummary?.generatedAt]);

  const handleSummarize = async () => {
    setSummarizing(true);
    setSummaryError('');
    try {
      const res = await aiService.summarizeTask(task._id);
      setSummaryData(res.data);
      toast.success('Summary generated');
    } catch (err) {
      const msg = extractApiError(err, 'Failed to generate task summary');
      setSummaryError(msg);
      toast.error(msg);
    } finally {
      setSummarizing(false);
    }
  };

  const handleDocumentUpload = async (file) => {
    if (!file) return;
    const lowerName = (file.name || '').toLowerCase();
    if (!DOC_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
      const msg = 'Unsupported document format. Please upload PDF, DOCX, TXT, or MD.';
      setDocError(msg);
      toast.error(msg);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      const msg = 'Document size exceeds the 10 MB limit.';
      setDocError(msg);
      toast.error(msg);
      return;
    }

    setDocError('');
    setUploadingDoc(true);
    try {
      const res = await aiService.uploadDocument(task._id, file);
      toast.success('Document uploaded and indexed for Q&A');
      if (onTaskUpdated && res.data?.task) {
        onTaskUpdated(res.data.task);
      }
    } catch (err) {
      const msg = extractApiError(err, 'Failed to upload document');
      setDocError(msg);
      toast.error(msg);
    } finally {
      setUploadingDoc(false);
      if (docInputRef.current) {
        docInputRef.current.value = '';
      }
    }
  };

  const handleDeleteDocument = async (documentId) => {
    try {
      const res = await aiService.deleteDocument(task._id, documentId);
      toast.success('Document removed');
      if (onTaskUpdated && res.data?.task) {
        onTaskUpdated(res.data.task);
      }
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to remove document'));
    }
  };

  const handleAsk = async (e) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (trimmed.length < 2) {
      setQaError('Please enter a question (at least 2 characters).');
      return;
    }

    setQaError('');
    setAsking(true);
    try {
      const res = await aiService.askDocuments(task._id, trimmed);
      setQaResult(res.data);
    } catch (err) {
      const msg = extractApiError(err, 'Failed to answer question');
      setQaError(msg);
      toast.error(msg);
    } finally {
      setAsking(false);
    }
  };

  const documents = task?.documents || [];

  return (
    <div className="space-y-6">
      {/* A. AI Summary Card */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-50 text-navy-700">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">AI Summary</h2>
              <p className="text-xs text-slate-500">
                Concise overview of task details and linked documents.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSummarize}
            disabled={summarizing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-navy-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800 transition-colors disabled:opacity-60 shrink-0"
          >
            {summarizing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Summarising...
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                Summarise
              </>
            )}
          </button>
        </div>

        {summaryError && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{summaryError}</span>
          </div>
        )}

        {summaryData?.summary ? (
          <div className="space-y-3">
            {summaryData.isFallback && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                <Info className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  {summaryData.notice ||
                    'Local extractive summary fallback (AI_API_KEY not configured).'}
                </span>
              </div>
            )}

            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 text-sm text-slate-700 whitespace-pre-line leading-relaxed">
              {summaryData.summary}
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Provider: {summaryData.provider}</span>
              {summaryData.generatedAt && (
                <span>Generated: {formatDateTime(summaryData.generatedAt)}</span>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center text-sm text-slate-500">
            Click <span className="font-medium text-slate-700">Summarise</span> to generate a concise summary for this task.
          </div>
        )}
      </div>

      {/* B. Ask Your Documents Card */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-50 text-navy-700">
              <BookOpen className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Ask Your Documents</h2>
              <p className="text-xs text-slate-500">
                Upload PDF, DOCX, TXT, or MD files and ask grounded questions.
              </p>
            </div>
          </div>

          <input
            ref={docInputRef}
            type="file"
            accept=".pdf,.docx,.txt,.md"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleDocumentUpload(file);
            }}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploadingDoc}
            onClick={() => docInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-60 shrink-0"
          >
            {uploadingDoc ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Indexing...
              </>
            ) : (
              <>
                <Upload className="h-3.5 w-3.5" />
                Upload Doc
              </>
            )}
          </button>
        </div>

        {docError && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{docError}</span>
          </div>
        )}

        {/* Indexed Documents List */}
        {documents.length > 0 ? (
          <ul className="space-y-2">
            {documents.map((doc) => (
              <li
                key={doc._id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="h-4 w-4 text-navy-700 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-800 truncate">
                      {doc.originalName}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {formatFileSize(doc.size)} &bull;{' '}
                      {doc.hasExtractedText ? `${doc.textLength} chars indexed` : 'No text extracted'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteDocument(doc._id)}
                  className="p-1 text-slate-400 hover:text-red-600 rounded-md"
                  title="Remove document"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-3.5 text-xs text-slate-500 text-center">
            No queryable documents attached yet. Upload a PDF, DOCX, TXT, or MD file to enable document Q&amp;A.
          </div>
        )}

        {/* Question Form */}
        <form onSubmit={handleAsk} className="flex gap-2">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a question about the uploaded documents..."
            className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-600 focus:outline-none focus:ring-2 focus:ring-navy-600/20"
          />
          <button
            type="submit"
            disabled={asking}
            className="inline-flex items-center gap-1.5 rounded-xl bg-navy-700 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 transition-colors disabled:opacity-60 shrink-0"
          >
            {asking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Ask
          </button>
        </form>

        {qaError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {qaError}
          </div>
        )}

        {qaResult && (
          <div className="space-y-3 pt-1">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wide">
                <span>Answer</span>
                {qaResult.isFallback && (
                  <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-medium normal-case">
                    Local Retrieval Fallback
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                {qaResult.answer}
              </p>
            </div>

            {/* Source Citations */}
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Source Citations
              </h3>
              {qaResult.sources && qaResult.sources.length > 0 ? (
                <ul className="space-y-2">
                  {qaResult.sources.map((src, idx) => (
                    <li key={`${src.documentName}-${idx}`} className="text-xs">
                      <span className="font-semibold text-navy-700">{src.documentName}</span>
                      {src.excerpt && (
                        <p className="mt-0.5 text-slate-500 italic line-clamp-2">
                          &ldquo;{src.excerpt}&rdquo;
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-400">
                  No matching document sources cited.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AiPanels;

