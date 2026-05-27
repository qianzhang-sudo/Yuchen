import React, { useEffect, useState } from 'react';
import './ProductPopup.css';
import iconLogo from '../game/assets/images/icon-logo.jpg';
import { useI18n } from '../hooks/useI18n';

interface ProductPopupProps {
    isVisible: boolean;
    onInstall: () => void;
    onClick: () => void;
}

const ProductPopup: React.FC<ProductPopupProps> = ({ isVisible, onInstall, onClick }) => {
    const [isAnimating, setIsAnimating] = useState(false);
    const { t } = useI18n();

    useEffect(() => {
        if (isVisible) {
            // 延迟一帧触发动画，确保过渡效果生效
            requestAnimationFrame(() => {
                setIsAnimating(true);
            });
        } else {
            setIsAnimating(false);
        }
    }, [isVisible]);

    if (!isVisible && !isAnimating) {
        return null;
    }

    const handleInstall = () => {
        onInstall();
    };

    const handleAnyClick = () => {
        // 点击任意位置都调用下载
        onClick();
    };

    return (
        <div
            className={`product-popup-overlay ${isAnimating ? 'active' : ''}`}
            onClick={handleAnyClick}
        >
            <div className="product-popup-container">
                {/* 产品图标 */}
                <img
                    src={iconLogo}
                    alt="Crossmath Logo"
                    className="product-icon"
                />

                {/* 产品名称 */}
                <h1 className="product-title">CrossMath</h1>

                {/* 安装按钮 */}
                <button
                    className="install-button"
                    onClick={handleInstall}
                >
                    <span className="install-text">{t('install')}</span>
                </button>
            </div>
        </div>
    );
};

export default ProductPopup;