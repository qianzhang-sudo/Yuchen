import React, { useState, useCallback, useEffect, useRef } from 'react';
import { ConstantsEditor } from './ConstantsEditor';
import './DeviceSimulator.css';

const PRESETS = [
  { name: 'iPhone 14', w: 390, h: 844 },
  { name: 'iPhone SE', w: 375, h: 667 },
  { name: 'Pixel 7', w: 412, h: 915 },
  { name: 'iPad Mini', w: 768, h: 1024 },
  { name: 'Portrait', w: 1080, h: 2160 },
  { name: 'Landscape', w: 2160, h: 1080 },
];

const LANG_OPTIONS = [
  { value: '', label: 'Browser' },
  { value: 'en', label: 'EN' },
  { value: 'zh-CN', label: '简体' },
  { value: 'zh-TW', label: '繁體' },
  { value: 'ja', label: '日' },
  { value: 'ko', label: '한' },
  { value: 'es', label: 'ES' },
  { value: 'pt', label: 'PT' },
  { value: 'de', label: 'DE' },
  { value: 'fr', label: 'FR' },
  { value: 'ru', label: 'RU' },
  { value: 'ar', label: 'AR' },
];

/** 检测是否为手机/平板等移动设备（用于隐藏 simulator UI，只显示游戏） */
function isMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const isNarrow = window.innerWidth < 768;
  const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  return (hasTouch && isNarrow) || isMobileUA;
}

function readSimConfigFromUrl(): { w: number; h: number; scale: number; lang: string; customPort: string } {
  if (typeof window === 'undefined') return { w: 390, h: 844, scale: 0.5, lang: '', customPort: '' };
  const p = new URLSearchParams(window.location.search);
  const w = Math.min(2400, Math.max(200, parseInt(p.get('simW') || '390', 10) || 390));
  const h = Math.min(2400, Math.max(200, parseInt(p.get('simH') || '844', 10) || 844));
  const scale = Math.min(1, Math.max(0.2, parseFloat(p.get('simScale') || '0.5') || 0.5));
  const lang = p.get('simLang') || '';
  const customPort = p.get('simPort') || '';
  return { w, h, scale, lang, customPort };
}

/** 检测 Port 游戏是否支持随机生成3关（preview 选关 + capture-screenshots API） */
async function detectSupportsRandom3Levels(apiBase: string): Promise<boolean> {
  try {
    const res = await fetch(`${apiBase}/api/capture-screenshots`, { method: 'OPTIONS' });
    return res.status === 204 || res.status === 200;
  } catch {
    return false;
  }
}

/** 通过 playable 的 Puppeteer API 截取 3 关，返回难度 -> data URL 映射 */
async function captureLevelScreenshots(
  apiBase: string,
  onProgress?: (step: 'screenshot' | 'done', elapsed?: number) => void
): Promise<Record<number, string>> {
  try {
    onProgress?.('screenshot', 0);
    const res = await fetch(`${apiBase}/api/capture-screenshots`, { method: 'POST' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      console.warn('[Simulator] Screenshot API failed:', err.error || res.statusText);
      return {};
    }
    const map = (await res.json()) as Record<string, string>;
    const normalized: Record<number, string> = {};
    for (const [k, v] of Object.entries(map)) {
      if (typeof v === 'string' && v.startsWith('data:')) {
        normalized[Number(k)] = v;
      }
    }
    onProgress?.('done');
    return normalized;
  } catch (e) {
    onProgress?.('done');
    console.warn('[Simulator] Screenshot capture failed:', e);
    return {};
  }
}

export function DeviceSimulator() {
  const initial = typeof window !== 'undefined' ? readSimConfigFromUrl() : { w: 390, h: 844, scale: 0.5, lang: '', customPort: '' };
  const [isMobile] = useState(() => isMobileDevice());
  const [width, setWidth] = useState(initial.w);
  const [height, setHeight] = useState(initial.h);
  const [scale, setScale] = useState(initial.scale);
  const [lang, setLang] = useState(initial.lang);
  const [customPort, setCustomPort] = useState(initial.customPort);
  const [customPortReady, setCustomPortReady] = useState(false);
  const [showConstantsEditor, setShowConstantsEditor] = useState(true);
  const [fixingPuzzle, setFixingPuzzle] = useState(false);
  const [fixProgress, setFixProgress] = useState<{ step: 'generate' | 'screenshot' | 'done'; elapsed: number } | null>(null);
  const [supportsRandom3Levels, setSupportsRandom3Levels] = useState<boolean | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const customPortNum = customPort ? parseInt(customPort, 10) : 0;
  const isValidCustomPort = customPortNum >= 1 && customPortNum <= 65535;

  useEffect(() => {
    if (!isValidCustomPort) {
      setCustomPortReady(false);
      return;
    }
    let cancelled = false;
    setCustomPortReady(false);
    const host = window.location.hostname || '127.0.0.1';
    (async () => {
      for (let i = 0; i < 30 && !cancelled; i++) {
        try {
          await fetch(`http://${host}:${customPortNum}/`, { cache: 'no-store' });
          if (!cancelled) setCustomPortReady(true);
          return;
        } catch {
          await new Promise((r) => setTimeout(r, 500));
        }
      }
    })();
    return () => { cancelled = true; };
  }, [customPortNum, isValidCustomPort]);

  useEffect(() => {
    if (!customPortReady || !isValidCustomPort) {
      setSupportsRandom3Levels(null);
      return;
    }
    const host = typeof window !== 'undefined' ? window.location.hostname || '127.0.0.1' : '127.0.0.1';
    const base = `http://${host}:${customPortNum}`;
    let cancelled = false;
    detectSupportsRandom3Levels(base).then((ok) => {
      if (!cancelled) setSupportsRandom3Levels(ok);
    });
    return () => { cancelled = true; };
  }, [customPortReady, customPortNum, isValidCustomPort]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const p = new URLSearchParams(window.location.search);
    p.set('simW', String(width));
    p.set('simH', String(height));
    p.set('simScale', String(scale));
    if (lang) p.set('simLang', lang);
    else p.delete('simLang');
    if (customPort) p.set('simPort', customPort);
    else p.delete('simPort');
    const qs = p.toString();
    window.history.replaceState({}, '', `${window.location.pathname || '/'}${qs ? '?' + qs : ''}`);
  }, [width, height, scale, lang, customPort]);

  const reloadIframe = useCallback(() => {
    const iframe = iframeRef.current;
    if (iframe?.src) {
      try {
        iframe.contentWindow?.location.reload();
      } catch {
        iframe.src = iframe.src;
      }
    }
  }, []);

  useEffect(() => {
    if (typeof import.meta.hot === 'undefined') return;
    import.meta.hot.on('vite:afterUpdate', reloadIframe);
    return () => import.meta.hot?.off('vite:afterUpdate', reloadIframe);
  }, [reloadIframe]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handler = () => reloadIframe();
    window.addEventListener('constants-saved', handler);
    return () => window.removeEventListener('constants-saved', handler);
  }, [reloadIframe]);

  useEffect(() => {
    if (!fixingPuzzle || fixProgress?.step !== 'screenshot') return;
    const id = setInterval(() => {
      setFixProgress((p) => (p?.step === 'screenshot' ? { ...p, elapsed: p.elapsed + 1 } : p));
    }, 1000);
    return () => clearInterval(id);
  }, [fixingPuzzle, fixProgress?.step]);

  const rotate = useCallback(() => {
    setWidth((w) => height);
    setHeight((h) => width);
  }, [width, height]);

  const applyPreset = useCallback((w: number, h: number) => {
    setWidth(w);
    setHeight(h);
  }, []);

  const host = typeof window !== 'undefined' ? window.location.hostname || '127.0.0.1' : '127.0.0.1';
  const simUrl = (() => {
    const p = new URLSearchParams(window.location.search);
    p.set('simulator', '1');
    p.delete('enableSimulator');
    p.delete('simW');
    p.delete('simH');
    p.delete('simScale');
    if (lang) p.set('lang', lang);
    else p.delete('lang');
    const qs = p.toString();
    return isValidCustomPort && customPortReady ? `http://${host}:${customPortNum}/?${qs}` : 'about:blank';
  })();

  const apiBase = isValidCustomPort ? `http://${host}:${customPortNum}` : '';

  if (isMobile) {
    return (
      <div className="device-simulator device-simulator-mobile">
        <div className="device-simulator-frame device-simulator-frame-fullscreen">
          <iframe
            ref={iframeRef}
            key={simUrl}
            src={simUrl}
            title="Game"
            style={{ width: '100%', height: '100%', border: 'none' }}
            className="device-simulator-iframe"
            allow="autoplay"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="device-simulator">
      <div className="device-simulator-toolbar">
        <label>W <input type="number" value={width} onChange={(e) => setWidth(Number(e.target.value) || 390)} min={200} max={2400} /></label>
        <label>H <input type="number" value={height} onChange={(e) => setHeight(Number(e.target.value) || 844)} min={200} max={2400} /></label>
        <button type="button" onClick={rotate} className="sim-rotate-btn" title="Rotate">↻ Rotate</button>
        <label className="sim-scale">
          Scale <input type="range" min={0.2} max={1} step={0.05} value={scale} onChange={(e) => setScale(Number(e.target.value))} />
          <span>{Math.round(scale * 100)}%</span>
        </label>
        <label className="sim-lang">
          Lang <select value={lang} onChange={(e) => setLang(e.target.value)} title="Simulate browser language">
            {LANG_OPTIONS.map((o) => <option key={o.value || 'browser'} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        <label className="sim-port" title="输入游戏端口号，如 8081、8082">
          Port{' '}
          <input type="number" value={customPort} onChange={(e) => setCustomPort(e.target.value)} placeholder="8081" min={1} max={65535} />
          {isValidCustomPort && !customPortReady && <span className="sim-project-starting">检测中…</span>}
        </label>
        <div className="sim-presets">
          {PRESETS.map((p) => <button key={p.name} type="button" onClick={() => applyPreset(p.w, p.h)} className="sim-preset-btn">{p.name}</button>)}
        </div>
        <button type="button" onClick={() => { const w = window.open(simUrl, 'simulator', `width=${width + 40},height=${height + 80},resizable=yes`); w?.focus(); }} className="sim-popup-btn">Open in new window</button>
        <a href={typeof window !== 'undefined' ? window.location.origin + (window.location.pathname || '/') : '#'} className="sim-fullscreen-link" target="_blank" rel="noreferrer">Open full screen ↗</a>
        <button type="button" onClick={() => setShowConstantsEditor((v) => !v)} className={`sim-constants-btn ${showConstantsEditor ? 'is-active' : ''}`} title="数值编辑">
          {showConstantsEditor ? '✕ 关闭' : '⚙ 数值编辑'}
        </button>
        <button
          type="button"
          className={`sim-fix-puzzle-btn ${fixingPuzzle ? 'is-loading' : ''} ${supportsRandom3Levels === false ? 'not-supported' : ''}`}
          title={
            supportsRandom3Levels === false
              ? '当前游戏不支持（需 ballsort 类 playable，含 preview 选关）'
              : '随机更新 3 个关卡（难度 1/5/9），需加载 ballsort 类 playable 且 Port 已连接'
          }
          disabled={fixingPuzzle || !apiBase || supportsRandom3Levels !== true}
          onClick={async () => {
            if (!apiBase || !iframeRef.current?.contentWindow) return;
            setFixingPuzzle(true);
            setFixProgress({ step: 'generate', elapsed: 0 });
            try {
              const done = new Promise<void>((resolve) => {
                const handler = (e: MessageEvent) => {
                  if (e.data?.type === 'simulator-random-3-levels-done') {
                    window.removeEventListener('message', handler);
                    resolve();
                  }
                };
                window.addEventListener('message', handler);
                iframeRef.current?.contentWindow.postMessage({ type: 'simulator-random-3-levels' }, '*');
                setTimeout(() => {
                  window.removeEventListener('message', handler);
                  resolve();
                }, 15000);
              });
              await done;
              reloadIframe();
              setFixProgress({ step: 'screenshot', elapsed: 0 });
              const screenshots = await captureLevelScreenshots(apiBase, (step, elapsed) => {
                setFixProgress((p) => (p ? { step, elapsed: elapsed ?? p.elapsed } : { step, elapsed: elapsed ?? 0 }));
              });
              if (Object.keys(screenshots).length > 0) {
                const configRes2 = await fetch(`${apiBase}/api/constants`);
                const config2 = configRes2.ok ? await configRes2.json() : {};
                const ssMap: Record<string, string> = {};
                for (const [k, v] of Object.entries(screenshots)) {
                  if (typeof v === 'string') ssMap[k] = v;
                }
                config2.LEVEL_PREVIEW_SCREENSHOTS = ssMap;
                await fetch(`${apiBase}/api/constants`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(config2),
                });
                iframeRef.current?.contentWindow?.postMessage({ type: 'level-screenshots-updated' }, '*');
              }
            } finally {
              setFixingPuzzle(false);
              setFixProgress(null);
            }
          }}
        >
          {fixingPuzzle ? (
            <span className="sim-fix-puzzle-progress">
              <span className="sim-fix-puzzle-text">
                {fixProgress?.step === 'generate' && '生成关卡…'}
                {fixProgress?.step === 'screenshot' && `截图中… ${fixProgress.elapsed}s`}
                {fixProgress?.step === 'done' && '完成'}
              </span>
              {fixProgress?.step === 'screenshot' && (
                <span
                  className="sim-fix-puzzle-bar"
                  style={{ width: `${Math.min(95, (fixProgress.elapsed / 12) * 100)}%` }}
                />
              )}
            </span>
          ) : (
            '编辑关卡'
          )}
        </button>
        <button type="button" className="sim-cv-download-btn" title="下载当前游戏画面截图" onClick={() => {
          try {
            const doc = iframeRef.current?.contentDocument;
            const canvas = doc?.querySelector('#game-container canvas, canvas') as HTMLCanvasElement | null;
            if (!canvas) return;
            const a = document.createElement('a');
            a.href = canvas.toDataURL('image/png');
            a.download = `screenshot-${Date.now()}.png`;
            a.click();
          } catch (e) {
            console.warn('[Simulator] Screenshot failed:', e);
          }
        }}>⬇ 下载截图</button>
      </div>
      <div className={`device-simulator-body ${showConstantsEditor ? 'has-editor' : ''}`}>
        <div className="device-simulator-frame">
          <div className="device-simulator-iframe-wrapper" style={{ transform: `scale(${scale})`, transformOrigin: 'center center' }}>
            <iframe ref={iframeRef} key={simUrl} src={simUrl} title="Device simulator" style={{ width, height }} className="device-simulator-iframe" allow="autoplay" />
          </div>
        </div>
        {showConstantsEditor && (
          <div className="device-simulator-editor">
            <ConstantsEditor apiBase={apiBase} />
          </div>
        )}
      </div>
    </div>
  );
}
