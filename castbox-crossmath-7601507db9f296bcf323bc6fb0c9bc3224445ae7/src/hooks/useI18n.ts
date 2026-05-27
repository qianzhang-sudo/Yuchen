import { useState } from 'react';
import { i18n, t as translate, setLanguage as changeLanguage } from '../utils/i18n';

/**
 * React Hook for internationalization
 * 提供响应式的国际化功能
 */
export const useI18n = () => {
    const [language, setLanguageState] = useState(i18n.getCurrentLanguage());

    /**
     * 翻译函数
     */
    const t = (key: string): string => {
        return translate(key);
    };

    /**
     * 设置语言
     */
    const setLanguage = (newLanguage: string): void => {
        changeLanguage(newLanguage);
        setLanguageState(i18n.getCurrentLanguage());
    };

    /**
     * 获取当前语言
     */
    const getCurrentLanguage = (): string => {
        return language;
    };

    /**
     * 获取支持的语言列表
     */
    const getSupportedLanguages = (): string[] => {
        return i18n.getSupportedLanguages();
    };

    return {
        t,
        language,
        setLanguage,
        getCurrentLanguage,
        getSupportedLanguages
    };
};