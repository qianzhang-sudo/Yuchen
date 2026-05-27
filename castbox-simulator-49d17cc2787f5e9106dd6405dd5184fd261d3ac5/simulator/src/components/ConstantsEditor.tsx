import React, { useCallback, useEffect, useRef, useState } from 'react';
import './ConstantsEditor.css';

const CURSOR_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Tab', 'Shift', 'Control', 'Alt', 'Meta', 'Escape'];

const FONT_OPTIONS = [
  'system-ui, sans-serif',
  'Arial, sans-serif',
  'Helvetica, sans-serif',
  'Georgia, serif',
  '"Times New Roman", serif',
  '"Poppins", sans-serif',
  '"Noto Sans SC", sans-serif',
  '"Noto Sans SC", "PingFang SC", sans-serif',
] as const;
const FONT_CUSTOM_VALUE = '__CUSTOM__';

function getByPath(obj: Record<string, unknown>, path: string): [Record<string, unknown> | unknown[], string] {
  const parts = path.split('.');
  let cur: Record<string, unknown> | unknown[] = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const next = cur[parts[i] as keyof typeof cur];
    cur = (next !== null && typeof next === 'object' ? next : {}) as Record<string, unknown>;
  }
  return [cur, parts[parts.length - 1] ?? ''];
}

function setByPath(obj: Record<string, unknown>, path: string, val: unknown): void {
  const [parent, key] = getByPath(obj, path);
  (parent as Record<string, unknown>)[key] = val;
}

function normalizeForSave(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === 'string') {
    if (obj === 'true') return true;
    if (obj === 'false') return false;
    const num = parseFloat(obj);
    return isNaN(num) ? obj : num;
  }
  if (Array.isArray(obj)) return obj.map(normalizeForSave);
  if (typeof obj === 'object') {
    const out: Record<string, unknown> = {};
    for (const k in obj as Record<string, unknown>) {
      out[k] = normalizeForSave((obj as Record<string, unknown>)[k]);
    }
    return out;
  }
  return obj;
}

type FieldType = 'bool' | 'float' | 'string' | 'object' | 'array';

/** 可折叠的对象/数组区块 */
function CollapsibleSection({
  title,
  children,
  defaultExpanded = true,
  className = '',
}: {
  title: React.ReactNode;
  children: React.ReactNode;
  defaultExpanded?: boolean;
  className?: string;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  return (
    <div className={`constants-editor-section constants-editor-collapsible ${className}`.trim()}>
      <button
        type="button"
        className="constants-editor-collapsible-toggle"
        onClick={() => setExpanded((e) => !e)}
        aria-expanded={expanded}
      >
        {expanded ? '▼' : '▶'} {title}
      </button>
      {expanded && <div className="constants-editor-collapsible-content">{children}</div>}
    </div>
  );
}

function inferFieldType(value: unknown): FieldType {
  if (value === null || value === undefined) return 'string';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'boolean') return 'bool';
  if (typeof value === 'number') return 'float';
  if (typeof value === 'object') return 'object';
  if (typeof value === 'string') {
    if (value === 'true' || value === 'false') return 'bool';
    const n = parseFloat(value);
    if (!isNaN(n)) return 'float';
  }
  return 'string';
}

/** 渲染数组为可编辑的嵌套表单 */
function renderArrayItems(
  arr: unknown[],
  path: string,
  onChange: (path: string, value: unknown) => void,
  onBlurOrEnter: () => void
): React.ReactNode[] {
  return arr.map((item, i) => {
    const itemPath = path + '.' + i;
    if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
      return (
        <CollapsibleSection key={itemPath} title={<span className="constants-editor-collapsible-title">{i}</span>} className="constants-editor-array-item">
          {renderNested(item as Record<string, unknown>, itemPath, onChange, onBlurOrEnter)}
        </CollapsibleSection>
      );
    }
    if (Array.isArray(item)) {
      return (
        <CollapsibleSection key={itemPath} title={<span className="constants-editor-collapsible-title">{i} [{(item as unknown[]).length} 项]</span>}>
          {renderArrayItems(item, itemPath, onChange, onBlurOrEnter)}
        </CollapsibleSection>
      );
    }
    return (
      <FieldRow
        key={itemPath}
        label={String(i)}
        path={itemPath}
        value={item}
        onChange={onChange}
        onBlurOrEnter={onBlurOrEnter}
      />
    );
  });
}

interface FieldRowProps {
  label: string;
  path: string;
  value: unknown;
  onChange: (path: string, value: unknown) => void;
  onBlurOrEnter: () => void;
}

const STEP_EXPONENT_MIN = -8;
const STEP_EXPONENT_MAX = 8;

function FloatFieldRow({ label, path, value, onChange, onBlurOrEnter }: FieldRowProps) {
  const numVal = typeof value === 'number' ? value : parseFloat(String(value)) || 0;
  const [stepExp, setStepExp] = useState(() => {
    const abs = Math.abs(numVal) || 1;
    const exp = Math.round(Math.log10(abs));
    return Math.max(STEP_EXPONENT_MIN, Math.min(STEP_EXPONENT_MAX, exp - 1));
  });
  // 本地字符串状态：让用户能输入 "1." 不被立刻截断
  const [localStr, setLocalStr] = useState(() => String(numVal));

  // 外部值变化时同步（排除用户正在编辑时的中间状态）
  const prevNumVal = React.useRef(numVal);
  if (prevNumVal.current !== numVal) {
    prevNumVal.current = numVal;
    const parsed = parseFloat(localStr);
    if (isNaN(parsed) || parsed !== numVal) {
      setLocalStr(String(numVal));
    }
  }

  const step = Math.pow(10, stepExp);
  const stepLabel = step >= 10000 || (step < 1 && step <= 0.0001) ? `1e${stepExp}` : String(step);

  const absVal = Math.abs(numVal) || 1;
  const rangeMin = numVal >= 0 ? 0 : -Math.max(1, absVal * 2);
  const rangeMax = numVal <= 0 ? 0 : Math.max(1, absVal * 2, 100);

  const commit = () => {
    const v = parseFloat(localStr);
    if (!isNaN(v)) onChange(path, v);
    else setLocalStr(String(numVal));
    onBlurOrEnter();
  };

  return (
    <div className="constants-editor-row constants-editor-row-float">
      <label>{label}</label>
      <input
        type="text"
        inputMode="decimal"
        className="constants-editor-input constants-editor-input-number constants-editor-float-value"
        value={localStr}
        onChange={(e) => {
          const raw = e.target.value;
          setLocalStr(raw);
          const v = parseFloat(raw);
          if (!isNaN(v)) onChange(path, v);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === 'Tab') commit();
        }}
        onBlur={(e) => {
          const target = e.relatedTarget as HTMLElement | null;
          if (target && e.currentTarget.closest('.constants-editor')?.contains(target)) return;
          commit();
        }}
      />
      <input
        type="range"
        className="constants-editor-float-slider"
        min={rangeMin}
        max={rangeMax}
        step={step}
        value={numVal}
        onChange={(e) => {
          const v = parseFloat(e.target.value);
          setLocalStr(String(v));
          onChange(path, v);
        }}
        onMouseUp={() => onBlurOrEnter()}
        onTouchEnd={() => onBlurOrEnter()}
      />
      <div className="constants-editor-float-step" title="滑块步长 10^n">
        <button
          type="button"
          className="constants-editor-step-btn"
          onClick={() => {
            setStepExp((n) => Math.max(STEP_EXPONENT_MIN, n - 1));
          }}
          aria-label="减小步长"
        >
          −
        </button>
        <span className="constants-editor-step-label">{stepLabel}</span>
        <button
          type="button"
          className="constants-editor-step-btn"
          onClick={() => {
            setStepExp((n) => Math.min(STEP_EXPONENT_MAX, n + 1));
          }}
          aria-label="增大步长"
        >
          +
        </button>
      </div>
    </div>
  );
}

function FieldRow({ label, path, value, onChange, onBlurOrEnter }: FieldRowProps) {
  const effectiveFieldType = inferFieldType(value);
  const strVal = String(value ?? '');
  const isBase64Screenshot = typeof value === 'string' && strVal.startsWith('data:image') && strVal.length > 100;

  if (isBase64Screenshot) {
    return (
      <div className="constants-editor-row">
        <label>{label}</label>
        <input type="text" value="[已生成]" readOnly className="constants-editor-input" />
      </div>
    );
  }

  const isFontKey = /font|fontfamily|font_family/i.test(label);
  if (isFontKey && typeof value === 'string') {
    const strVal = String(value).trim();
    const isPreset = (FONT_OPTIONS as readonly string[]).includes(strVal);
    return (
      <div className="constants-editor-row constants-editor-row-font">
        <label>{label}</label>
        <div className="constants-editor-font-wrap">
          <select
            className="constants-editor-select"
            value={isPreset ? strVal : FONT_CUSTOM_VALUE}
            onChange={(e) => {
              const v = e.target.value;
              if (v === FONT_CUSTOM_VALUE) {
                onChange(path, '');
                onBlurOrEnter();
                return;
              }
              onChange(path, v);
              onBlurOrEnter();
            }}
          >
            {FONT_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
            <option value={FONT_CUSTOM_VALUE}>自定义</option>
          </select>
          {!isPreset && (
            <input
              type="text"
              className="constants-editor-input constants-editor-font-custom"
              value={strVal}
              onChange={(e) => onChange(path, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Tab') onBlurOrEnter();
              }}
              onBlur={(e) => {
                const target = e.relatedTarget as HTMLElement | null;
                if (target && e.currentTarget.closest('.constants-editor')?.contains(target)) return;
                onBlurOrEnter();
              }}
              placeholder="输入字体"
            />
          )}
        </div>
      </div>
    );
  }

  const isColorKey = /color|colour|stroke|fill/i.test(label);
  const strTrimmed = typeof value === 'string' ? String(value).trim() : '';
  const isHexColor = typeof value === 'string' && /^#?([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(strTrimmed);
  if ((isColorKey || isHexColor) && typeof value === 'string') {
    const raw = strTrimmed || String(value);
    const hexForPicker = raw.startsWith('#') ? raw : `#${raw}`;
    const normalized = hexForPicker.length === 4
      ? `#${hexForPicker[1]}${hexForPicker[1]}${hexForPicker[2]}${hexForPicker[2]}${hexForPicker[3]}${hexForPicker[3]}`
      : hexForPicker.length === 7 ? hexForPicker : '#000000';
    return (
      <div className="constants-editor-row constants-editor-row-color">
        <label>{label}</label>
        <div className="constants-editor-color-wrap">
          <input
            type="color"
            value={normalized}
            onChange={(e) => {
              onChange(path, e.target.value);
              onBlurOrEnter();
            }}
            className="constants-editor-color-picker"
          />
          <input
            type="text"
            className="constants-editor-input constants-editor-color-text"
            value={raw}
            onChange={(e) => onChange(path, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'Tab') onBlurOrEnter();
            }}
            onBlur={(e) => {
              const target = e.relatedTarget as HTMLElement | null;
              if (target && e.currentTarget.closest('.constants-editor')?.contains(target)) return;
              onBlurOrEnter();
            }}
          />
        </div>
      </div>
    );
  }

  if (effectiveFieldType === 'bool') {
    const boolVal = value === true || value === 'true';
    return (
      <div className="constants-editor-row">
        <label>{label}</label>
        <input
          type="checkbox"
          className="constants-editor-checkbox"
          checked={boolVal}
          onChange={(e) => {
            onChange(path, e.target.checked);
            onBlurOrEnter();
          }}
        />
      </div>
    );
  }

  if (effectiveFieldType === 'array') {
    const arr = value as unknown[];
    return (
      <CollapsibleSection title={<span className="constants-editor-collapsible-title">{label} [{arr.length} 项]</span>}>
        {renderArrayItems(arr, path, onChange, onBlurOrEnter)}
      </CollapsibleSection>
    );
  }

  if (effectiveFieldType === 'float') {
    return (
      <FloatFieldRow
        label={label}
        path={path}
        value={value}
        onChange={onChange}
        onBlurOrEnter={onBlurOrEnter}
      />
    );
  }

  return (
    <div className="constants-editor-row">
      <label>{label}</label>
      <input
        type="text"
        className="constants-editor-input"
        value={strVal}
        onChange={(e) => onChange(path, e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === 'Tab') {
            onBlurOrEnter();
            return;
          }
          if (CURSOR_KEYS.includes(e.key)) return;
          onChange(path, (e.target as HTMLInputElement).value);
        }}
        onBlur={(e) => {
          const target = e.relatedTarget as HTMLElement | null;
          if (target && e.currentTarget.closest('.constants-editor')?.contains(target)) return;
          onBlurOrEnter();
        }}
      />
    </div>
  );
}

function renderNested(
  obj: Record<string, unknown>,
  path: string,
  onChange: (path: string, value: unknown) => void,
  onBlurOrEnter: () => void,
  apiBase?: string,
  onSaveAndReload?: () => void
): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  for (const k in obj) {
    const v = obj[k];
    const p = path ? path + '.' + k : k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      out.push(
        <CollapsibleSection key={p} title={<span className="constants-editor-collapsible-title">{k}</span>}>
          {renderNested(v as Record<string, unknown>, p, onChange, onBlurOrEnter, apiBase, onSaveAndReload)}
        </CollapsibleSection>
      );
    } else if (Array.isArray(v)) {
      out.push(
        <CollapsibleSection key={p} title={<span className="constants-editor-collapsible-title">{k} [{v.length} 项]</span>}>
          {renderArrayItems(v, p, onChange, onBlurOrEnter)}
        </CollapsibleSection>
      );
    } else if (path === 'levelSelect' && k === 'ICON_PATH' && apiBase !== undefined && onSaveAndReload) {
      out.push(
        <IconPathUpload
          key={p}
          apiBase={apiBase}
          path={p}
          value={v}
          onChange={onChange}
          onSaveAndReload={onSaveAndReload}
        />
      );
    } else {
      out.push(<FieldRow key={p} label={k} path={p} value={v} onChange={onChange} onBlurOrEnter={onBlurOrEnter} />);
    }
  }
  return out;
}

export interface ConstantsEditorProps {
  apiBase?: string;
}

/** 将 File 转为 base64 data URL */
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/** 将 File 转为文本 */
function fileToText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsText(file, 'utf-8');
  });
}

/** 每关 JSON 上传：拖拽 JSON 文件替换该关的 config */
function LevelJsonUpload({
  levelId,
  path: configPath,
  value,
  onChange,
  onSaveAndReload,
  onScreenshot,
}: {
  levelId: number;
  path: string;
  value: unknown;
  onChange: (path: string, value: unknown) => void;
  onSaveAndReload: () => void;
  onScreenshot?: () => void;
}) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'ok' | 'err'>('idle');
  const [message, setMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const levelData = value !== null && typeof value === 'object' ? value : null;
  const arrowCount = Array.isArray((levelData as Record<string, unknown>)?.arrows)
    ? ((levelData as Record<string, unknown>).arrows as unknown[]).length
    : 0;

  const upload = useCallback(
    async (file: File) => {
      if (!file.name.endsWith('.json')) {
        setStatus('err');
        setMessage('请选择 .json 文件');
        return;
      }
      setStatus('loading');
      setMessage('');
      try {
        const text = await fileToText(file);
        let parsed = JSON.parse(text);
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('JSON 必须是对象');
        }
        // 兼容 output-config.json 格式：根节点有 level 字段则提取
        if ('level' in parsed && parsed.level !== null && typeof parsed.level === 'object' && !Array.isArray(parsed.level)) {
          parsed = parsed.level;
        }
        // 验证提取后的数据有效性
        if (!Array.isArray(parsed.arrows)) {
          throw new Error('未找到 arrows 字段，请确保是 level.json 或包含 level 字段的 output-config.json');
        }
        onChange(configPath, parsed);
        setStatus('ok');
        setMessage(`已加载，${parsed.arrows.length} 个箭头`);
        await onSaveAndReload();
        onScreenshot?.();
      } catch (e) {
        setStatus('err');
        setMessage((e as Error).message || '解析失败');
      }
    },
    [configPath, onChange, onSaveAndReload, onScreenshot]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const f = e.dataTransfer?.files?.[0];
      if (f) upload(f);
    },
    [upload]
  );

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const f = e.target.files?.[0];
      if (f) upload(f);
      e.target.value = '';
    },
    [upload]
  );

  return (
    <div className="constants-editor-level-json">
      <label>关卡 {levelId}</label>
      <div
        className="constants-editor-level-dropzone"
        onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="constants-editor-icon-input"
          onChange={handleFileChange}
        />
        {status === 'loading' ? (
          <span>加载中…</span>
        ) : (
          <span>
            {levelData ? `已加载 (${arrowCount} 箭头)` : '拖拽或点击'}
          </span>
        )}
      </div>
      {message && (
        <span className={`constants-editor-icon-status ${status === 'err' ? 'err' : ''}`}>{message}</span>
      )}
    </div>
  );
}

/** Game Icon 上传控件：拖拽或选择图片，写入游戏 assets 并更新 config 中的 path */
function IconPathUpload({
  apiBase,
  path: configPath,
  value,
  onChange,
  onSaveAndReload,
}: {
  apiBase: string;
  path: string;
  value: unknown;
  onChange: (path: string, value: unknown) => void;
  onSaveAndReload: () => void;
}) {
  const [status, setStatus] = useState<'idle' | 'uploading' | 'ok' | 'err'>('idle');
  const [message, setMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const savedPath = typeof value === 'string' ? value : 'icon.png';

  const upload = useCallback(
    async (file: File) => {
      if (!apiBase) {
        setStatus('err');
        setMessage('请先填写 Port 并等待游戏连接');
        return;
      }
      if (!file.type.startsWith('image/')) {
        setStatus('err');
        setMessage('请选择图片文件（PNG/JPG 等）');
        return;
      }
      setStatus('uploading');
      setMessage('');
      try {
        const imageBase64 = await fileToBase64(file);
        const simOrigin = typeof window !== 'undefined' ? window.location.origin : '';
        const r = await fetch(`${simOrigin}/api/upload-icon`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ apiBase, imageBase64 }),
        });
        const j = await r.json();
        if (j.error) throw new Error(j.error);
        const newPath = j.path ? j.path.replace(/^src\/assets\//, '') : 'icon.png';
        onChange(configPath, newPath);
        setStatus('ok');
        setMessage('已保存，config 已更新');
        onSaveAndReload();
      } catch (e) {
        setStatus('err');
        setMessage((e as Error).message || '上传失败');
      }
    },
    [apiBase, configPath, onChange, onSaveAndReload]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const f = e.dataTransfer?.files?.[0];
      if (f) upload(f);
    },
    [upload]
  );

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const f = e.target.files?.[0];
      if (f) upload(f);
      e.target.value = '';
    },
    [upload]
  );

  return (
    <div className="constants-editor-row constants-editor-icon-upload">
      <label>ICON_PATH</label>
      <div className="constants-editor-icon-wrap">
        <input
          type="text"
          className="constants-editor-input constants-editor-icon-path"
          value={savedPath}
          onChange={(e) => onChange(configPath, e.target.value)}
          onBlur={() => onSaveAndReload()}
          title="图片路径，可编辑；拖拽图片会覆盖并更新"
        />
        <div
          className="constants-editor-icon-dropzone"
          onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="constants-editor-icon-input"
            onChange={handleFileChange}
          />
          {status === 'uploading' ? '上传中…' : '拖拽或点击'}
        </div>
      </div>
      {message && (
        <span className={`constants-editor-icon-status ${status === 'err' ? 'err' : ''}`}>{message}</span>
      )}
    </div>
  );
}

export function ConstantsEditor({ apiBase = '' }: ConstantsEditorProps) {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [screenshotting, setScreenshotting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [buildLoading, setBuildLoading] = useState(false);
  const saveTimerRef = useRef<number | null>(null);
  const dataRef = useRef<Record<string, unknown> | null>(null);
  dataRef.current = data;

  const base = apiBase || '';

  const load = useCallback(async () => {
    setLoading(true);
    setStatus(null);
    try {
      const url = base ? `${base}/api/constants` : '/api/constants';
      const r = await fetch(url);
      const text = await r.text();
      if (!r.ok) throw new Error(r.statusText || `HTTP ${r.status}`);
      let json: Record<string, unknown>;
      try {
        json = JSON.parse(text) as Record<string, unknown>;
      } catch {
        throw new Error(
          text.startsWith('<') ? '服务器返回了 HTML 而非 JSON，可能 /api/constants 未配置或路径错误' : '响应不是有效的 JSON'
        );
      }
      if (json.levelSelect && typeof json.levelSelect === 'object' && !('ICON_PATH' in (json.levelSelect as object))) {
        (json.levelSelect as Record<string, unknown>).ICON_PATH = 'icon.png';
      }
      if (!json.levels || typeof json.levels !== 'object' || Array.isArray(json.levels)) {
        json.levels = {};
      }
      setData(json);
    } catch (e) {
      setStatus({
        type: 'err',
        text: base
          ? `加载失败: ${(e as Error).message}。请确保目标游戏已启动且已配置 constants-api-plugin。`
          : `加载失败: ${(e as Error).message}。请先运行 npm run dev-tools 启动数值编辑服务。`,
      });
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [base]);

  useEffect(() => {
    load();
  }, [load]);

  const save = useCallback(
    async (dispatchReload = false) => {
      const toSave = dataRef.current;
      if (!toSave) return;
      try {
        const r = await fetch(`${base}/api/constants`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(normalizeForSave(toSave)),
        });
        const j = await r.json();
        if (j.error) throw new Error(j.error);
        setStatus({ type: 'ok', text: dispatchReload ? '已保存，游戏页热更新中…' : '已自动保存' });
        if (dispatchReload) {
          window.dispatchEvent(new CustomEvent('constants-saved'));
        }
      } catch (e) {
        setStatus({ type: 'err', text: `保存失败: ${(e as Error).message}` });
      }
    },
    [data, base]
  );

  const saveAndReloadIframe = useCallback(async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    await save(true);
  }, [save]);

  const handleChange = useCallback(
    (path: string, value: unknown) => {
      if (!data) return;
      const next = JSON.parse(JSON.stringify(data)) as Record<string, unknown>;
      setByPath(next, path, value);
      dataRef.current = next;
      setData(next);
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        save(false);
      }, 300);
    },
    [data, save]
  );

  const captureScreenshots = useCallback(async () => {
    const url = base ? `${base}/api/capture-screenshots` : '/api/capture-screenshots';
    setScreenshotting(true);
    setStatus({ type: 'ok', text: '截图中…' });
    try {
      const res = await fetch(url, { method: 'POST' });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || res.statusText);
      }
      const map = await res.json() as Record<string, string>;
      if (Object.keys(map).length > 0) {
        setStatus({ type: 'ok', text: `截图完成 (${Object.keys(map).length} 关)` });
        window.dispatchEvent(new CustomEvent('constants-saved'));
      } else {
        setStatus({ type: 'ok', text: '截图完成（无截图返回）' });
      }
    } catch (e) {
      setStatus({ type: 'err', text: `截图失败: ${(e as Error).message}` });
    } finally {
      setScreenshotting(false);
    }
  }, [base]);

  const handleBuild = useCallback(async () => {
    setBuildLoading(true);
    setStatus({ type: 'ok', text: '正在 build...' });
    try {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
        await save(false);
      }
      const r = await fetch(`${base}/api/build`, { method: 'POST' });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        const msg = j.error || r.statusText;
        if (r.status === 404) throw new Error('该游戏不支持 build，或 /api/build 未配置');
        throw new Error(msg);
      }
      const blob = await r.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'index.html';
      a.click();
      URL.revokeObjectURL(a.href);
      setStatus({ type: 'ok', text: 'Build 完成，已开始下载 index.html' });
    } catch (e) {
      setStatus({ type: 'err', text: `Build 失败: ${(e as Error).message}` });
    }
    setBuildLoading(false);
  }, [base]);

  if (loading) {
    return (
      <div className="constants-editor">
        <div className="constants-editor-loading">加载中…</div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="constants-editor">
        <div className="constants-editor-error">
          <p>{status?.text}</p>
          <button type="button" onClick={load} className="constants-editor-retry">重试</button>
        </div>
      </div>
    );
  }

  const sections: React.ReactNode[] = [];
  const otherKeys: string[] = [];
  for (const k in data) {
    const v = data[k];
    if (k === 'levels' && v !== null && typeof v === 'object' && !Array.isArray(v)) {
      const levelsObj = v as Record<string, unknown>;
      sections.push(
        <CollapsibleSection key={k} title={<span className="constants-editor-collapsible-title">{k} (拖拽 JSON 替换每关)</span>}>
          <div className="constants-editor-levels-row">
            {[1, 2, 3].map((id) => (
              <LevelJsonUpload
                key={id}
                levelId={id}
                path={`levels.${id}`}
                value={levelsObj[String(id)]}
                onChange={handleChange}
                onSaveAndReload={saveAndReloadIframe}
                onScreenshot={captureScreenshots}
              />
            ))}
          </div>
        </CollapsibleSection>
      );
    } else if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      sections.push(
        <CollapsibleSection key={k} title={<span className="constants-editor-collapsible-title">{k}</span>}>
          {renderNested(v as Record<string, unknown>, k, handleChange, saveAndReloadIframe, base, saveAndReloadIframe)}
        </CollapsibleSection>
      );
    } else if (Array.isArray(v)) {
      sections.push(
        <CollapsibleSection key={k} title={<span className="constants-editor-collapsible-title">{k} [{(v as unknown[]).length} 项]</span>}>
          {renderArrayItems(v as unknown[], k, handleChange, saveAndReloadIframe)}
        </CollapsibleSection>
      );
    } else {
      otherKeys.push(k);
    }
  }
  if (otherKeys.length > 0) {
    sections.push(
      <CollapsibleSection key="_other" title={<span className="constants-editor-collapsible-title">其他</span>}>
        {otherKeys.map((k) => (
          <FieldRow key={k} label={k} path={k} value={data[k]} onChange={handleChange} onBlurOrEnter={saveAndReloadIframe} />
        ))}
      </CollapsibleSection>
    );
  }

  return (
    <div className="constants-editor">
      <div className="constants-editor-header">
        <h1>GameConstants 编辑器</h1>
        {status && <div className={`constants-editor-status ${status.type}`}>{status.text}</div>}
        <span className="constants-editor-hint">修改后自动保存；离开输入框或按 Enter 时热更新游戏</span>
      </div>
      <div className="constants-editor-actions">
        <button type="button" onClick={handleBuild} disabled={buildLoading} className="constants-editor-build-btn">
          {buildLoading ? '构建中…' : 'npm run build 并下载'}
        </button>
      </div>
      <div className="constants-editor-form">{sections}</div>
    </div>
  );
}
