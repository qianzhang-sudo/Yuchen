/**
 * MRAID 2.0 标准类型定义
 * AppLovin平台支持MRAID 2.0
 */

declare global {
  interface Window {
    mraid?: MRAID;
    MRAID_ENV?: {
      sdk?: string;
      version?: string;
    };
  }
}

/**
 * MRAID 2.0 接口
 * 基于IAB MRAID 2.0规范
 */
export interface MRAID {
  // 基础方法
  getVersion(): string;
  getState(): MRAIDState;
  isViewable(): boolean;
  
  // 事件管理
  addEventListener(event: MRAIDEvent, listener: Function): void;
  removeEventListener(event: MRAIDEvent, listener: Function): void;
  
  // 广告操作
  open(url?: string): void;
  close(): void;
  
  // 扩展功能（MRAID 2.0）
  supports(feature: MRAIDFeature): boolean;
  
  // 尺寸和位置相关
  getPlacementType(): MRAIDPlacementType;
  getExpandProperties(): MRAIDExpandProperties;
  setExpandProperties(properties: Partial<MRAIDExpandProperties>): void;
  expand(url?: string): void;
  
  // 调整大小
  resize(): void;
  getResizeProperties(): MRAIDResizeProperties;
  setResizeProperties(properties: Partial<MRAIDResizeProperties>): void;
  
  // 方向锁定
  getOrientationProperties(): MRAIDOrientationProperties;
  setOrientationProperties(properties: Partial<MRAIDOrientationProperties>): void;
  
  // 获取当前位置
  getCurrentPosition(): MRAIDPosition;
  getDefaultPosition(): MRAIDPosition;
  getMaxSize(): MRAIDSize;
  getScreenSize(): MRAIDSize;
  
  // 日历和图片存储
  createCalendarEvent(parameters: object): void;
  storePicture(url: string): void;
  
  // 播放视频
  playVideo(url: string): void;
  
  // 使用自定义关闭按钮
  useCustomClose(useCustomClose: boolean): void;
}

/**
 * MRAID状态
 */
export type MRAIDState = 
  | 'loading'   // SDK正在加载
  | 'default'   // 广告已加载并准备就绪
  | 'expanded'  // 广告已展开
  | 'resized'   // 广告已调整大小
  | 'hidden';   // 广告已隐藏

/**
 * MRAID事件
 */
export type MRAIDEvent = 
  | 'ready'            // MRAID就绪
  | 'error'            // 错误发生
  | 'stateChange'      // 状态变化
  | 'viewableChange'   // 可见性变化
  | 'sizeChange';      // 尺寸变化

/**
 * MRAID支持的功能
 */
export type MRAIDFeature =
  | 'sms'              // 发送短信
  | 'tel'              // 拨打电话
  | 'calendar'         // 添加日历事件
  | 'storePicture'     // 存储图片
  | 'inlineVideo';     // 内联视频

/**
 * 广告放置类型
 */
export type MRAIDPlacementType = 
  | 'inline'           // 内联广告
  | 'interstitial';    // 插屏广告

/**
 * 展开属性
 */
export interface MRAIDExpandProperties {
  width: number;
  height: number;
  useCustomClose: boolean;
  isModal: boolean;
}

/**
 * 调整大小属性
 */
export interface MRAIDResizeProperties {
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  customClosePosition: MRAIDClosePosition;
  allowOffscreen: boolean;
}

/**
 * 方向属性
 */
export interface MRAIDOrientationProperties {
  allowOrientationChange: boolean;
  forceOrientation: MRAIDOrientation;
}

/**
 * 方向
 */
export type MRAIDOrientation = 
  | 'portrait'
  | 'landscape'
  | 'none';

/**
 * 关闭按钮位置
 */
export type MRAIDClosePosition = 
  | 'top-left'
  | 'top-right'
  | 'top-center'
  | 'bottom-left'
  | 'bottom-right'
  | 'bottom-center'
  | 'center';

/**
 * 位置信息
 */
export interface MRAIDPosition {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * 尺寸信息
 */
export interface MRAIDSize {
  width: number;
  height: number;
}

export {};
