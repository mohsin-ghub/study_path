import React, { useState, useRef } from 'react';

interface UploadFormProps {
  onGenerate: (syllabusText: string, daysLeft: number, hoursPerDay: number) => void;
  onImageUpload: (file: File) => Promise<string>;
  loading: boolean;
}

const UploadForm: React.FC<UploadFormProps> = ({ onGenerate, onImageUpload, loading }) => {
  const [syllabusText, setSyllabusText] = useState('');
  const [daysLeft, setDaysLeft] = useState(7);
  const [hoursPerDay, setHoursPerDay] = useState(3);
  const [dragActive, setDragActive] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [imageFileName, setImageFileName] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleImageFile = async (file: File) => {
    if (imageUploading) return;
    if (file.size > 5242880 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      alert('Please upload an image file (PNG, JPG or WebP up to 5 MB)');
      return;
    }
    setImageUploading(true);
    setImageFileName('');
    try {
      const text = await onImageUpload(file);
      setImageFileName(file.name);
      setSyllabusText((prev) => (prev ? prev + '\n\n' + text : text));
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setImageUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files[0]) {
      handleImageFile(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!syllabusText.trim()) {
      alert('Please enter or upload your syllabus text.');
      return;
    }
    onGenerate(syllabusText, daysLeft, hoursPerDay);
  };

  return (
    <form onSubmit={handleSubmit} className="animate-fade-in space-y-6">
      {/* ── Syllabus Text ─────────────────────────────────────────── */}
      <div>
        <label htmlFor="syllabus-text" className="block text-sm font-semibold text-brand-300 mb-2">
          📄 Syllabus Content
        </label>
        <textarea
          id="syllabus-text"
          maxLength={30000} rows={8}
          value={syllabusText}
          onChange={(e) => setSyllabusText(e.target.value)}
          placeholder={`Paste your syllabus here…\n\nExample:\nUnit 1: Introduction to Physics\n- Motion and Forces\n- Newton's Laws\n\nUnit 2: Thermodynamics\n- Heat Transfer\n- Entropy`}
          className="w-full rounded-xl glass px-4 py-3 text-sm text-surface-50 placeholder-surface-200/40
                     focus:outline-none focus:ring-2 focus:ring-brand-500/50 transition-all resize-y"
        />
      </div>

      {/* ── Image Upload ──────────────────────────────────────────── */}
      <div>
        <label className="block text-sm font-semibold text-brand-300 mb-2">
          🖼️ Or Upload Syllabus Image (OCR)
        </label>
        <div
          onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          onClick={() => fileRef.current?.click()}
          className={`relative cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-all
            ${dragActive
              ? 'border-brand-400 bg-brand-500/10 scale-[1.01]'
              : 'border-surface-200/20 hover:border-brand-500/40 hover:bg-brand-500/5'
            }`}
        >
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handleImageFile(e.target.files[0])}
          />
          {imageUploading ? (
            <div className="flex items-center justify-center gap-2 text-brand-300">
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Processing {imageFileName}…
            </div>
          ) : (
            <div className="text-surface-200/60 text-sm">
              <span className="text-brand-400 font-medium">Click to browse</span> or drag &amp; drop an image here
              {imageFileName && (
                <p className="mt-1 text-green-400 text-xs">✓ Extracted text from {imageFileName}</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Time Inputs ───────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="days-left" className="block text-sm font-semibold text-brand-300 mb-2">
            📅 Days Until Exam
          </label>
          <input
            id="days-left"
            type="number"
            min={1}
            max={365}
            value={daysLeft}
            onChange={(e) => setDaysLeft(Number(e.target.value))}
            className="w-full rounded-xl glass px-4 py-3 text-sm text-surface-50
                       focus:outline-none focus:ring-2 focus:ring-brand-500/50 transition-all"
          />
        </div>
        <div>
          <label htmlFor="hours-per-day" className="block text-sm font-semibold text-brand-300 mb-2">
            ⏰ Study Hours / Day
          </label>
          <input
            id="hours-per-day"
            type="number"
            min={0.5}
            max={24}
            step={0.5}
            value={hoursPerDay}
            onChange={(e) => setHoursPerDay(Number(e.target.value))}
            className="w-full rounded-xl glass px-4 py-3 text-sm text-surface-50
                       focus:outline-none focus:ring-2 focus:ring-brand-500/50 transition-all"
          />
        </div>
      </div>

      {/* ── Submit ─────────────────────────────────────────────────── */}
      <button
        id="generate-btn"
        type="submit"
        disabled={loading || imageUploading || !syllabusText.trim()}
        className="w-full rounded-xl bg-gradient-to-r from-brand-600 to-brand-500 px-6 py-3.5
                   font-semibold text-white shadow-lg shadow-brand-600/25
                   hover:shadow-brand-500/40 hover:scale-[1.01]
                   active:scale-[0.99] transition-all duration-200
                   disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100"
      >
        {loading ? (
          <span className="flex items-center justify-center gap-2">
            <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Generating Study Plan…
          </span>
        ) : (
          '🚀 Generate Study Plan'
        )}
      </button>
    </form>
  );
};

export default UploadForm;

