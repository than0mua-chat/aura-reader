import React, { useState, useEffect, useRef } from 'react';
import { Volume2, X, Loader2 } from 'lucide-react';

interface TranslationTooltipProps {
  selectedText: string;
  sentenceContext: string;
  position: { x: number; y: number; startX?: number } | null;
  onSave: (translation: string, note: string, context: string, color: string) => void;
  onClose: () => void;
  translationEngine: string;
  geminiApiKey?: string;
}

export const TranslationTooltip: React.FC<TranslationTooltipProps> = ({
  selectedText,
  sentenceContext,
  position,
  onSave,
  onClose,
  translationEngine,
  geminiApiKey
}) => {
  const [translation, setTranslation] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedColor, setSelectedColor] = useState('yellow');
  const [error, setError] = useState<string | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  // Auto-translate on mount or selectedText change
  useEffect(() => {
    if (!selectedText.trim()) return;

    const performTranslation = async () => {
      setLoading(true);
      setError(null);
      try {
        let result = '';
        const cleanText = selectedText.trim();

        if (translationEngine === 'google-free') {
          const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=vi&dt=t&q=${encodeURIComponent(cleanText)}`;
          const response = await fetch(url);
          if (!response.ok) throw new Error('API dịch gặp sự cố. Vui lòng thử lại.');
          const data = await response.json();
          result = data[0].map((item: any) => item[0]).join('');
        } else if (translationEngine === 'mymemory') {
          const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(cleanText)}&langpair=en|vi`;
          const response = await fetch(url);
          if (!response.ok) throw new Error('API dịch gặp sự cố. Vui lòng thử lại.');
          const data = await response.json();
          result = data.responseData.translatedText;
        } else if (translationEngine === 'gemini' && geminiApiKey) {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiApiKey}`;
          
          let promptText = `Bạn là một trợ lý từ điển Anh-Việt cao cấp. Hãy dịch từ hoặc cụm từ sau sang tiếng Việt một cách ngắn gọn, chính xác: "${cleanText}".\n`;
          if (sentenceContext.trim()) {
            promptText += `Ngữ cảnh câu chứa từ/cụm từ đó: "${sentenceContext.trim()}". Hãy dựa vào ngữ cảnh này để chọn nghĩa phù hợp nhất (ví dụ: tránh dịch sai các từ đa nghĩa hoặc thuật ngữ chuyên ngành). Nếu phát hiện cụm từ gốc bị lỗi chính tả/typo (ví dụ: 'Principal' thay vì 'Principle' trong ngữ cảnh 'Principal of Security Models'), hãy ưu tiên dịch theo nghĩa đúng của ngữ cảnh học thuật và ghi chú nhẹ bên cạnh.\n`;
          }
          promptText += `Yêu cầu định dạng kết quả: Chỉ trả về nghĩa dịch ngắn gọn, súc tích, kèm theo từ loại nếu cần. Không viết lời dẫn hay giải thích dài dòng.`;

          const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{
                parts: [{
                  text: promptText
                }]
              }]
            })
          });
          if (!response.ok) throw new Error('Yêu cầu Gemini API thất bại.');
          const data = await response.json();
          result = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
        } else {
          // Fallback to Google Free
          const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=vi&dt=t&q=${encodeURIComponent(cleanText)}`;
          const response = await fetch(url);
          const data = await response.json();
          result = data[0].map((item: any) => item[0]).join('');
        }

        setTranslation(result.trim());
      } catch (err: any) {
        console.error(err);
        setError(err.message || 'Lỗi kết nối mạng.');
      } finally {
        setLoading(false);
      }
    };

    performTranslation();
  }, [selectedText, translationEngine, geminiApiKey]);

  // Click outside listener to close
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (tooltipRef.current && !tooltipRef.current.contains(event.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  const handlePronounce = (e: React.MouseEvent) => {
    e.stopPropagation();
    if ('speechSynthesis' in window) {
      // Cancel active voice first
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(selectedText);
      utterance.lang = 'en-US';
      utterance.rate = 0.85; // slightly slower for language learners
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!translation) return;
    onSave(translation, note, sentenceContext, selectedColor);
  };

  // Determine tooltip style placement
  const tooltipStyle: React.CSSProperties = {};
  if (position && window.innerWidth > 768) {
    const tooltipWidth = 270;
    const tooltipHeight = 150; // estimated max height
    const startX = position.startX !== undefined ? position.startX : position.x;

    let left = 0;
    let top = 0;

    // 1. Try placing on the right side of the selection
    if (position.x + 15 + tooltipWidth <= window.innerWidth - 10) {
      left = position.x + 15;
      top = position.y - 10;
    }
    // 2. Try placing on the left side of the selection
    else if (startX - tooltipWidth - 15 >= 10) {
      left = startX - tooltipWidth - 15;
      top = position.y - 10;
    }
    // 3. Fallback: Place above or below the selection
    else {
      left = startX + (position.x - startX) / 2 - tooltipWidth / 2;
      left = Math.max(10, Math.min(left, window.innerWidth - tooltipWidth - 10));

      if (position.y - tooltipHeight - 15 >= 10) {
        top = position.y - tooltipHeight - 15;
      } else {
        top = position.y + 25; // below the selection
      }
    }

    // Clamp top to stay within screen boundaries
    top = Math.max(10, Math.min(top, window.innerHeight - tooltipHeight - 10));

    tooltipStyle.left = `${left}px`;
    tooltipStyle.top = `${top}px`;
  }

  return (
    <div
      ref={tooltipRef}
      className="floating-translator-tooltip"
      style={tooltipStyle}
    >
      <div className="tooltip-header">
        <div className="selected-word" title={selectedText}>
          {selectedText}
        </div>
        <div style={{ display: 'flex', gap: '2px' }}>
          <button
            type="button"
            className="btn-icon"
            onClick={handlePronounce}
            title="Nghe phát âm"
            style={{ width: '28px', height: '28px' }}
          >
            <Volume2 size={14} />
          </button>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            title="Đóng"
            style={{ width: '28px', height: '28px' }}
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontSize: '0.8rem', padding: '6px 0' }}>
            <Loader2 size={14} className="animate-spin" /> Dịch thuật...
          </div>
        ) : error ? (
          <div style={{ color: 'var(--danger)', fontSize: '0.8rem' }}>{error}</div>
        ) : (
          <div className="translation-result">{translation}</div>
        )}

        <form onSubmit={handleSave} className="tooltip-compact-form">
          <input
            type="text"
            className="compact-note-input"
            placeholder="Ghi chú nhanh..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />

          <div className="tooltip-footer-row">
            <div className="compact-color-picker">
              {['yellow', 'green', 'blue', 'pink'].map((cName) => (
                <button
                  key={cName}
                  type="button"
                  onClick={() => setSelectedColor(cName)}
                  className={`color-dot ${selectedColor === cName ? 'active' : ''}`}
                  style={{
                    backgroundColor: 
                      cName === 'yellow' ? '#facc15' :
                      cName === 'green' ? '#4ade80' :
                      cName === 'blue' ? '#60a5fa' :
                      '#f472b6'
                  }}
                  title={`Tô màu ${cName}`}
                />
              ))}
            </div>

            <div className="tooltip-actions">
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={onClose}
              >
                Hủy
              </button>
              <button
                type="submit"
                className="btn-primary btn-sm"
                disabled={!translation || loading}
              >
                Lưu
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
