import React, { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Terminal, Trash2 } from 'lucide-react';
import { CODE_TEMPLATES, ConsoleEntry, RunStatus } from '../game/types';

interface CodeEditorPanelProps {
  code: string;
  onChangeCode: (next: string) => void;
  activeLine: number | null;
  errorLine: number | null;
  status: RunStatus;
  logs: ConsoleEntry[];
  onClearLogs: () => void;
}

export const CodeEditorPanel: React.FC<CodeEditorPanelProps> = ({
  code,
  onChangeCode,
  activeLine,
  errorLine,
  status,
  logs,
  onClearLogs,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const highlightRef = useRef<HTMLDivElement | null>(null);
  const [consoleOpen, setConsoleOpen] = useState(true);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');

  const lines = useMemo(() => code.split('\n'), [code]);

  const handleScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (gutterRef.current) gutterRef.current.scrollTop = ta.scrollTop;
    if (highlightRef.current) highlightRef.current.scrollTop = ta.scrollTop;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget;
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const next = code.slice(0, start) + '    ' + code.slice(end);
      onChangeCode(next);
      requestAnimationFrame(() => {
        ta.selectionStart = ta.selectionEnd = start + 4;
      });
    } else if (e.key === 'Enter') {
      const start = ta.selectionStart;
      const before = code.slice(0, start);
      const currentLineStart = before.lastIndexOf('\n') + 1;
      const currentLineText = before.slice(currentLineStart);
      const indentMatch = currentLineText.match(/^(\s*)/);
      let indent = indentMatch ? indentMatch[1] : '';
      if (currentLineText.trimEnd().endsWith(':')) {
        indent += '    ';
      }
      if (indent.length > 0) {
        e.preventDefault();
        const end = ta.selectionEnd;
        const next = code.slice(0, start) + '\n' + indent + code.slice(end);
        onChangeCode(next);
        requestAnimationFrame(() => {
          ta.selectionStart = ta.selectionEnd = start + 1 + indent.length;
        });
      }
    }
  };

  const handleApplyTemplate = (templateId: string) => {
    setSelectedTemplate(templateId);
    const tpl = CODE_TEMPLATES.find((t) => t.id === templateId);
    if (tpl) {
      onChangeCode(tpl.code);
    }
  };

  const statusLabel =
    status === 'running'
      ? 'Drone Bekerja'
      : status === 'paused'
      ? 'Dijeda'
      : status === 'error'
      ? 'Ada Salah Tulis'
      : 'Siap';

  const statusTone =
    status === 'running'
      ? 'text-[#15803d]'
      : status === 'paused'
      ? 'text-[#b45309]'
      : status === 'error'
      ? 'text-[#dc2626]'
      : 'text-[#6d5d4b]';

  return (
    <div className="flex flex-col h-full bg-[#fbf7ee] border-2 border-[#cbbba0] rounded-2xl shadow-[0_4px_0_#c6b497] overflow-hidden min-w-0">
      {/* Cozy Notebook Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b-2 border-[#e4d9c3] bg-[#f4ecda] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-display text-sm font-semibold text-[#2c251d] whitespace-nowrap shrink-0">
            Catatan Kode Drone
          </span>
          <span className="text-[#b8a78c]" aria-hidden="true">
            ·
          </span>
          <span className={`text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 ${statusTone}`}>
            {statusLabel}
            {activeLine && (status === 'running' || status === 'paused') ? ` · Baris ${activeLine}` : ''}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="template-select" className="sr-only">
            Pilih Contoh Skrip
          </label>
          <select
            id="template-select"
            value={selectedTemplate}
            onChange={(e) => handleApplyTemplate(e.target.value)}
            className="bg-[#fbf7ee] text-[#3a3025] text-xs font-medium border-2 border-[#cbbba0] rounded-xl px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-400 max-w-[205px]"
          >
            <option value="" disabled>
              Contoh Skrip per Level...
            </option>
            {CODE_TEMPLATES.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Warm Chalkboard Code Area */}
      <div className="relative flex-1 flex min-h-0 overflow-hidden bg-[#25211c]">
        {/* Line Numbers */}
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="w-11 shrink-0 py-3 pr-2 text-right font-mono text-xs leading-6 text-[#8c7e6a] bg-[#2e2923] border-r border-[#3d362e] overflow-hidden select-none tabular-nums"
        >
          {lines.map((_, idx) => {
            const lineNum = idx + 1;
            const isExec = activeLine === lineNum && (status === 'running' || status === 'paused');
            const isErr = errorLine === lineNum;
            return (
              <div
                key={lineNum}
                className={`h-6 px-1 ${
                  isErr
                    ? 'text-rose-400 font-semibold'
                    : isExec
                    ? 'text-amber-300 font-semibold'
                    : ''
                }`}
              >
                {lineNum}
              </div>
            );
          })}
        </div>

        {/* Highlight Backdrop + Editable Textarea */}
        <div className="relative flex-1 min-w-0 h-full overflow-hidden">
          <div
            ref={highlightRef}
            aria-hidden="true"
            className="absolute inset-0 py-3 pointer-events-none overflow-hidden"
          >
            {lines.map((_, idx) => {
              const lineNum = idx + 1;
              const isExec = activeLine === lineNum && (status === 'running' || status === 'paused');
              const isErr = errorLine === lineNum;
              return (
                <div
                  key={lineNum}
                  className={`h-6 w-full ${
                    isErr
                      ? 'bg-rose-500/20'
                      : isExec
                      ? 'bg-amber-400/18'
                      : ''
                  }`}
                />
              );
            })}
          </div>

          <textarea
            ref={textareaRef}
            value={code}
            onChange={(e) => onChangeCode(e.target.value)}
            onScroll={handleScroll}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            aria-label="Editor kode Python drone sawit"
            className="relative z-10 w-full h-full py-3 px-4 bg-transparent text-[#f5efe2] font-mono text-[13px] leading-6 resize-none focus:outline-none ide-scroll whitespace-pre overflow-auto selection:bg-amber-400/30"
          />
        </div>
      </div>

      {/* Cozy Console Log Drawer */}
      <div className="border-t-2 border-[#e4d9c3] bg-[#f4ecda] shrink-0">
        <div className="flex items-center justify-between px-4 py-2">
          <button
            type="button"
            onClick={() => setConsoleOpen((o) => !o)}
            className="flex items-center gap-2 text-xs font-semibold text-[#3a3025] hover:text-[#1f1912] transition-colors whitespace-nowrap"
          >
            <Terminal className="w-3.5 h-3.5 text-[#15803d]" />
            <span>Catatan Kebun</span>
            <span className="text-[#786855] tabular-nums">({logs.length})</span>
            {consoleOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-[#786855]" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5 text-[#786855]" />
            )}
          </button>

          {logs.length > 0 && (
            <button
              type="button"
              onClick={onClearLogs}
              className="flex items-center gap-1 text-xs font-medium text-[#6d5d4b] hover:text-[#2c251d] transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Bersihkan</span>
            </button>
          )}
        </div>

        {consoleOpen && (
          <div className="h-32 overflow-y-auto px-4 py-2.5 font-mono text-xs space-y-1.5 ide-scroll bg-[#fbf7ee] border-t border-[#e4d9c3]">
            {logs.length === 0 ? (
              <p className="text-[#7a6b59] font-sans text-xs">
                Belum ada catatan. Pakai <code className="font-mono text-[#3a3025]">print(...)</code> atau tekan <strong>Jalankan</strong>!
              </p>
            ) : (
              logs.map((entry) => (
                <div
                  key={entry.id}
                  className={`flex items-start gap-2 leading-relaxed ${
                    entry.type === 'error'
                      ? 'text-[#dc2626] font-medium'
                      : entry.type === 'warn'
                      ? 'text-[#b45309]'
                      : entry.type === 'print'
                      ? 'text-[#15803d] font-medium'
                      : 'text-[#5c4d3c]'
                  }`}
                >
                  <span className="text-[#968672] tabular-nums shrink-0">
                    {entry.line ? `[L${entry.line}]` : '›'}
                  </span>
                  <span className="break-words">{entry.text}</span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
