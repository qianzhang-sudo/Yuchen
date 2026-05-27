import React, { useEffect, useState } from 'react';
import { getOutputConfigValueAsync } from '../utils/outputConfigLoader';
import { getLevelScreenshot } from '../game/config/level-config';
import './LevelPreview.css';

interface LevelPreviewProps {
  levelId: number;
  /** 截图更新版本，变化时重新拉取 */
  screenshotVersion?: number;
}

interface PreviewScreenshotOrientationConfig {
  scale?: number;
  offsetX?: number;
  offsetY?: number;
  objectPositionX?: number;
  objectPositionY?: number;
}

interface PreviewScreenshotConfig {
  portrait?: PreviewScreenshotOrientationConfig;
  landscape?: PreviewScreenshotOrientationConfig;
  /** @deprecated 旧版扁平结构，迁移时用作 portrait/landscape 默认值 */
  scale?: number;
  offsetX?: number;
  offsetY?: number;
  objectPositionX?: number;
  objectPositionY?: number;
}

/** 每关的 preview box 配置：横竖屏各自的 scale、offsetX/Y */
interface LevelPreviewBoxConfig {
  portrait?: PreviewScreenshotOrientationConfig;
  landscape?: PreviewScreenshotOrientationConfig;
}

function getOrientationConfig(cfg: PreviewScreenshotOrientationConfig | undefined) {
  return {
    scale: cfg?.scale ?? 1,
    offsetX: cfg?.offsetX ?? 0,
    offsetY: cfg?.offsetY ?? 0,
    objectPositionX: cfg?.objectPositionX ?? 50,
    objectPositionY: cfg?.objectPositionY ?? 50,
  };
}

function getPreviewScreenshotConfig(raw: PreviewScreenshotConfig | undefined, isPortrait: boolean) {
  const legacy = raw && 'scale' in raw && typeof (raw as { scale?: number }).scale === 'number';
  if (legacy) {
    const flat = raw as PreviewScreenshotOrientationConfig;
    return getOrientationConfig(flat);
  }
  const orient = isPortrait ? raw?.portrait : raw?.landscape;
  return getOrientationConfig(orient ?? raw?.portrait ?? raw?.landscape);
}

function getLevelPreviewBoxConfig(
  levelPreviewBox: Record<string, LevelPreviewBoxConfig> | undefined,
  globalPreview: PreviewScreenshotConfig | undefined,
  levelId: number,
  isPortrait: boolean
) {
  const perLevel = levelPreviewBox?.[String(levelId)];
  if (perLevel) {
    const orient = isPortrait ? perLevel.portrait : perLevel.landscape;
    return getOrientationConfig(orient ?? perLevel.portrait ?? perLevel.landscape);
  }
  return getPreviewScreenshotConfig(globalPreview, isPortrait);
}

function useIsPortrait() {
  const [isPortrait, setIsPortrait] = useState(
    () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth
  );
  useEffect(() => {
    const onResize = () => setIsPortrait(window.innerHeight > window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return isPortrait;
}

const LevelPreview: React.FC<LevelPreviewProps> = ({ levelId, screenshotVersion = 0 }) => {
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [levelPreviewBox, setLevelPreviewBox] = useState<Record<string, LevelPreviewBoxConfig> | null>(null);
  const [globalPreview, setGlobalPreview] = useState<PreviewScreenshotConfig | null>(null);
  const isPortrait = useIsPortrait();

  useEffect(() => {
    let cancelled = false;
    getLevelScreenshot(levelId).then((s) => {
      if (!cancelled) setScreenshot(s);
    });
    return () => { cancelled = true; };
  }, [levelId, screenshotVersion]);

  useEffect(() => {
    let cancelled = false;
    getOutputConfigValueAsync<Record<string, unknown>>('levelPreviewBox').then((box) => {
      if (!cancelled) setLevelPreviewBox((box as Record<string, LevelPreviewBoxConfig>) ?? null);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [levelId, screenshotVersion]);

  useEffect(() => {
    let cancelled = false;
    getOutputConfigValueAsync<PreviewScreenshotConfig>('previewScreenshot').then((cfg) => {
      if (!cancelled) setGlobalPreview(cfg ?? null);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [levelId, screenshotVersion]);

  const cfg = getLevelPreviewBoxConfig(
    levelPreviewBox ?? undefined,
    globalPreview ?? undefined,
    levelId,
    isPortrait
  );

  if (screenshot) {
    return (
      <div className="level-preview level-preview-screenshot">
        <div
          className="level-preview-screenshot-inner"
          style={{
            transform: `translate(${cfg.offsetX}%, ${cfg.offsetY}%) scale(${cfg.scale})`,
            transformOrigin: 'center center',
          }}
        >
          <img
            src={screenshot}
            alt=""
            className="level-preview-screenshot-img"
            style={{
              objectPosition: `${cfg.objectPositionX}% ${cfg.objectPositionY}%`,
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="level-preview level-preview-placeholder">
      <span className="level-preview-placeholder-text">{levelId}</span>
    </div>
  );
};

export default LevelPreview;
