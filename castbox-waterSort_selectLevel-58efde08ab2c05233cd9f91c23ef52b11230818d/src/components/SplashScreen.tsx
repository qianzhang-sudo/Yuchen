import React, { useState, useEffect, useRef } from 'react';
import { AssetKeys } from '@/constants/assets';
import './SplashScreen.css';

// 显式导入所有需要的图片资源
import splashLandscape from '@/assets/images/splash/splash-landscape.png';
import splashPortrait from '@/assets/images/splash/splash-portrait.png';
import liquidFlowLandscape from '@/assets/images/splash/liquid-flow-landscape.png';
import liquidFlowPortrait from '@/assets/images/splash/liquid-flow-portrait.png';
import textTitleMain from '@/assets/images/text/title-main.png';
import textInstruction from '@/assets/images/text/instruction.png';
import uiClickCircle from '@/assets/images/ui/click-circle.png';
import uiFinger from '@/assets/images/ui/finger.png';

interface SplashScreenProps {
  onComplete: () => void;
}

type AnimationPhase = 'waiting' | 'liquid-falling' | 'background-hiding' | 'complete';

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [animationPhase, setAnimationPhase] = useState<AnimationPhase>('waiting');
  const [isLandscape, setIsLandscape] = useState(window.innerWidth > window.innerHeight);
  const [isClicked, setIsClicked] = useState(false);

  // 监听屏幕方向变化
  useEffect(() => {
    const handleResize = () => {
      setIsLandscape(window.innerWidth > window.innerHeight);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // 处理点击事件
  const handleClick = () => {
    if (animationPhase !== 'waiting' || isClicked) return;
    
    setIsClicked(true);
    setAnimationPhase('liquid-falling');
    
    // 立即隐藏背景图片和文字，让游戏场景可见
    // 不需要延迟，因为我们希望液体下落时就能看到游戏场景
  };

  // 处理动画结束事件
  const handleAnimationEnd = (animationName: string) => {
    switch (animationName) {
      case 'liquidFall':
        // 液体动画结束时调用onComplete，隐藏整个开场动画
        onComplete();
        break;
    }
  };

  // 根据屏幕方向获取对应的资源
  const getSplashBackground = () => {
    return isLandscape ? splashLandscape : splashPortrait;
  };

  const getLiquidFlow = () => {
    return isLandscape ? liquidFlowLandscape : liquidFlowPortrait;
  };

  return (
    <div 
      className={`splash-screen ${animationPhase} ${isLandscape ? 'landscape' : 'portrait'}`} 
      onClick={handleClick}
    >
      {/* 背景图片 */}
      <div className="splash-background">
        <img
          src={getSplashBackground()}
          alt="Splash Background"
        />
      </div>

      {/* 标题文字 - 使用CSS类控制淡出效果 */}
      <div className={`splash-title ${isClicked ? 'fade-out' : ''}`}>
        <img src={textTitleMain} alt="Game Title" />
      </div>

      {/* 点击提示文字 - 使用CSS类控制淡出效果 */}
      <div className={`splash-instruction ${isClicked ? 'fade-out' : ''}`}>
        <img src={textInstruction} alt="Tap to Start" />
      </div>

      {/* 点击手势指示 */}
      <div className={`click-gesture ${isClicked ? 'hide' : ''}`}>
        {/* 点击圆圈 */}
        <div className="click-circle">
          <img src={uiClickCircle} alt="Click Circle" />
        </div>
        {/* 手指图标 */}
        <div className="finger-icon">
          <img src={uiFinger} alt="Finger" />
        </div>
      </div>

      {/* 流动液体 */}
      <div
        className={`flowing-liquid ${isClicked ? 'animate' : ''}`}
        style={{
          backgroundImage: `url(${getLiquidFlow()})`
        }}
        onAnimationEnd={(e) => {
          if (e.animationName === 'liquidFall') {
            handleAnimationEnd('liquidFall');
          }
        }}
      />

    </div>
  );
};

export default SplashScreen;