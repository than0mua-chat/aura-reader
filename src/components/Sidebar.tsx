import React, { useState } from 'react';
import { Search, Volume2, Trash2, Download, Upload, ExternalLink, Settings, BookOpen, GraduationCap, Moon, Sun, ChevronLeft, ChevronRight } from 'lucide-react';

export interface SavedNote {
  id: string;
  word: string;
  translation: string;
  note: string;
  context: string;
  pageIndex: number;
  pdfName: string;
  timestamp: number;
  rects: { left: number; top: number; width: number; height: number }[];
  color?: string;
}

interface SidebarProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  notes: SavedNote[];
  pdfName: string;
  onDeleteNote: (id: string) => void;
  onNavigateToPage: (pageIndex: number) => void;
  translationEngine: string;
  setTranslationEngine: (engine: string) => void;
  geminiApiKey: string;
  setGeminiApiKey: (key: string) => void;
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  onImportNotes: (imported: SavedNote[]) => void;
  onClearAllNotes: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onToggleOpen,
  notes,
  pdfName,
  onDeleteNote,
  onNavigateToPage,
  translationEngine,
  setTranslationEngine,
  geminiApiKey,
  setGeminiApiKey,
  theme,
  setTheme,
  onImportNotes,
  onClearAllNotes
}) => {
  const [activeTab, setActiveTab] = useState<'list' | 'flashcards' | 'settings'>('list');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Flashcard states
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  // Filter notes based on current PDF name and search query
  const currentPdfNotes = notes.filter(note => note.pdfName === pdfName);
  const filteredNotes = currentPdfNotes.filter(note => 
    note.word.toLowerCase().includes(searchQuery.toLowerCase()) || 
    note.translation.toLowerCase().includes(searchQuery.toLowerCase()) ||
    note.note.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handlePronounce = (e: React.MouseEvent, text: string) => {
    e.stopPropagation();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleExportJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(currentPdfNotes, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `${pdfName.replace(/\.pdf$/i, '')}_notes.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleExportAnkiCSV = () => {
    if (currentPdfNotes.length === 0) return;
    
    // Header standard for CSV
    let csvContent = "Front,Back\n";
    
    currentPdfNotes.forEach(item => {
      // Escape double quotes by doubling them
      const cleanWord = item.word.replace(/"/g, '""');
      const cleanContext = item.context ? `<br><br><i>Context: ${item.context.replace(/"/g, '""')}</i>` : '';
      const front = `"${cleanWord}${cleanContext}"`;
      
      const cleanTranslation = item.translation.replace(/"/g, '""');
      const cleanNote = item.note ? `<br><br><b>Note:</b> ${item.note.replace(/"/g, '""')}` : '';
      const back = `"${cleanTranslation}${cleanNote}"`;
      
      csvContent += `${front},${back}\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${pdfName.replace(/\.pdf$/i, '')}_anki_deck.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    if (e.target.files && e.target.files[0]) {
      fileReader.readAsText(e.target.files[0], "UTF-8");
      fileReader.onload = (event) => {
        try {
          const imported = JSON.parse(event.target?.result as string);
          if (Array.isArray(imported)) {
            // Basic validation
            const isValid = imported.every(item => item.word && item.translation);
            if (isValid) {
              onImportNotes(imported);
              alert(`Nhập thành công ${imported.length} từ ghi chú!`);
            } else {
              alert("Định dạng file không đúng cấu trúc ghi chú.");
            }
          }
        } catch (error) {
          alert("Lỗi khi đọc file. Vui lòng kiểm tra lại file JSON.");
        }
      };
    }
  };

  // Flashcards navigation
  const handleNextCard = () => {
    setIsFlipped(false);
    setTimeout(() => {
      setCurrentCardIndex((prev) => (prev + 1) % filteredNotes.length);
    }, 150);
  };

  const handlePrevCard = () => {
    setIsFlipped(false);
    setTimeout(() => {
      setCurrentCardIndex((prev) => (prev - 1 + filteredNotes.length) % filteredNotes.length);
    }, 150);
  };

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  return (
    <aside className={`app-sidebar ${isOpen ? 'active' : 'collapsed'}`}>
      {/* Sidebar toggle button inside the sidebar container */}
      <button 
        className="sidebar-toggle-btn"
        onClick={onToggleOpen}
        title={isOpen ? "Thu nhỏ Sidebar" : "Mở rộng Sidebar"}
      >
        {isOpen ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
      </button>

      <div className="sidebar-header">
        <h2 className="sidebar-title">Ghi Chú Học Tập</h2>
        <button className="theme-toggle" onClick={toggleTheme} title="Đổi giao diện">
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>

      {pdfName ? (
        <>
          <div className="sidebar-tabs">
            <button 
              className={`sidebar-tab ${activeTab === 'list' ? 'active' : ''}`}
              onClick={() => setActiveTab('list')}
            >
              <BookOpen size={14} style={{ marginRight: '6px', display: 'inline' }} />
              Từ vựng ({filteredNotes.length})
            </button>
            <button 
              className={`sidebar-tab ${activeTab === 'flashcards' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('flashcards');
                setIsFlipped(false);
                setCurrentCardIndex(0);
              }}
              disabled={filteredNotes.length === 0}
            >
              <GraduationCap size={14} style={{ marginRight: '6px', display: 'inline' }} />
              Flashcard
            </button>
            <button 
              className={`sidebar-tab ${activeTab === 'settings' ? 'active' : ''}`}
              onClick={() => setActiveTab('settings')}
            >
              <Settings size={14} style={{ marginRight: '6px', display: 'inline' }} />
              Cài đặt
            </button>
          </div>

          <div className="sidebar-content">
            {activeTab === 'list' && (
              <>
                <div className="vocab-search-bar">
                  <Search size={16} className="vocab-search-icon" />
                  <input
                    type="text"
                    placeholder="Tìm kiếm từ vựng đã lưu..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                {filteredNotes.length === 0 ? (
                  <div style={{ textAlign: 'center', color: 'var(--text-secondary)', marginTop: '40px', fontSize: '0.9rem' }}>
                    Chưa có từ vựng nào được lưu hoặc không tìm thấy kết quả. Bôi đen từ trên PDF để lưu từ đầu tiên!
                  </div>
                ) : (
                  <div className="vocab-list">
                    {filteredNotes.map((note) => (
                      <div 
                        key={note.id} 
                        className="vocab-card"
                        onClick={() => onNavigateToPage(note.pageIndex)}
                        title="Click để cuộn đến trang chứa từ này"
                      >
                        <div className="vocab-card-header">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div 
                              style={{
                                width: '8px',
                                height: '8px',
                                borderRadius: '50%',
                                backgroundColor: 
                                  note.color === 'green' ? '#22c55e' :
                                  note.color === 'blue' ? '#3b82f6' :
                                  note.color === 'pink' ? '#ec4899' :
                                  '#eab308' // default yellow
                              }}
                            />
                            <div className="vocab-word">{note.word}</div>
                          </div>
                          <div className="vocab-actions" onClick={(e) => e.stopPropagation()}>
                            <button 
                              className="btn-icon" 
                              onClick={(e) => handlePronounce(e, note.word)}
                              title="Nghe phát âm"
                            >
                              <Volume2 size={14} />
                            </button>
                            <button 
                              className="btn-icon" 
                              style={{ color: 'var(--danger)' }}
                              onClick={() => onDeleteNote(note.id)}
                              title="Xóa ghi chú"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                        <div className="vocab-translation">{note.translation}</div>
                        {note.note && <div className="vocab-note">{note.note}</div>}
                        <div className="vocab-meta">
                          <span>Trang {note.pageIndex + 1}</span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                            Cuộn tới <ExternalLink size={10} />
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {activeTab === 'flashcards' && filteredNotes.length > 0 && (
              <div className="flashcard-container">
                <div className="flashcard-stats">
                  Thẻ {currentCardIndex + 1} / {filteredNotes.length}
                </div>

                <div 
                  className={`flashcard-box ${isFlipped ? 'flipped' : ''}`}
                  onClick={() => setIsFlipped(!isFlipped)}
                >
                  <div className="flashcard-inner">
                    <div className="flashcard-front">
                      <div className="flashcard-word">{filteredNotes[currentCardIndex].word}</div>
                      <button 
                        className="btn-icon" 
                        onClick={(e) => handlePronounce(e, filteredNotes[currentCardIndex].word)}
                        title="Nghe phát âm"
                      >
                        <Volume2 size={18} />
                      </button>
                      {filteredNotes[currentCardIndex].context && (
                        <div className="flashcard-cue" style={{ marginTop: '16px', fontStyle: 'italic', fontSize: '0.8rem' }}>
                          "Context: ... {filteredNotes[currentCardIndex].context.replace(new RegExp(filteredNotes[currentCardIndex].word, 'gi'), '_____')} ..."
                        </div>
                      )}
                      <div style={{ marginTop: '20px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        Nhấn để xem nghĩa
                      </div>
                    </div>
                    <div className="flashcard-back">
                      <div className="flashcard-translation">{filteredNotes[currentCardIndex].translation}</div>
                      {filteredNotes[currentCardIndex].note && (
                        <div className="flashcard-note">
                          Note: {filteredNotes[currentCardIndex].note}
                        </div>
                      )}
                      {filteredNotes[currentCardIndex].context && (
                        <div style={{ marginTop: '12px', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                          "{filteredNotes[currentCardIndex].context}"
                        </div>
                      )}
                      <div style={{ marginTop: '20px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        Nhấn để xem lại từ tiếng Anh
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flashcard-nav">
                  <button className="btn-secondary" onClick={handlePrevCard}>Trước</button>
                  <button className="btn-primary" onClick={handleNextCard}>Tiếp theo</button>
                </div>
              </div>
            )}

            {activeTab === 'settings' && (
              <div className="settings-section">
                <div className="setting-group">
                  <label htmlFor="translation-engine">Công cụ dịch</label>
                  <select
                    id="translation-engine"
                    value={translationEngine}
                    onChange={(e) => setTranslationEngine(e.target.value)}
                  >
                    <option value="google-free">Google Translate (Miễn phí)</option>
                    <option value="mymemory">MyMemory API (Miễn phí)</option>
                    <option value="gemini">Gemini API (Cần điền API Key)</option>
                  </select>
                </div>

                {translationEngine === 'gemini' && (
                  <div className="setting-group">
                    <label htmlFor="gemini-key">Gemini API Key</label>
                    <input
                      id="gemini-key"
                      type="password"
                      placeholder="AIzaSy..."
                      value={geminiApiKey}
                      onChange={(e) => setGeminiApiKey(e.target.value)}
                    />
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                      Key được lưu cục bộ ở trình duyệt của bạn, không bị chia sẻ.
                    </span>
                  </div>
                )}

                <div style={{ borderTop: '1px solid var(--border-color)', margin: '10px 0' }}></div>

                <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Sao lưu & Xuất bản
                </label>
                
                <div className="import-export-actions">
                  <button className="btn-secondary" onClick={handleExportJSON} title="Lưu trữ dạng JSON để Import lại sau">
                    <Download size={14} style={{ marginRight: '4px' }} /> JSON
                  </button>
                  <button className="btn-primary" onClick={handleExportAnkiCSV} title="Xuất CSV để import vào Anki">
                    <Download size={14} style={{ marginRight: '4px' }} /> Anki CSV
                  </button>
                </div>

                <div style={{ marginTop: '10px' }}>
                  <label 
                    className="btn-secondary" 
                    style={{ width: '100%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  >
                    <Upload size={14} /> Nhập file JSON ghi chú
                    <input
                      type="file"
                      accept=".json"
                      onChange={handleImportJSON}
                      style={{ display: 'none' }}
                    />
                  </label>
                </div>

                <div style={{ marginTop: '20px' }}>
                  <button 
                    className="btn-secondary" 
                    style={{ width: '100%', color: 'var(--danger)', borderColor: 'rgba(239, 68, 68, 0.2)' }}
                    onClick={() => {
                      if (window.confirm("Bạn có chắc chắn muốn xóa toàn bộ ghi chú của tài liệu này?")) {
                        onClearAllNotes();
                      }
                    }}
                  >
                    Xóa tất cả ghi chú
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      ) : (
        <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-secondary)' }}>
          Vui lòng tải file PDF lên để sử dụng các công cụ học tập.
        </div>
      )}
    </aside>
  );
};
