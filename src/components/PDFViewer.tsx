import React, { useState, useEffect, useRef } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import 'pdfjs-dist/web/pdf_viewer.css';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Maximize2, Loader2, BookOpen } from 'lucide-react';
import type { SavedNote } from './Sidebar';

// Configure the pdfjs worker
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

interface PDFViewerProps {
  pdfUrl: string | null;
  pdfName: string;
  scale: number;
  setScale: (scale: number) => void;
  notes: SavedNote[];
  onSelectWord: (word: string, context: string, position: { x: number; y: number; startX?: number } | null, pageIndex: number, rects: any[]) => void;
  onHoverNote: (note: SavedNote | null, position: { x: number; y: number } | null) => void;
  onPageChange: (pageIndex: number) => void;
  currentPageIndex: number;
  setCurrentPageIndex: (pageIndex: number) => void;
}

export const PDFViewer: React.FC<PDFViewerProps> = ({
  pdfUrl,
  pdfName,
  scale,
  setScale,
  notes,
  onSelectWord,
  onHoverNote,
  onPageChange,
  currentPageIndex,
  setCurrentPageIndex
}) => {
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [aspectRatio, setAspectRatio] = useState(0.707); // Default aspect ratio of A4 (width/height)
  
  const [viewMode, setViewMode] = useState<'scroll' | 'single' | 'double'>(() => {
    return (localStorage.getItem('aura_reader_view_mode') as any) || 'scroll';
  });
  const [readingTheme, setReadingTheme] = useState<'normal' | 'sepia' | 'dark'>(() => {
    const saved = localStorage.getItem('aura_reader_reading_theme');
    if (saved) return saved as any;
    const docTheme = document.documentElement.getAttribute('data-theme');
    return docTheme === 'dark' ? 'dark' : 'normal';
  });

  const [pdfPageBaseWidth, setPdfPageBaseWidth] = useState<number>(800);
  const [isFitWidthMode, setIsFitWidthMode] = useState<boolean>(true);

  const viewerContainerRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<{ [key: number]: HTMLDivElement | null }>({});

  // Sync viewMode to localStorage
  useEffect(() => {
    localStorage.setItem('aura_reader_view_mode', viewMode);
  }, [viewMode]);

  // Sync readingTheme to localStorage
  useEffect(() => {
    localStorage.setItem('aura_reader_reading_theme', readingTheme);
  }, [readingTheme]);

  // Listen to document theme change to automatically update if user hasn't overridden
  useEffect(() => {
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.attributeName === 'data-theme') {
          const docTheme = document.documentElement.getAttribute('data-theme');
          const hasSaved = localStorage.getItem('aura_reader_reading_theme');
          if (!hasSaved) {
            setReadingTheme(docTheme === 'dark' ? 'dark' : 'normal');
          }
        }
      });
    });
    observer.observe(document.documentElement, { attributes: true });
    return () => observer.disconnect();
  }, []);

  // Reset document state when url changes
  useEffect(() => {
    if (!pdfUrl) {
      setPdfDoc(null);
      setNumPages(0);
      return;
    }

    const loadPDF = async () => {
      setLoading(true);
      try {
        const loadingTask = pdfjsLib.getDocument({ url: pdfUrl });
        const doc = await loadingTask.promise;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setCurrentPageIndex(0);

        // Fetch first page to compute default aspect ratio and page base width
        const firstPage = await doc.getPage(1);
        const viewport = firstPage.getViewport({ scale: 1 });
        setAspectRatio(viewport.width / viewport.height);
        setPdfPageBaseWidth(viewport.width || 800);
      } catch (err: any) {
        console.error('Lỗi tải PDF:', err);
        alert('Không thể mở file PDF này. Vui lòng kiểm tra lại định dạng file.');
      } finally {
        setLoading(false);
      }
    };

    loadPDF();
  }, [pdfUrl, setCurrentPageIndex]);

  // Navigate (scroll) to a page when requested
  useEffect(() => {
    if (viewMode === 'scroll' && pageRefs.current[currentPageIndex]) {
      pageRefs.current[currentPageIndex]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [currentPageIndex, viewMode]);

  // Auto-fit width when container resizes or sidebar toggles
  useEffect(() => {
    if (!viewerContainerRef.current || !pdfDoc || !isFitWidthMode) return;

    const resizeObserver = new ResizeObserver((entries) => {
      for (let entry of entries) {
        const divider = viewMode === 'double' ? 2 : 1;
        const spacing = viewMode === 'double' ? 56 : 40;
        const containerWidth = (entry.contentRect.width - spacing) / divider;
        if (containerWidth > 0 && pdfPageBaseWidth > 0) {
          setScale(containerWidth / pdfPageBaseWidth);
        }
      }
    });

    resizeObserver.observe(viewerContainerRef.current);
    return () => resizeObserver.disconnect();
  }, [pdfDoc, pdfPageBaseWidth, isFitWidthMode, viewMode, setScale]);

  const handleZoomIn = () => {
    setIsFitWidthMode(false);
    setScale(Math.min(scale + 0.15, 2.5));
  };

  const handleZoomOut = () => {
    setIsFitWidthMode(false);
    setScale(Math.max(scale - 0.15, 0.6));
  };

  const handleFitWidth = () => {
    setIsFitWidthMode(true);
    if (!viewerContainerRef.current) return;
    const divider = viewMode === 'double' ? 2 : 1;
    const spacing = viewMode === 'double' ? 56 : 40;
    const containerWidth = (viewerContainerRef.current.clientWidth - spacing) / divider;
    setScale(containerWidth / pdfPageBaseWidth);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, height: '100%', overflow: 'hidden' }}>
      {/* Sub-bar for PDF Viewer options */}
      {pdfDoc && (
        <div style={{
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          padding: '8px 24px', 
          backgroundColor: 'var(--bg-surface)', 
          borderBottom: '1px solid var(--border-color)',
          gap: '12px',
          flexWrap: 'wrap'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Trang:
            </span>
            {(viewMode === 'single' || viewMode === 'double') ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <button 
                  className="btn-icon" 
                  onClick={() => {
                    const step = viewMode === 'double' ? 2 : 1;
                    setCurrentPageIndex(Math.max(0, currentPageIndex - step));
                  }}
                  disabled={currentPageIndex === 0}
                >
                  <ChevronLeft size={16} />
                </button>
                <span style={{ fontSize: '0.85rem', minWidth: '80px', textAlign: 'center' }}>
                  {viewMode === 'double' && currentPageIndex + 1 < numPages 
                    ? `${currentPageIndex + 1}-${currentPageIndex + 2} / ${numPages}` 
                    : `${currentPageIndex + 1} / ${numPages}`
                  }
                </span>
                <button 
                  className="btn-icon" 
                  onClick={() => {
                    const step = viewMode === 'double' ? 2 : 1;
                    setCurrentPageIndex(Math.min(numPages - 1, currentPageIndex + step));
                  }}
                  disabled={viewMode === 'double' 
                    ? currentPageIndex >= numPages - 2 
                    : currentPageIndex === numPages - 1
                  }
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            ) : (
              <span style={{ fontSize: '0.85rem', color: 'var(--text-primary)' }}>
                Cuộn liên tục (Đang ở trang {currentPageIndex + 1} / {numPages})
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div className="pdf-controls">
              <button className="btn-icon" onClick={handleZoomOut} title="Thu nhỏ">
                <ZoomOut size={15} />
              </button>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, minWidth: '45px', textAlign: 'center' }}>
                {Math.round(scale * 100)}%
              </span>
              <button className="btn-icon" onClick={handleZoomIn} title="Phóng to">
                <ZoomIn size={15} />
              </button>
            </div>

            <button 
              className={`btn-secondary ${isFitWidthMode ? 'active-fit-mode' : ''}`}
              style={{ 
                padding: '6px 12px', 
                fontSize: '0.75rem',
                borderColor: isFitWidthMode ? 'var(--primary)' : 'var(--border-color)',
                color: isFitWidthMode ? 'var(--primary)' : 'var(--text-secondary)'
              }} 
              onClick={handleFitWidth}
            >
              <Maximize2 size={12} style={{ marginRight: '4px', display: 'inline' }} /> Vừa màn hình
            </button>

            {/* Reading Theme dropdown */}
            <select
              value={readingTheme}
              onChange={(e) => setReadingTheme(e.target.value as any)}
              style={{
                padding: '6px 10px',
                fontSize: '0.75rem',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                outline: 'none',
                cursor: 'pointer'
              }}
              title="Chế độ nền đọc sách"
            >
              <option value="normal">Nền sáng</option>
              <option value="sepia">Nền vàng ấm (Dịu mắt)</option>
              <option value="dark">Nền tối (Đọc đêm)</option>
            </select>

            {/* Page View Mode dropdown */}
            <select 
              value={viewMode} 
              onChange={(e) => setViewMode(e.target.value as any)}
              style={{
                padding: '6px 10px',
                fontSize: '0.75rem',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              <option value="scroll">Cuộn trang dọc</option>
              <option value="single">Xem từng trang</option>
              <option value="double">Xem 2 trang song song</option>
            </select>
          </div>
        </div>
      )}

      <div 
        ref={viewerContainerRef} 
        className={`pdf-viewer-container pdfViewer reading-theme-${readingTheme}`}
      >
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', margin: 'auto', gap: '12px' }}>
            <Loader2 size={36} className="animate-spin" style={{ color: 'var(--primary)' }} />
            <span style={{ color: 'var(--text-secondary)' }}>Đang nạp tài liệu PDF...</span>
          </div>
        ) : pdfDoc ? (
          viewMode === 'scroll' ? (
            // Continuous Scroll list of pages
            Array.from({ length: numPages }).map((_, idx) => (
              <div 
                key={idx} 
                ref={el => { pageRefs.current[idx] = el; }}
                style={{ width: '100%', display: 'flex', justifyContent: 'center' }}
              >
                <PDFPage
                  pageIndex={idx}
                  pdfDoc={pdfDoc}
                  scale={scale}
                  notes={notes}
                  pdfName={pdfName}
                  defaultAspectRatio={aspectRatio}
                  onSelectWord={onSelectWord}
                  onHoverNote={onHoverNote}
                  onVisible={() => {
                    onPageChange(idx);
                  }}
                />
              </div>
            ))
          ) : viewMode === 'double' ? (
            // Double page view mode (Side-by-side)
            <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', width: '100%', flexWrap: 'nowrap', padding: '0 8px' }}>
              <PDFPage
                pageIndex={currentPageIndex}
                pdfDoc={pdfDoc}
                scale={scale}
                notes={notes}
                pdfName={pdfName}
                defaultAspectRatio={aspectRatio}
                onSelectWord={onSelectWord}
                onHoverNote={onHoverNote}
                onVisible={() => {}}
              />
              {currentPageIndex + 1 < numPages && (
                <PDFPage
                  pageIndex={currentPageIndex + 1}
                  pdfDoc={pdfDoc}
                  scale={scale}
                  notes={notes}
                  pdfName={pdfName}
                  defaultAspectRatio={aspectRatio}
                  onSelectWord={onSelectWord}
                  onHoverNote={onHoverNote}
                  onVisible={() => {}}
                />
              )}
            </div>
          ) : (
            // Single page view mode
            <PDFPage
              pageIndex={currentPageIndex}
              pdfDoc={pdfDoc}
              scale={scale}
              notes={notes}
              pdfName={pdfName}
              defaultAspectRatio={aspectRatio}
              onSelectWord={onSelectWord}
              onHoverNote={onHoverNote}
              onVisible={() => {}}
            />
          )
        ) : (
          <div className="pdf-empty-state">
            <div className="upload-icon-wrapper">
              <BookOpen size={32} />
            </div>
            <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.25rem', marginBottom: '8px' }}>
              Chưa Có Tài Liệu Được Chọn
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
              Hãy tải lên một file sách hoặc tài liệu tiếng Anh (.pdf) từ thiết bị của bạn để bắt đầu đọc và học từ vựng.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

/* --- SUB-COMPONENT FOR RENDERING A SINGLE PDF PAGE --- */
interface PDFPageProps {
  pageIndex: number;
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  scale: number;
  notes: SavedNote[];
  pdfName: string;
  defaultAspectRatio: number;
  onSelectWord: (word: string, context: string, position: { x: number; y: number; startX?: number } | null, pageIndex: number, rects: any[]) => void;
  onHoverNote: (note: SavedNote | null, position: { x: number; y: number } | null) => void;
  onVisible: () => void;
}

const PDFPage: React.FC<PDFPageProps> = ({
  pageIndex,
  pdfDoc,
  scale,
  notes,
  pdfName,
  defaultAspectRatio,
  onSelectWord,
  onHoverNote,
  onVisible
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [page, setPage] = useState<pdfjsLib.PDFPageProxy | null>(null);
  const [pageWidth, setPageWidth] = useState(0);
  const [pageHeight, setPageHeight] = useState(0);

  // Intersection observer to only render pages within viewport (lazy loading)
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
            onVisible();
          } else {
            setIsVisible(false);
          }
        });
      },
      { 
        root: null, // relative to viewport
        rootMargin: '800px', // start loading before entering viewport for smooth scrolling and preloading
        threshold: 0.2 // trigger when 20% visible
      }
    );

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }
    return () => {
      observer.disconnect();
    };
  }, [onVisible]);

  // Load PDF page object when visible
  useEffect(() => {
    if (!isVisible || page || !pdfDoc) return;
    
    let isMounted = true;
    const fetchPage = async () => {
      try {
        const p = await pdfDoc.getPage(pageIndex + 1);
        if (isMounted) {
          setPage(p);
          const viewport = p.getViewport({ scale: 1 });
          setPageWidth(viewport.width);
          setPageHeight(viewport.height);
        }
      } catch (err) {
        console.error(`Lỗi tải trang ${pageIndex + 1}:`, err);
      }
    };
    fetchPage();

    return () => {
      isMounted = false;
    };
  }, [isVisible, pdfDoc, pageIndex, page]);

  // Render Canvas and Text Layer when page is fetched
  useEffect(() => {
    if (!page || !isVisible) return;

    let renderTask: any = null;

    const render = async () => {
      try {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const context = canvas.getContext('2d');
        if (!context) return;

        const viewport = page.getViewport({ scale });
        
        // Match canvas dimensions to viewport
        // Use devicePixelRatio to make rendering crisp on mobile screens
        const dpr = window.devicePixelRatio || 1;
        canvas.width = viewport.width * dpr;
        canvas.height = viewport.height * dpr;

        canvas.style.width = '100%';
        canvas.style.height = '100%';

        // Render PDF page using official high-DPI transform matrix (prevents blurriness)
        renderTask = page.render({
          canvasContext: context,
          viewport: viewport,
          transform: [dpr, 0, 0, dpr, 0, 0]
        } as any);
        await renderTask.promise;

        // Render Text Layer
        const textLayerDiv = textLayerRef.current;
        if (textLayerDiv) {
          textLayerDiv.innerHTML = '';
          const textContent = await page.getTextContent();
          
          // Đợi trình duyệt tải xong font chữ nhúng của PDF để đo chiều rộng ký tự chuẩn xác
          try {
            await (document as any).fonts.ready;
          } catch (e) {
            console.warn('Đợi font ready gặp lỗi hoặc không hỗ trợ:', e);
          }

          // Set scale factors programmatically to align fonts perfectly
          textLayerDiv.style.setProperty('--scale-factor', scale.toString());
          textLayerDiv.style.setProperty('--total-scale-factor', scale.toString());
          textLayerDiv.style.setProperty('--user-unit', '1');

          const textLayer = new pdfjsLib.TextLayer({
            textContentSource: textContent,
            container: textLayerDiv,
            viewport: viewport
          });
          await textLayer.render();
        }
      } catch (err) {
        // Suppress print-cancelled errors during scroll re-render
        if ((err as any).name !== 'RenderingCancelledException') {
          console.error(`Lỗi vẽ trang ${pageIndex + 1}:`, err);
        }
      }
    };

    render();

    return () => {
      if (renderTask) {
        renderTask.cancel();
      }
    };
  }, [page, isVisible, scale, pageIndex]);

  // Capture selection coordinate percentages relative to page layout
  const handleSelection = () => {
    // Trì hoãn 50ms để trình duyệt cập nhật đầy đủ vùng bôi đen (Selection) trước khi đọc dữ liệu
    setTimeout(() => {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return;

      const range = selection.getRangeAt(0);
      const selectedText = selection.toString().trim();
      if (!selectedText) return;

      // Verify selection is within this specific page container
      if (!containerRef.current?.contains(range.commonAncestorContainer)) return;

      const clientRects = range.getClientRects();
      if (clientRects.length === 0) return;

      const pageRect = containerRef.current.getBoundingClientRect();
      
      // Convert coordinate bounding boxes to percentages (scale/zoom resistant!)
      const rects = Array.from(clientRects).map((r) => ({
        left: ((r.left - pageRect.left) / pageRect.width) * 100,
        top: ((r.top - pageRect.top) / pageRect.height) * 100,
        width: (r.width / pageRect.width) * 100,
        height: (r.height / pageRect.height) * 100
      }));

       // Tooltip position boundaries (startX bên trái, x bên phải vùng chọn)
      const firstRect = clientRects[0];
      const lastRect = clientRects[clientRects.length - 1];
      const tooltipPos = {
        x: lastRect.right,
        y: firstRect.top,
        startX: firstRect.left
      };

      // Auto extract context sentence
      let contextSentence = '';
      const textLayerDiv = textLayerRef.current;
      if (textLayerDiv) {
        const fullText = textLayerDiv.innerText || '';
        contextSentence = extractSentenceContext(fullText, selectedText);
      }

      onSelectWord(selectedText, contextSentence, tooltipPos, pageIndex, rects);
    }, 50);
  };

  // Helper function to extract sentence containing selected word
  const extractSentenceContext = (fullText: string, word: string): string => {
    // Replace double spaces/newlines with single space
    const cleanFullText = fullText.replace(/\s+/g, ' ');
    const cleanWord = word.replace(/\s+/g, ' ');

    const idx = cleanFullText.toLowerCase().indexOf(cleanWord.toLowerCase());
    if (idx === -1) return '';

    // Search back for sentence separators
    let start = idx;
    while (start > 0 && !['.', '?', '!', ';'].includes(cleanFullText[start - 1])) {
      start--;
    }

    // Search forward for sentence separators
    let end = idx + cleanWord.length;
    while (end < cleanFullText.length && !['.', '?', '!'].includes(cleanFullText[end])) {
      end++;
    }

    // Extract the full sentence, trim extra characters
    let sentence = cleanFullText.substring(start, end + 1).trim();
    if (sentence.length > 200) {
      // truncate context if it is overly long due to poor sentence spacing
      sentence = sentence.substring(0, 197) + '...';
    }
    return sentence;
  };

  // Filter notes that belong to this page
  const pageNotes = notes.filter(n => n.pageIndex === pageIndex && n.pdfName === pdfName);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (pageNotes.length === 0) return;

    const pageContainer = containerRef.current;
    if (!pageContainer) return;

    const pageRect = pageContainer.getBoundingClientRect();
    
    // Calculate mouse coordinates as percentages relative to the page container
    const mouseXPercent = ((e.clientX - pageRect.left) / pageRect.width) * 100;
    const mouseYPercent = ((e.clientY - pageRect.top) / pageRect.height) * 100;

    // Find if the mouse is inside any note's rects
    let hovered: SavedNote | null = null;
    for (const note of pageNotes) {
      const rects = (note as any).rects || [];
      const match = rects.some((rect: any) => {
        return (
          mouseXPercent >= rect.left &&
          mouseXPercent <= rect.left + rect.width &&
          mouseYPercent >= rect.top &&
          mouseYPercent <= rect.top + rect.height
        );
      });

      if (match) {
        hovered = note;
        break;
      }
    }

    const textLayerDiv = textLayerRef.current;
    if (hovered) {
      onHoverNote(hovered, { x: e.clientX, y: e.clientY });
      textLayerDiv?.classList.add('hovering-highlight');
    } else {
      onHoverNote(null, null);
      textLayerDiv?.classList.remove('hovering-highlight');
    }
  };

  const handleMouseLeave = () => {
    onHoverNote(null, null);
    textLayerRef.current?.classList.remove('hovering-highlight');
  };

  // Lấy viewport trực tiếp từ trang đã load để kích thước khớp khít tuyệt đối từng pixel
  const pageViewport = page ? page.getViewport({ scale }) : null;
  const currentWidth = pageViewport ? pageViewport.width : (pageWidth > 0 ? pageWidth * scale : 800 * scale);
  const currentHeight = pageViewport ? pageViewport.height : (pageHeight > 0 ? pageHeight * scale : (800 * scale) / defaultAspectRatio);

  return (
    <div
      ref={containerRef}
      className="pdf-page-wrapper page"
      style={{
        width: `${currentWidth}px`,
        height: `${currentHeight}px`,
        position: 'relative',
        '--scale-factor': scale.toString(),
        '--total-scale-factor': scale.toString(),
        '--user-unit': '1'
      } as React.CSSProperties}
      onMouseUp={handleSelection}
      onTouchEnd={handleSelection}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {isVisible && page ? (
        <>
          <canvas
            ref={canvasRef}
            className="pdf-page-canvas"
            style={{ width: '100%', height: '100%', display: 'block' }}
          />
          <div
            ref={textLayerRef}
            className="textLayer"
            style={{ 
              width: '100%', 
              height: '100%', 
              position: 'absolute', 
              left: 0, 
              top: 0 
            }}
          />

          {/* Highlights layer overlay */}
          <div className="highlight-overlay-layer">
            {pageNotes.map((note) => {
              const rects = (note as any).rects || [];
              
              // Helper to map color string to styles
              const getHighlightStyles = (c?: string) => {
                switch (c) {
                  case 'green':
                    return { backgroundColor: 'rgba(74, 222, 128, 0.4)', borderBottom: '2px solid #22c55e' };
                  case 'blue':
                    return { backgroundColor: 'rgba(96, 165, 250, 0.4)', borderBottom: '2px solid #3b82f6' };
                  case 'pink':
                    return { backgroundColor: 'rgba(244, 114, 182, 0.4)', borderBottom: '2px solid #ec4899' };
                  case 'yellow':
                  default:
                    return { backgroundColor: 'rgba(253, 224, 71, 0.4)', borderBottom: '2px solid #eab308' };
                }
              };

              const colorStyles = getHighlightStyles(note.color);

              return rects.map((rect: any, rIdx: number) => (
                <div
                  key={`${note.id}-${rIdx}`}
                  className="pdf-highlight-item"
                  style={{
                    left: `${rect.left}%`,
                    top: `${rect.top}%`,
                    width: `${rect.width}%`,
                    height: `${rect.height}%`,
                    ...colorStyles
                  }}
                  onMouseEnter={(e) => onHoverNote(note, { x: e.clientX, y: e.clientY })}
                  onMouseLeave={() => onHoverNote(null, null)}
                />
              ));
            })}
          </div>
        </>
      ) : (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(120, 120, 120, 0.03)',
            color: 'var(--text-muted)',
            fontSize: '0.9rem',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-sm)'
          }}
        >
          Đang tải trang {pageIndex + 1}...
        </div>
      )}
    </div>
  );
};
