import { useState, useEffect } from 'react';
import iconFullImg from '../game/assets/images/icon-full.png';
import './PreloadScreen.css';

interface PreloadScreenProps {
    onFadeOutComplete?: () => void;
    shouldFadeOut?: boolean;
}

/**
 * 预加载画面组件
 * 显示游戏图标加载动画，支持淡出效果
 */
const PreloadScreen = ({ onFadeOutComplete, shouldFadeOut = false }: PreloadScreenProps) => {
    const [isFadingOut, setIsFadingOut] = useState(false);

    useEffect(() => {
        if (shouldFadeOut && !isFadingOut) {
            setIsFadingOut(true);
            // 淡出动画完成后通知父组件
            const timer = setTimeout(() => {
                onFadeOutComplete?.();
            }, 500); // 与CSS transition时间一致
            
            return () => clearTimeout(timer);
        }
    }, [shouldFadeOut, isFadingOut, onFadeOutComplete]);

    return (
        <div className={`preload-screen ${isFadingOut ? 'fade-out' : ''}`}>
            <div className="preload-content">
                <img
                    src={iconFullImg}
                    alt="Game Icon"
                    className="preload-icon"
                />
            </div>
        </div>
    );
};

export default PreloadScreen;