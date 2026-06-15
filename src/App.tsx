import React, { useState, useEffect } from 'react';
import { BookOpen, FileText, Menu, X } from 'lucide-react';
import { PDFViewer } from './components/PDFViewer';
import { Sidebar } from './components/Sidebar';
import type { SavedNote } from './components/Sidebar';
import { TranslationTooltip } from './components/TranslationTooltip';

// Base64 of a valid 1-page sample English PDF
const SAMPLE_PDF_BASE64 = 
  "JVBERi0xLjQKJcFSnaerCjEgMCBvYmoKPDwKL1R5cGUgL0NhdGFsb2cKL1BhZ2VzIDIgMCBSCj4+CmVuZG9iagoyIDAgb2JqCjw8Ci9UeXBlIC9QYWdlcwovS2lkcyBbMyAwIFJdCi9Db3VudCAxCj4+CmVuZG9iajozIDAgb2JqCjw8Ci9UeXBlIC9QYWdlCi9QYXJlbnQgMiAwIFIKL01lZGlhQm94IFswIDAgNTk1IDg0Ml0KL1Jlc291cmNlcyA8PAovRm9udCA8PAovRjEgNCAwIFIKPj4KPj4KL0NvbnRlbnRzIDUgMCBSCj4+CmVuZG9iajo0IDAgb2JqCjw8Ci9UeXBlIC9Gb250Ci9TdWJ0eXBlIC9UeXBlMQovQmFzZUZvbnQgL0hlbHZldGljYQovRW5jb2RpbmcgL01hY1JvbWFuRW5jb2RpbmcKPj4KZW5kb2JqCjUgMCBvYmoKPDwKL0xlbmd0aCAzMDUKPj4Kc3RyZWFtCkJUCi9GMSAxNCBUZgoyMCAwIDAgMjAgNDAgNzUwIFRkCihBdXJhIFJlYWRlciAtIFNhbXBsZSBFbmdsaXNoIERvY3VtZW50KSBUagowIC00MCBUZAovRjEgMTIgVGYKKFdlbGNvbWUhIFRoaXMgaXMgYSBzYW1wbGUgUERGIHRvIGRlbW9uc3RyYXRlIEF1cmEgUmVhZGVyJ3MgZmVhdHVyZXMuKSBUagowIC0yNSBUZAooRG8geW91IGtub3cgdGhlIG1lYW5pbmcgb2YgJ3JlZHVuZGFudCcsICdyZXNpbGllbnQnLCBvciAnZXhhZ2dlcmF0ZSc/KSBUagowIC0yMCBUZAooVHJ5IHRvIGhpZ2hsaWdodCAoYm9pIGRlbikgYW55IHdvcmQgaW4gdGhpcyBwYXJhZ3JhcGggdG8gdHJhbnNsYXRlIGl0LikgVGoKMCAtMjAgVGQKKFlvdSBjYW4gYWRkIGEgY3VzdG9tIG5vdGUsIGhlYXIgaXRzIHByb251bmNpYXRpb24sIGFuZCBzYXZlIGl0LikgVGoKMCAtMjAgVGQKKEhvdmVyIHlvdXIgbW91c2Ugb3ZlciBhbnkgc2F2ZWQgd29yZCB0byBzZWUgdGhlIHRvb2x0aXAgbm90ZXMgaW5zdGFudGx5LikgVGoKRVQKZW5kc3RyZWFtCmVuZG9iagp4cmVmCjAgNgowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMTUgMDAwMDAgbiAKMDAwMDAwMDA2MCAwMDAwMCBuIAowMDAwMDAwMTExIDAwMDAwIG4gCjAwMDAwMDAyNDQgMDAwMDAgbiAKMDAwMDAwMDM0NiAwwMDAwIG4gCnRyYWlsZXIKPDwKL1NpemUgNgovUm9vdCAxIDAgUgo+PgpzdGFydHhyZWYKNzAyCiUlRU9GCg==";

export default function App() {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfName, setPdfName] = useState<string>('');
  const [scale, setScale] = useState<number>(1.0);
  const [notes, setNotes] = useState<SavedNote[]>([]);
  
  // Selection states
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [sentenceContext, setSentenceContext] = useState<string>('');
  const [tooltipPosition, setTooltipPosition] = useState<{ x: number; y: number; startX?: number } | null>(null);
  const [activeHighlightRects, setActiveHighlightRects] = useState<any[]>([]);
  const [selectionPageIndex, setSelectionPageIndex] = useState<number>(0);

  // Hover states for saved tooltips
  const [hoveredNote, setHoveredNote] = useState<SavedNote | null>(null);
  const [hoverPosition, setHoverPosition] = useState<{ x: number; y: number } | null>(null);

  // Settings
  const [translationEngine, setTranslationEngine] = useState<string>('google-free');
  const [geminiApiKey, setGeminiApiKey] = useState<string>('');
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [currentPageIndex, setCurrentPageIndex] = useState<number>(0);

  // Load theme and saved notes on startup
  useEffect(() => {
    const savedTheme = localStorage.getItem('aura_reader_theme') as 'light' | 'dark';
    if (savedTheme) {
      setTheme(savedTheme);
      document.documentElement.setAttribute('data-theme', savedTheme);
    } else {
      document.documentElement.setAttribute('data-theme', 'dark');
    }

    const savedNotes = localStorage.getItem('aura_reader_notes');
    if (savedNotes) {
      setNotes(JSON.parse(savedNotes));
    }

    const savedEngine = localStorage.getItem('aura_reader_engine');
    if (savedEngine) setTranslationEngine(savedEngine);

    const savedGeminiKey = localStorage.getItem('aura_reader_gemini_key');
    if (savedGeminiKey) setGeminiApiKey(savedGeminiKey);

    // Auto-load sample PDF
    loadSamplePDF();
  }, []);

  // Sync theme
  useEffect(() => {
    localStorage.setItem('aura_reader_theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Sync settings
  useEffect(() => {
    localStorage.setItem('aura_reader_engine', translationEngine);
  }, [translationEngine]);

  useEffect(() => {
    localStorage.setItem('aura_reader_gemini_key', geminiApiKey);
  }, [geminiApiKey]);

  // Load sample PDF
  const loadSamplePDF = () => {
    try {
      const binary = atob(SAMPLE_PDF_BASE64);
      const array = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        array[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([array], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setPdfUrl(url);
      setPdfName('tai_lieu_mau_tieng_anh.pdf');
      // Reset translation popups
      setSelectedWord(null);
      setTooltipPosition(null);
    } catch (e) {
      console.error('Lỗi nạp file mẫu:', e);
    }
  };

  // Local PDF File Upload
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      
      // Revoke previous url if any to avoid memory leak
      if (pdfUrl && !pdfUrl.startsWith('blob:http') && !pdfUrl.includes('tai_lieu_mau_tieng_anh')) {
        URL.revokeObjectURL(pdfUrl);
      }

      const url = URL.createObjectURL(file);
      setPdfUrl(url);
      setPdfName(file.name);
      
      // Reset states
      setSelectedWord(null);
      setTooltipPosition(null);
      setCurrentPageIndex(0);
    }
  };

  // Handle word selection from PDFViewer text layer
  const handleSelectWord = (
    word: string, 
    context: string, 
    position: { x: number; y: number; startX?: number } | null, 
    pageIndex: number,
    rects: any[]
  ) => {
    // Only accept selections under 100 words to avoid page-wide selections
    const wordCount = word.trim().split(/\s+/).length;
    if (wordCount > 100) return;

    setSelectedWord(word);
    setSentenceContext(context);
    setTooltipPosition(position);
    setSelectionPageIndex(pageIndex);
    setActiveHighlightRects(rects);
  };

  // Save translation note
  const handleSaveNote = (translationText: string, noteText: string, contextText: string, color: string) => {
    if (!selectedWord) return;

    const newNote: SavedNote = {
      id: Math.random().toString(36).substring(2, 9),
      word: selectedWord,
      translation: translationText,
      note: noteText,
      context: contextText || sentenceContext,
      pageIndex: selectionPageIndex,
      pdfName: pdfName,
      timestamp: Date.now(),
      rects: activeHighlightRects,
      color: color
    };

    const updatedNotes = [...notes, newNote];
    setNotes(updatedNotes);
    localStorage.setItem('aura_reader_notes', JSON.stringify(updatedNotes));

    // Clear tooltip
    setSelectedWord(null);
    setTooltipPosition(null);
  };

  // Delete note
  const handleDeleteNote = (id: string) => {
    const updatedNotes = notes.filter(n => n.id !== id);
    setNotes(updatedNotes);
    localStorage.setItem('aura_reader_notes', JSON.stringify(updatedNotes));
  };

  // Import notes from file
  const handleImportNotes = (imported: SavedNote[]) => {
    // Merge without duplicates based on word & pageIndex
    const merged = [...notes];
    imported.forEach(imp => {
      const exists = merged.some(m => m.pdfName === pdfName && m.word.toLowerCase() === imp.word.toLowerCase() && m.pageIndex === imp.pageIndex);
      if (!exists) {
        merged.push({
          ...imp,
          id: imp.id || Math.random().toString(36).substring(2, 9),
          pdfName: pdfName, // force current PDF
          timestamp: imp.timestamp || Date.now()
        });
      }
    });

    setNotes(merged);
    localStorage.setItem('aura_reader_notes', JSON.stringify(merged));
  };

  // Clear notes for current PDF
  const handleClearAllNotes = () => {
    const updatedNotes = notes.filter(n => n.pdfName !== pdfName);
    setNotes(updatedNotes);
    localStorage.setItem('aura_reader_notes', JSON.stringify(updatedNotes));
  };

  // Scroll/jump to page index
  const handleNavigateToPage = (pageIndex: number) => {
    setCurrentPageIndex(pageIndex);
  };

  return (
    <div className="app-container">
      {/* Header bar */}
      <header className="app-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button 
            className="btn-icon mobile-menu-btn" 
            style={{ display: window.innerWidth <= 768 ? 'flex' : 'none' }}
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          
          <div className="logo">
            <BookOpen size={22} style={{ color: 'var(--primary)' }} />
            <span>Aura Reader</span>
          </div>
        </div>

        <div className="header-controls">
          {/* File select button */}
          <label className="btn-upload" style={{ marginTop: 0, padding: '8px 16px', fontSize: '0.8rem' }}>
            <FileText size={14} /> Chọn file PDF
            <input 
              type="file" 
              accept=".pdf" 
              onChange={handleFileChange} 
              style={{ display: 'none' }} 
            />
          </label>

          {pdfName && (
            <button 
              className="btn-secondary"
              style={{ padding: '8px 12px', fontSize: '0.8rem' }}
              onClick={loadSamplePDF}
              title="Đọc file mẫu tiếng Anh của Aura Reader"
            >
              Mở tài liệu mẫu
            </button>
          )}
        </div>
      </header>

      {/* Main app space */}
      <div className="app-workspace">
        <Sidebar
          isOpen={sidebarOpen}
          onToggleOpen={() => setSidebarOpen(!sidebarOpen)}
          notes={notes}
          pdfName={pdfName}
          onDeleteNote={handleDeleteNote}
          onNavigateToPage={handleNavigateToPage}
          translationEngine={translationEngine}
          setTranslationEngine={setTranslationEngine}
          geminiApiKey={geminiApiKey}
          setGeminiApiKey={setGeminiApiKey}
          theme={theme}
          setTheme={setTheme}
          onImportNotes={handleImportNotes}
          onClearAllNotes={handleClearAllNotes}
        />

        <PDFViewer
          pdfUrl={pdfUrl}
          pdfName={pdfName}
          scale={scale}
          setScale={setScale}
          notes={notes}
          onSelectWord={handleSelectWord}
          onHoverNote={(note, pos) => {
            setHoveredNote(note);
            setHoverPosition(pos);
          }}
          onPageChange={(idx) => setCurrentPageIndex(idx)}
          currentPageIndex={currentPageIndex}
          setCurrentPageIndex={setCurrentPageIndex}
        />
      </div>

      {/* Selected word translation popup */}
      {selectedWord && tooltipPosition && (
        <TranslationTooltip
          selectedText={selectedWord}
          sentenceContext={sentenceContext}
          position={tooltipPosition}
          onSave={handleSaveNote}
          onClose={() => {
            setSelectedWord(null);
            setTooltipPosition(null);
          }}
          translationEngine={translationEngine}
          geminiApiKey={geminiApiKey}
        />
      )}

      {/* Read-only hover note tooltip (for saved highlights) */}
      {hoveredNote && hoverPosition && (
        <div 
          className="hover-note-tooltip"
          style={{
            left: `${hoverPosition.x + 12}px`,
            top: `${hoverPosition.y + 12}px`
          }}
        >
          <div className="hover-note-word">{hoveredNote.word}</div>
          <div className="hover-note-translation">{hoveredNote.translation}</div>
          {hoveredNote.note && (
            <div className="hover-note-comment">
              <strong>Ghi chú:</strong> {hoveredNote.note}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
