import React, { useState, useEffect } from 'react';
import { EventBus } from '@/game/EventBus';
import modalLandscape from '@/assets/images/ui/modal-landscape.png';
import modalPortrait from '@/assets/images/ui/modal-portrait.png';
import productInfo from '@/assets/images/ui/product-info.png';

interface PopupState {
  visible: boolean;
  onClose?: () => void;
}

const GamePopup: React.FC = () => {
  const [popupState, setPopupState] = useState<PopupState>({
    visible: false
  });
  const [isLandscape, setIsLandscape] = useState(window.innerWidth > window.innerHeight);

  useEffect(() => {
    // 监听显示弹窗事件
    const handleShowPopup = (onClose?: () => void) => {
      setPopupState({
        visible: true,
        onClose
      });
    };

    // 监听隐藏弹窗事件
    const handleHidePopup = () => {
      setPopupState(prev => ({ ...prev, visible: false }));
    };

    // 监听屏幕方向变化
    const handleResize = () => {
      setIsLandscape(window.innerWidth > window.innerHeight);
    };

    EventBus.on('show-popup', handleShowPopup);
    EventBus.on('hide-popup', handleHidePopup);
    window.addEventListener('resize', handleResize);

    return () => {
      EventBus.off('show-popup', handleShowPopup);
      EventBus.off('hide-popup', handleHidePopup);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const handleClose = () => {
    // 播放音效
    EventBus.emit('play-sound', 'sound-glass');

    // 执行回调
    if (popupState.onClose) {
      popupState.onClose();
    }

    // 隐藏弹窗
    setPopupState(prev => ({ ...prev, visible: false }));

    // 通知 Phaser 弹窗已关闭
    EventBus.emit('popup-closed');
  };

  if (!popupState.visible) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      onClick={handleClose}
      style={{
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        animation: 'fadeIn 0.3s ease-out'
      }}
    >
      <div
        className="relative"
        style={{
          animation: 'bounceIn 0.5s ease-out',
          maxWidth: '90%',
          maxHeight: '90%'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 背景图片 */}
        <img
          src={isLandscape ? modalLandscape : modalPortrait}
          alt="Modal Background"
          className="w-full h-auto cursor-pointer"
          onClick={handleClose}
          style={{
            imageRendering: 'crisp-edges'
          }}
        />

        {/* 产品信息 */}
        <img
          src={productInfo}
          alt="Product Info"
          className="absolute cursor-pointer"
          onClick={handleClose}
          style={{
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: isLandscape ? '60%' : '70%',
            imageRendering: 'crisp-edges'
          }}
        />
      </div>

      <style jsx>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes bounceIn {
          0% {
            transform: scale(0.1);
            opacity: 0;
          }
          60% {
            transform: scale(1.05);
            opacity: 1;
          }
          100% {
            transform: scale(1);
          }
        }
      `}</style>
    </div>
  );
};

export default GamePopup;