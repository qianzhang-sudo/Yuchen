import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import video169 from '@/assets/169.mp4';
import video916 from '@/assets/916.mp4';
import './IntroVideo.css';

/** 美人鱼关 levelId */
export const MERMAID_LEVEL_ID = 1;

interface IntroVideoProps {
  /** 为 true 时不渲染（如编辑器模式） */
  skip?: boolean;
  /** 点击触发模式：不自动播放，等待 playVideo() 调用（用于选关后播放） */
  playOnDemand?: boolean;
  /** 播放结束回调 */
  onEnded?: () => void;
}

export interface IntroVideoHandle {
  playVideo: () => void;
}

/** 横屏用 169.mp4，竖屏用 916.mp4 */
function getVideoSrcForOrientation(): string {
  if (typeof window === 'undefined') return video916;
  return window.innerWidth > window.innerHeight ? video169 : video916;
}

/**
 * 可玩广告开场视频：横屏播 169.mp4，竖屏播 916.mp4，播放完淡出；播放中横竖屏切换会切换对应视频
 */
export const IntroVideo = forwardRef<IntroVideoHandle, IntroVideoProps>(function IntroVideo(
  { skip = false, playOnDemand = false, onEnded: onEndedProp },
  ref
) {
  const [visible, setVisible] = useState(!playOnDemand);
  const [fading, setFading] = useState(false);
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useImperativeHandle(ref, () => ({
    playVideo() {
      const video = videoRef.current;
      if (!video || !videoSrc) return;
      setVisible(true);
      video.muted = true;
      video.playsInline = true;
      video.play().catch(() => setVisible(false));
    },
  }), [videoSrc]);

  // 入场时根据当前横竖屏选定视频
  useLayoutEffect(() => {
    if (!skip && (visible || playOnDemand)) {
      setVideoSrc(getVideoSrcForOrientation());
    }
  }, [skip, visible, playOnDemand]);

  // 播放中监听 resize，横竖屏变化时切换视频
  useEffect(() => {
    if (skip || !visible || fading) return;
    const onResize = () => {
      const nextSrc = getVideoSrcForOrientation();
      setVideoSrc((prev) => (prev !== nextSrc ? nextSrc : prev));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [skip, visible, fading]);

  // 选定视频后加载；playOnDemand 时不自动播放，等待 playVideo() 调用
  useEffect(() => {
    if (skip || !videoSrc) return;
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;
    video.playsInline = true;
    video.load();
    if (!playOnDemand) {
      video.play().catch(() => setVisible(false));
    }
  }, [skip, videoSrc, playOnDemand]);

  const handleEnded = () => {
    onEndedProp?.(); // 先隐藏选关页、显示游戏，淡出时露出游戏画面
    setFading(true);
    setTimeout(() => {
      setVisible(false);
    }, 500);
  };

  if (skip || !videoSrc) return null;
  if (!visible && !playOnDemand) return null;

  return (
    <div
      className={`intro-video-wrap ${fading ? 'intro-video-fade-out' : ''} ${playOnDemand && !visible ? 'intro-video-hidden' : ''} ${visible ? 'intro-video-playing' : ''}`}
      aria-hidden
    >
      <video
        ref={videoRef}
        className="intro-video"
        src={videoSrc}
        muted
        playsInline
        autoPlay={!playOnDemand}
        onEnded={handleEnded}
      />
    </div>
  );
});
