import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './LevelSelect.css';
import icon from '../assets/icon.png';
import hand from '../assets/hand.png';
import chooseImg from '../assets/choose.png';
import playNowImg from '../assets/play-now.png';
import download from '../game/scenes/constants/download';
import LevelPreview from './LevelPreview';
import { Config, initLevelSelectConfig } from '../game/constants/LevelSelectConfig';
import { getOutputConfigValueAsync } from '../utils/outputConfigLoader';

export interface LevelSelectProps {
  onSelectLevel: (levelId: number) => void;
  /** 截图更新版本，变化时 LevelPreview 重新拉取 */
  screenshotVersion?: number;
}

interface HandState {
  x: number;
  y: number;
  visible: boolean;
}

/** width 根据视口适配，height = 屏幕高度 × 配置的 0-1 小数 */
function getPreviewSize(): { width: number; height: number } {
  if (typeof window === 'undefined') return { width: 120, height: 180 };
  const isPortrait = window.innerHeight > window.innerWidth;
  const widthRatio = isPortrait
    ? (Config.UI_CONFIG?.LEVEL_SELECT?.PREVIEW_WIDTH_RATIO_PORTRAIT ?? 0.15)
    : (Config.UI_CONFIG?.LEVEL_SELECT?.PREVIEW_WIDTH_RATIO_LANDSCAPE ?? 0.15);
  const heightRatio = isPortrait
    ? (Config.UI_CONFIG?.LEVEL_SELECT?.PREVIEW_HEIGHT_PORTRAIT ?? 0.15)
    : (Config.UI_CONFIG?.LEVEL_SELECT?.PREVIEW_HEIGHT_LANDSCAPE ?? 0.23);
  const width = Math.round(window.innerWidth * widthRatio);
  const height = Math.round(window.innerHeight * heightRatio);
  return { width, height };
}

/** 与 ballsort 一致：3 个关卡，arrow 的 difficulty 即 levelId（1/2/3） */
const LevelSelect: React.FC<LevelSelectProps> = ({ onSelectLevel, screenshotVersion = 0 }) => {
  const [previewSize, setPreviewSize] = useState(getPreviewSize);
  const previewWidth = previewSize.width;
  const previewHeight = previewSize.height;

  useEffect(() => {
    getOutputConfigValueAsync<Parameters<typeof initLevelSelectConfig>[0]>('levelSelect').then(
      (c) => {
        initLevelSelectConfig(c ?? undefined);
        setPreviewSize(getPreviewSize());
      }
    );
  }, []);

  useEffect(() => {
    const onResize = () => setPreviewSize(getPreviewSize());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const levels = useMemo(
    () => [
      { id: 1, difficulty: 1 },
      { id: 2, difficulty: 2 },
      { id: 3, difficulty: 3 },
    ],
    []
  );
  const levelCount = levels.length;

  const levelRefs = useRef<Array<HTMLDivElement | null>>([]);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const leftSectionRef = useRef<HTMLDivElement | null>(null);
  const rightSectionRef = useRef<HTMLDivElement | null>(null);
  const activeIndexRef = useRef(0);
  const [handState, setHandState] = useState<HandState>({
    x: 0,
    y: 0,
    visible: false,
  });
  const [currentCardIndex, setCurrentCardIndex] = useState<number>(-1);
  const [isSimulatingClick, setIsSimulatingClick] = useState(false);
  const handConfig = Config.UI_CONFIG.HAND_ANIMATION;
  const ls = Config.UI_CONFIG?.LEVEL_SELECT;
  const isPortrait = typeof window !== 'undefined' && window.innerHeight > window.innerWidth;
  const gameTitleFontSize = isPortrait
    ? (ls?.GAME_TITLE_FONT_SIZE_PORTRAIT ?? ls?.GAME_TITLE_FONT_SIZE ?? 6)
    : (ls?.GAME_TITLE_FONT_SIZE ?? 7);
  const playNowFontSize = isPortrait
    ? (ls?.PLAY_NOW_TEXT_FONT_SIZE_PORTRAIT ?? ls?.PLAY_NOW_TEXT_FONT_SIZE ?? 6)
    : (ls?.PLAY_NOW_TEXT_FONT_SIZE_LANDSCAPE ?? ls?.PLAY_NOW_TEXT_FONT_SIZE ?? 4);
  const playNowWidthRatio = isPortrait
    ? (ls?.PLAY_NOW_BUTTON_WIDTH_PORTRAIT ?? ls?.PLAY_NOW_BUTTON_WIDTH ?? 0.45)
    : (ls?.PLAY_NOW_BUTTON_WIDTH_LANDSCAPE ?? ls?.PLAY_NOW_BUTTON_WIDTH ?? 0.25);
  const playNowWidthPx =
    typeof window !== 'undefined' ? window.innerWidth * playNowWidthRatio : 200;
  const playNowOffsetY = isPortrait
    ? (ls?.PLAY_NOW_OFFSET_Y_PORTRAIT ?? ls?.PLAY_NOW_OFFSET_Y ?? 0)
    : (ls?.PLAY_NOW_OFFSET_Y_LANDSCAPE ?? ls?.PLAY_NOW_OFFSET_Y ?? 0);
  const chooseImageWidth = isPortrait
    ? (ls?.CHOOSE_IMAGE_WIDTH_PORTRAIT ?? ls?.CHOOSE_IMAGE_WIDTH ?? 45)
    : (ls?.CHOOSE_IMAGE_WIDTH_LANDSCAPE ?? ls?.CHOOSE_IMAGE_WIDTH ?? 35);
  const chooseOffsetY = isPortrait
    ? (ls?.CHOOSE_OFFSET_Y_PORTRAIT ?? ls?.CHOOSE_OFFSET_Y ?? 0)
    : (ls?.CHOOSE_OFFSET_Y_LANDSCAPE ?? ls?.CHOOSE_OFFSET_Y ?? 0);
  const breath = ls?.PLAY_NOW_BREATH;
  const breathEnabled = breath?.enabled !== false;
  const breathScale = breath?.scale ?? 1.08;
  const breathDurationMs = breath?.durationMs ?? 1200;
  const leftSectionOffsetXLandscape =
    Config.UI_CONFIG?.LEVEL_SELECT?.LEFT_SECTION_OFFSET_X_LANDSCAPE ??
    Config.UI_CONFIG?.LEVEL_SELECT?.LEFT_SECTION_OFFSET_X ??
    0;
  const leftSectionOffsetXPx = isPortrait
    ? (Config.UI_CONFIG?.LEVEL_SELECT?.LEFT_SECTION_OFFSET_X_PORTRAIT ?? 0)
    : (typeof window !== 'undefined' ? window.innerWidth * leftSectionOffsetXLandscape : 0);

  const updateHandPosition = useCallback((cardIndex: number) => {
    const gridEl = gridRef.current;
    const cardEl = levelRefs.current[cardIndex];

    if (!gridEl || !cardEl) {
      return false;
    }

    const gridRect = gridEl.getBoundingClientRect();
    const cardRect = cardEl.getBoundingClientRect();

    const targetLeft =
      cardRect.left - gridRect.left + cardRect.width * handConfig.offsetX;
    const targetTop =
      cardRect.top - gridRect.top + cardRect.height * handConfig.offsetY;

    setHandState({
      x: targetLeft,
      y: targetTop,
      visible: true,
    });
    activeIndexRef.current = cardIndex;

    return true;
  }, []);

  useEffect(() => {
    let moveTimer: number | null = null;
    let tapTimer: number | null = null;
    let pauseTimer: number | null = null;
    let kickoffTimer: number | null = null;
    let rafId: number | null = null;
    let highlightTimer: number | null = null;

    const runCycle = (index: number) => {
      setCurrentCardIndex(-1);
      if (highlightTimer) {
        window.clearTimeout(highlightTimer);
        highlightTimer = null;
      }
      const positioned = updateHandPosition(index);

      if (!positioned) {
        rafId = requestAnimationFrame(() => runCycle(index));
        return;
      }

      // 手指移动到位 → 等待 waitAfterMove → 点击
      moveTimer = window.setTimeout(() => {
        setIsSimulatingClick(true);
        highlightTimer = window.setTimeout(() => {
          setCurrentCardIndex(index);
          highlightTimer = null;
        }, 200);

        tapTimer = window.setTimeout(() => {
          if (highlightTimer) {
            window.clearTimeout(highlightTimer);
            highlightTimer = null;
          }
          setIsSimulatingClick(false);
          setCurrentCardIndex(-1);
          const nextIndex = (index + 1) % levelCount;

          pauseTimer = window.setTimeout(
            () => runCycle(nextIndex),
            handConfig.idleDuration
          );
        }, handConfig.tapDuration);
      }, handConfig.moveDuration + (handConfig.waitAfterMove ?? 0));
    };

    kickoffTimer = window.setTimeout(
      () => runCycle(activeIndexRef.current),
      500
    );

    return () => {
      if (moveTimer) window.clearTimeout(moveTimer);
      if (tapTimer) window.clearTimeout(tapTimer);
      if (pauseTimer) window.clearTimeout(pauseTimer);
      if (kickoffTimer) window.clearTimeout(kickoffTimer);
      if (highlightTimer) window.clearTimeout(highlightTimer);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [levelCount, updateHandPosition]);

  useEffect(() => {
    const handleResize = () => {
      updateHandPosition(activeIndexRef.current);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [updateHandPosition]);

  // #region agent log - landscape 元素位置调试 + LEFT_SECTION_OFFSET_X
  const leftSectionOffsetX = isPortrait
    ? (Config.UI_CONFIG?.LEVEL_SELECT?.LEFT_SECTION_OFFSET_X_PORTRAIT ?? Config.UI_CONFIG?.LEVEL_SELECT?.LEFT_SECTION_OFFSET_X ?? 0)
    : (Config.UI_CONFIG?.LEVEL_SELECT?.LEFT_SECTION_OFFSET_X_LANDSCAPE ?? Config.UI_CONFIG?.LEVEL_SELECT?.LEFT_SECTION_OFFSET_X ?? 0);
  useEffect(() => {
    const raw = {
      PORTRAIT: Config.UI_CONFIG?.LEVEL_SELECT?.LEFT_SECTION_OFFSET_X_PORTRAIT,
      LANDSCAPE: Config.UI_CONFIG?.LEVEL_SELECT?.LEFT_SECTION_OFFSET_X_LANDSCAPE,
      FALLBACK: Config.UI_CONFIG?.LEVEL_SELECT?.LEFT_SECTION_OFFSET_X,
    };
    console.log('[LevelSelect LEFT_SECTION_OFFSET_X]', JSON.stringify({ isPortrait, leftSectionOffsetX, raw }));
  }, [isPortrait, leftSectionOffsetX]);
  useEffect(() => {
    const t = setTimeout(() => {
      const w = typeof window !== 'undefined' ? window.innerWidth : 0;
      const h = typeof window !== 'undefined' ? window.innerHeight : 0;
      const portrait = h > w;
      const data: Record<string, unknown> = {
        viewport: { w, h },
        isPortrait: portrait,
        orientation: portrait ? 'portrait' : 'landscape',
        leftSectionOffsetX,
      };
      if (!portrait && leftSectionRef.current) {
        const r = leftSectionRef.current.getBoundingClientRect();
        data.leftSection = { x: r.x, y: r.y, width: r.width, height: r.height };
      }
      if (!portrait && rightSectionRef.current) {
        const r = rightSectionRef.current.getBoundingClientRect();
        data.rightSection = { x: r.x, y: r.y, width: r.width, height: r.height };
      }
      if (!portrait && gridRef.current) {
        const r = gridRef.current.getBoundingClientRect();
        data.levelSelectGrid = { x: r.x, y: r.y, width: r.width, height: r.height };
      }
      if (!portrait && levelRefs.current[0]) {
        const r = levelRefs.current[0]!.getBoundingClientRect();
        data.firstLevelCard = { x: r.x, y: r.y, width: r.width, height: r.height };
      }
      const leftPlayNow = document.querySelector('.play-now-wrapper.landscape-only');
      if (!portrait && leftPlayNow) {
        const r = leftPlayNow.getBoundingClientRect();
        data.playNowLandscape = { x: r.x, y: r.y, width: r.width, height: r.height };
      }
      const gameTitle = document.querySelector('.left-section .game-title');
      if (!portrait && gameTitle) {
        const r = gameTitle.getBoundingClientRect();
        data.gameTitle = { x: r.x, y: r.y, width: r.width, height: r.height };
      }
      console.log('[LevelSelect landscape layout]', JSON.stringify(data, null, 2));
    }, 300);
    return () => clearTimeout(t);
  }, [previewSize, isPortrait, leftSectionOffsetX]);
  // #endregion

  const handPointerClassName = [
    'hand-pointer',
    handState.visible ? 'is-visible' : '',
    isSimulatingClick ? 'is-tapping' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const handlePlayNow = useCallback(() => {
    download();
  }, []);

  return (
    <div className="level-select-container">
      <div className="level-select-content">
        <div
          ref={leftSectionRef}
          className="left-section"
          style={{
            transform: `translateX(${leftSectionOffsetXPx}px)`,
          }}
        >
          <div
            className="game-logo-section"
            style={{
              transform: `translate(${Config.UI_CONFIG?.LEVEL_SELECT?.LOGO_OFFSET_X ?? 0}px, ${Config.UI_CONFIG?.LEVEL_SELECT?.LOGO_OFFSET_Y ?? 0}px)`,
            }}
          >
            <div className="game-icon-wrapper" style={{ ['--logo-scale' as string]: String(Config.UI_CONFIG?.LEVEL_SELECT?.LOGO_SCALE ?? 1.08) }}>
              <img src={icon} alt="Game Icon" className="game-icon" />
            </div>
            <h2
              className="game-title"
              style={{
                color: ls?.GAME_TITLE_COLOR ?? '#000',
                fontSize: `${gameTitleFontSize}vmin`,
                fontFamily: ls?.GAME_TITLE_FONT_FAMILY ?? 'system-ui, sans-serif',
              }}
            >
              Arrow Puzzle
            </h2>
          </div>
          <div
            className="play-now-wrapper landscape-only"
            style={playNowOffsetY !== 0 ? { transform: `translateY(${playNowOffsetY}px)` } : undefined}
          >
            <button
              className="play-now-btn"
              onClick={handlePlayNow}
              style={{ width: `${playNowWidthPx}px` }}
            >
            <span
              className="play-now-btn-inner"
              style={
                breathEnabled
                  ? {
                      ['--play-now-breath-scale' as string]: String(breathScale),
                      ['--play-now-breath-duration' as string]: `${breathDurationMs / 1000}s`,
                      animation: 'play-now-breathe var(--play-now-breath-duration) ease-in-out infinite',
                    }
                  : undefined
              }
            >
              <img src={playNowImg} alt="Play Now" className="play-now-bg" />
              <span
                className="play-now-text"
                style={{
                  color: ls?.PLAY_NOW_TEXT_COLOR ?? '#ffffff',
                  fontSize: `${playNowFontSize}vmin`,
                  fontFamily: ls?.PLAY_NOW_TEXT_FONT_FAMILY ?? 'system-ui, sans-serif',
                }}
              >
                PLAY NOW
              </span>
            </span>
            </button>
          </div>
        </div>

        <div
          ref={rightSectionRef}
          className="right-section"
          style={{
            transform: `translateX(${isPortrait
              ? (Config.UI_CONFIG?.LEVEL_SELECT?.RIGHT_SECTION_OFFSET_X_PORTRAIT ?? Config.UI_CONFIG?.LEVEL_SELECT?.RIGHT_SECTION_OFFSET_X ?? 0)
              : (Config.UI_CONFIG?.LEVEL_SELECT?.RIGHT_SECTION_OFFSET_X_LANDSCAPE ?? Config.UI_CONFIG?.LEVEL_SELECT?.RIGHT_SECTION_OFFSET_X ?? 0)
            }px)`,
          }}
        >
          <div
            className="level-title-wrapper"
            style={chooseOffsetY !== 0 ? { transform: `translateY(${chooseOffsetY}px)` } : undefined}
          >
            <div className="level-select-title">
              <img
                src={chooseImg}
                alt="Choose the next level"
                className="choose-bg"
                style={{ width: `${chooseImageWidth}vmin` }}
              />
              <span
                className="choose-text"
                style={{
                  color: ls?.CHOOSE_TEXT_COLOR ?? '#000000',
                  fontSize: `${ls?.CHOOSE_TEXT_FONT_SIZE ?? 3.5}vmin`,
                  fontFamily: ls?.CHOOSE_TEXT_FONT_FAMILY ?? 'system-ui, sans-serif',
                }}
              >
                Choose the next level
              </span>
            </div>
          </div>

          <div className="level-select-grid" ref={gridRef}>
            {levels.map((level, index) => {
              const cardClassName = [
                'level-card',
                currentCardIndex === index ? 'is-highlighted' : '',
                isSimulatingClick && currentCardIndex === index
                  ? 'is-pressed'
                  : '',
              ]
                .filter(Boolean)
                .join(' ');

              const borderWidth = ls?.PREVIEW_BORDER_WIDTH ?? 2;
              const borderColor = ls?.PREVIEW_BORDER_COLOR ?? '#ffffff';
              const borderRadius = ls?.PREVIEW_BORDER_RADIUS ?? 8;

              return (
                <div
                  key={level.id}
                  className={cardClassName}
                  ref={(el) => {
                    levelRefs.current[index] = el;
                  }}
                  onClick={() => onSelectLevel(level.difficulty)}
                  style={{
                    width: previewWidth,
                    height: previewHeight,
                    border: `${borderWidth}px solid ${borderColor}`,
                    borderRadius: `${borderRadius}px`,
                  }}
                >
                  <div className="level-image-wrapper">
                    <LevelPreview levelId={level.difficulty} screenshotVersion={screenshotVersion} />
                  </div>
                </div>
              );
            })}
            <div
              className={handPointerClassName}
              style={{
                transform: `translate(calc(${handState.x}px - 55%), calc(${handState.y}px - 20%)) rotate(-6deg)`,
                ['--hand-move-transition' as string]: `${handConfig.handMoveTransition}s`,
                ['--hand-tap-duration' as string]: `${handConfig.handTapDuration}s`,
              }}
            >
              <img src={hand} alt="Hand" className="hand-icon" />
            </div>
          </div>

          <div
            className="play-now-wrapper portrait-only"
            style={playNowOffsetY !== 0 ? { transform: `translateY(${playNowOffsetY}px)` } : undefined}
          >
            <button
              className="play-now-btn"
              onClick={handlePlayNow}
              style={{ width: `${playNowWidthPx}px` }}
            >
            <span
              className="play-now-btn-inner"
              style={
                breathEnabled
                  ? {
                      ['--play-now-breath-scale' as string]: String(breathScale),
                      ['--play-now-breath-duration' as string]: `${breathDurationMs / 1000}s`,
                      animation: 'play-now-breathe var(--play-now-breath-duration) ease-in-out infinite',
                    }
                  : undefined
              }
            >
              <img src={playNowImg} alt="Play Now" className="play-now-bg" />
              <span
                className="play-now-text"
                style={{
                  color: ls?.PLAY_NOW_TEXT_COLOR ?? '#ffffff',
                  fontSize: `${playNowFontSize}vmin`,
                  fontFamily: ls?.PLAY_NOW_TEXT_FONT_FAMILY ?? 'system-ui, sans-serif',
                }}
              >
                PLAY NOW
              </span>
            </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LevelSelect;
