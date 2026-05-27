/**
 * 国际化管理器
 * 支持多语言文案管理和自动语言检测
 */

// 语言代码映射
const LANGUAGE_MAP: { [key: string]: string } = {
    'en': 'en',           // 英语
    'en-US': 'en',        // 英语(美国)
    'en-GB': 'en',        // 英语(英国)
    'af': 'af',           // 南非语
    'sq': 'sq',           // 阿尔巴尼亚语
    'am': 'am',           // 阿姆哈拉语
    'ar': 'ar',           // 阿拉伯语
    'hy': 'hy_AM',        // 亚美尼亚语
    'az': 'az_AZ',        // 阿塞拜疆语
    'be': 'be',           // 白俄罗斯语
    'bn': 'bn_BD',        // 孟加拉语
    'eu': 'eu_ES',        // 巴斯克语
    'bg': 'bg',           // 保加利亚语
    'my': 'my_MM',        // 缅甸语
    'ca': 'ca',           // 加泰罗语
    'zh': 'zh_CN',        // 中文(简体)
    'zh-CN': 'zh_CN',     // 中文(简体)
    'zh-TW': 'zh_TW',     // 中文(繁体)
    'zh-HK': 'zh_HK',     // 中文(香港)
    'hr': 'hr',           // 克罗地亚语
    'cs': 'cs_CZ',        // 捷克语
    'da': 'da_DK',        // 丹麦语
    'nl': 'nl_NL',        // 荷兰语
    'et': 'et',           // 爱沙尼亚语
    'fil': 'fil',         // 菲律宾语
    'fi': 'fi_FI',        // 芬兰语
    'fr': 'fr_FR',        // 法语(法国)
    'fr-CA': 'fr_CA',     // 法语(加拿大)
    'gl': 'gl',           // 加里西亚语
    'ka': 'ka_GE',        // 格鲁吉亚语
    'de': 'de_DE',        // 德语
    'el': 'el_GR',        // 希腊语
    'gu': 'gu',           // 古吉拉特语
    'he': 'he_IL',        // 希伯来语
    'hi': 'hi',           // 印地语
    'hu': 'hu_HU',        // 匈牙利语
    'is': 'is_IS',        // 冰岛语
    'id': 'id',           // 印度尼西亚语
    'it': 'it_IT',        // 意大利语
    'ja': 'ja_JP',        // 日语
    'kn': 'kn_IN',        // 卡纳拉语
    'kk': 'kk',           // 哈萨克语
    'km': 'km_KH',        // 高棉语
    'ko': 'ko_KR',        // 朝鲜语
    'ky': 'ky_KG',        // 吉尔吉斯语
    'lo': 'lo_LA',        // 老挝语
    'lv': 'lv',           // 拉脱维亚语
    'lt': 'lt',           // 立陶宛语
    'mk': 'mk_MK',        // 马其顿语
    'ms': 'ms_MY',        // 马来语(马来西亚)
    'ml': 'ml_IN',        // 马拉雅拉姆语
    'mr': 'mr_IN',        // 马拉地语
    'mn': 'mn_MN',        // 蒙古语
    'ne': 'ne_NP',        // 尼泊尔语
    'no': 'no_NO',        // 挪威语
    'fa': 'fa',           // 波斯语
    'pl': 'pl_PL',        // 波兰语
    'pt': 'pt_PT',        // 葡萄牙语(葡萄牙)
    'pt-BR': 'pt_BR',     // 葡萄牙语(巴西)
    'pa': 'pa',           // 旁遮普语
    'ro': 'ro',           // 罗马尼亚语
    'ru': 'ru_RU',        // 俄语
    'sr': 'sr',           // 塞尔维亚语
    'si': 'si_LK',        // 僧伽罗语
    'sk': 'sk',           // 斯洛伐克语
    'sl': 'sl',           // 斯洛文尼亚语
    'es': 'es_ES',        // 西班牙语(西班牙)
    'es-US': 'es_US',     // 西班牙语(美国)
    'es-MX': 'es_419',    // 西班牙语(拉美)
    'sw': 'sw',           // 斯瓦希里语
    'sv': 'sv_SE',        // 瑞典语
    'tl': 'tl',           // 塔加路语
    'ta': 'ta_IN',        // 泰米尔语
    'te': 'te_IN',        // 泰卢固语
    'th': 'th',           // 泰语
    'tr': 'tr_TR',        // 土耳其语
    'uk': 'uk',           // 乌克兰语
    'ur': 'ur',           // 乌尔都语
    'vi': 'vi',           // 越南语
    'zu': 'zu'            // 祖鲁语
};

// 翻译配置
const TRANSLATIONS: { [key: string]: { [key: string]: string } } = {
    en: {
        install: 'Install',
        subtitle: 'Can you solve this level?',
        yourBrain: 'Your Brain',
        age: 'Age:'
    },
    af: {
        install: 'Installeer',
        subtitle: 'Kan jy hierdie vlak oplos?',
        yourBrain: 'Jou brein',
        age: 'Ouderdom:'
    },
    sq: {
        install: 'Instalo',
        subtitle: 'A mund ta zgjidhni këtë nivel?',
        yourBrain: 'Truri yt',
        age: 'Mosha:'
    },
    am: {
        install: 'ጫን',
        subtitle: 'ይህንን ደረጃ መፍታት ይችላሉ?',
        yourBrain: 'የእርስዎ አእምሮ',
        age: 'ዕድሜ:'
    },
    ar: {
        install: 'تثبيت',
        subtitle: 'هل يمكنك حل هذا المستوى؟',
        yourBrain: 'دماغك',
        age: 'العمر:'
    },
    hy_AM: {
        install: 'Տեղադրել',
        subtitle: 'Կարո՞ղ եք լուծել այս մակարդակը:',
        yourBrain: 'Ձեր ուղեղը',
        age: 'Տարիք:'
    },
    az_AZ: {
        install: 'Quraşdır',
        subtitle: 'Bu səviyyəni həll edə bilərsinizmi?',
        yourBrain: 'Beyniniz',
        age: 'Yaş:'
    },
    be: {
        install: 'Усталяваць',
        subtitle: 'Ці можаце вы вырашыць гэты ўзровень?',
        yourBrain: 'Ваш мозг',
        age: 'Узрост:'
    },
    bn_BD: {
        install: 'ইনস্টল',
        subtitle: 'আপনি কি এই স্তরটি সমাধান করতে পারেন?',
        yourBrain: 'আপনার মস্তিষ্ক',
        age: 'বয়স:'
    },
    eu_ES: {
        install: 'Instalatu',
        subtitle: 'Maila hau konpon dezakezu?',
        yourBrain: 'Zure burua',
        age: 'Adina:'
    },
    bg: {
        install: 'Инсталирай',
        subtitle: 'Можете ли да решите това ниво?',
        yourBrain: 'Вашият мозък',
        age: 'Възраст:'
    },
    my_MM: {
        install: 'တပ်ဆင်မည်',
        subtitle: 'ဒီအဆင့်ကို ဖြေရှင်းနိုင်မလား?',
        yourBrain: 'သင့်ဦးနှောက်',
        age: 'အသက်:'
    },
    ca: {
        install: 'Instal·la',
        subtitle: 'Pots resoldre aquest nivell?',
        yourBrain: 'El teu cervell',
        age: 'Edat:'
    },
    zh_CN: {
        install: '安装',
        subtitle: '你能解开这一关吗？',
        yourBrain: '你的大脑',
        age: '年龄:'
    },
    zh_TW: {
        install: '安裝',
        subtitle: '你能解開這一關嗎？',
        yourBrain: '你的大腦',
        age: '年齡:'
    },
    zh_HK: {
        install: '安裝',
        subtitle: '你能解開這一關嗎？',
        yourBrain: '你的大腦',
        age: '年齡:'
    },
    hr: {
        install: 'Instaliraj',
        subtitle: 'Možete li riješiti ovu razinu?',
        yourBrain: 'Vaš mozak',
        age: 'Dob:'
    },
    cs_CZ: {
        install: 'Instalovat',
        subtitle: 'Dokážete vyřešit tuto úroveň?',
        yourBrain: 'Váš mozek',
        age: 'Věk:'
    },
    da_DK: {
        install: 'Installer',
        subtitle: 'Kan du løse dette niveau?',
        yourBrain: 'Din hjerne',
        age: 'Alder:'
    },
    nl_NL: {
        install: 'Installeren',
        subtitle: 'Kun je dit niveau oplossen?',
        yourBrain: 'Je brein',
        age: 'Leeftijd:'
    },
    et: {
        install: 'Paigalda',
        subtitle: 'Kas suudad selle taseme lahendada?',
        yourBrain: 'Teie aju',
        age: 'Vanus:'
    },
    fil: {
        install: 'I-install',
        subtitle: 'Masosolusyunan mo ba ang level na ito?',
        yourBrain: 'Ang iyong utak',
        age: 'Edad:'
    },
    fi_FI: {
        install: 'Asenna',
        subtitle: 'Voitko ratkaista tämän tason?',
        yourBrain: 'Aivosi',
        age: 'Ikä:'
    },
    fr_FR: {
        install: 'Installer',
        subtitle: 'Pouvez-vous résoudre ce niveau ?',
        yourBrain: 'Votre cerveau',
        age: 'Âge:'
    },
    fr_CA: {
        install: 'Installer',
        subtitle: 'Pouvez-vous résoudre ce niveau ?',
        yourBrain: 'Votre cerveau',
        age: 'Âge:'
    },
    gl: {
        install: 'Instalar',
        subtitle: 'Podes resolver este nivel?',
        yourBrain: 'O teu cerebro',
        age: 'Idade:'
    },
    ka_GE: {
        install: 'დაყენება',
        subtitle: 'შეძლებთ ამ დონის გადაჭრას?',
        yourBrain: 'თქვენი ტვინი',
        age: 'ასაკი:'
    },
    de_DE: {
        install: 'Installieren',
        subtitle: 'Können Sie dieses Level lösen?',
        yourBrain: 'Dein Gehirn',
        age: 'Alter:'
    },
    el_GR: {
        install: 'Εγκατάσταση',
        subtitle: 'Μπορείτε να λύσετε αυτό το επίπεδο;',
        yourBrain: 'Ο εγκέφαλός σου',
        age: 'Ηλικία:'
    },
    gu: {
        install: 'ઇન્સ્ટૉલ',
        subtitle: 'શું તમે આ સ્તરને ઉકેલી શકો છો?',
        yourBrain: 'તમારું મગજ',
        age: 'ઉંમર:'
    },
    he_IL: {
        install: 'התקן',
        subtitle: 'האם תוכל לפתור את השלב הזה?',
        yourBrain: 'המוח שלך',
        age: 'גיל:'
    },
    hi: {
        install: 'इंस्टॉल',
        subtitle: 'क्या आप इस स्तर को हल कर सकते हैं?',
        yourBrain: 'आपका दिमाग',
        age: 'आयु:'
    },
    hu_HU: {
        install: 'Telepítés',
        subtitle: 'Meg tudod oldani ezt a szintet?',
        yourBrain: 'Az agyad',
        age: 'Kor:'
    },
    is_IS: {
        install: 'Setja upp',
        subtitle: 'Getur þú leyst þetta stig?',
        yourBrain: 'Heilinn þinn',
        age: 'Aldur:'
    },
    id: {
        install: 'Pasang',
        subtitle: 'Bisakah Anda menyelesaikan level ini?',
        yourBrain: 'Otakmu',
        age: 'Umur:'
    },
    it_IT: {
        install: 'Installa',
        subtitle: 'Riesci a risolvere questo livello?',
        yourBrain: 'Il tuo cervello',
        age: 'Età:'
    },
    ja_JP: {
        install: 'インストール',
        subtitle: 'このレベルを解けますか？',
        yourBrain: 'あなたの脳',
        age: '年齢:'
    },
    kn_IN: {
        install: 'ಇನ್‌ಸ್ಟಾಲ್',
        subtitle: 'ನೀವು ಈ ಹಂತವನ್ನು ಪರಿಹರಿಸಬಲ್ಲಿರಾ?',
        yourBrain: 'ನಿಮ್ಮ ಮೆದುಳು',
        age: 'ವಯಸ್ಸು:'
    },
    kk: {
        install: 'Орнату',
        subtitle: 'Бұл деңгейді шеше аласыз ба?',
        yourBrain: 'Сіздің миыңыз',
        age: 'Жас:'
    },
    km_KH: {
        install: 'ដំឡើង',
        subtitle: 'តើអ្នកអាចដោះស្រាយកម្រិតនេះបានទេ?',
        yourBrain: 'ខួរក្បាលរបស់អ្នក',
        age: 'អាយុ:'
    },
    ko_KR: {
        install: '설치',
        subtitle: '이 레벨을 해결할 수 있나요?',
        yourBrain: '당신의 뇌',
        age: '나이:'
    },
    ky_KG: {
        install: 'Орнотуу',
        subtitle: 'Бул деңгээлди чече аласызбы?',
        yourBrain: 'Сиздин мээңиз',
        age: 'Жаш:'
    },
    lo_LA: {
        install: 'ຕິດຕັ້ງ',
        subtitle: 'ເຈົ້າສາມາດແກ້ໄຂລະດັບນີ້ໄດ້ບໍ?',
        yourBrain: 'ສະໝອງຂອງເຈົ້າ',
        age: 'ອາຍຸ:'
    },
    lv: {
        install: 'Instalēt',
        subtitle: 'Vai varat atrisināt šo līmeni?',
        yourBrain: 'Jūsu smadzenes',
        age: 'Vecums:'
    },
    lt: {
        install: 'Įdiegti',
        subtitle: 'Ar galite išspręsti šį lygį?',
        yourBrain: 'Jūsų smegenys',
        age: 'Amžius:'
    },
    mk_MK: {
        install: 'Инсталирај',
        subtitle: 'Можете ли да го решите ова ниво?',
        yourBrain: 'Вашиот мозок',
        age: 'Возраст:'
    },
    ms_MY: {
        install: 'Pasang',
        subtitle: 'Bolehkah anda menyelesaikan tahap ini?',
        yourBrain: 'Otak anda',
        age: 'Umur:'
    },
    ms: {
        install: 'Pasang',
        subtitle: 'Bolehkah anda menyelesaikan tahap ini?',
        yourBrain: 'Otak anda',
        age: 'Umur:'
    },
    ml_IN: {
        install: 'ഇൻസ്റ്റാൾ',
        subtitle: 'നിങ്ങൾക്ക് ഈ ലെവൽ പരിഹരിക്കാൻ കഴിയുമോ?',
        yourBrain: 'നിങ്ങളുടെ മസ്തിഷ്കം',
        age: 'പ്രായം:'
    },
    mr_IN: {
        install: 'इन्स्टॉल',
        subtitle: 'तुम्ही हा स्तर सोडवू शकता का?',
        yourBrain: 'तुमचा मेंदू',
        age: 'वय:'
    },
    mn_MN: {
        install: 'Суулгах',
        subtitle: 'Та энэ түвшинг шийдэж чадах уу?',
        yourBrain: 'Таны тархи',
        age: 'Нас:'
    },
    ne_NP: {
        install: 'स्थापना',
        subtitle: 'के तपाइँ यो स्तर समाधान गर्न सक्नुहुन्छ?',
        yourBrain: 'तपाईंको दिमाग',
        age: 'उमेर:'
    },
    no_NO: {
        install: 'Installer',
        subtitle: 'Kan du løse dette nivået?',
        yourBrain: 'Hjernen din',
        age: 'Alder:'
    },
    fa: {
        install: 'نصب',
        subtitle: 'آیا می‌توانید این سطح را حل کنید؟',
        yourBrain: 'مغز شما',
        age: 'سن:'
    },
    pl_PL: {
        install: 'Zainstaluj',
        subtitle: 'Czy możesz rozwiązać ten poziom?',
        yourBrain: 'Twój mózg',
        age: 'Wiek:'
    },
    pt_BR: {
        install: 'Instalar',
        subtitle: 'Você consegue resolver este nível?',
        yourBrain: 'Seu cérebro',
        age: 'Idade:'
    },
    pt_PT: {
        install: 'Instalar',
        subtitle: 'Consegue resolver este nível?',
        yourBrain: 'O teu cérebro',
        age: 'Idade:'
    },
    pa: {
        install: 'ਇੰਸਟਾਲ',
        subtitle: 'ਕੀ ਤੁਸੀਂ ਇਸ ਪੱਧਰ ਨੂੰ ਹੱਲ ਕਰ ਸਕਦੇ ਹੋ?',
        yourBrain: 'ਤੁਹਾਡਾ ਦਿਮਾਗ',
        age: 'ਉਮਰ:'
    },
    ro: {
        install: 'Instalează',
        subtitle: 'Poți rezolva acest nivel?',
        yourBrain: 'Creierul tău',
        age: 'Vârstă:'
    },
    ru_RU: {
        install: 'Установить',
        subtitle: 'Сможете ли вы решить этот уровень?',
        yourBrain: 'Ваш мозг',
        age: 'Возраст:'
    },
    sr: {
        install: 'Инсталирај',
        subtitle: 'Можете ли да решите овај ниво?',
        yourBrain: 'Ваш мозак',
        age: 'Године:'
    },
    si_LK: {
        install: 'ස්ථාපනය',
        subtitle: 'ඔබට මෙම මට්ටම විසඳා ගත හැකිද?',
        yourBrain: 'ඔබේ මොළය',
        age: 'වයස:'
    },
    sk: {
        install: 'Inštalovať',
        subtitle: 'Dokážete vyriešiť túto úroveň?',
        yourBrain: 'Váš mozog',
        age: 'Vek:'
    },
    sl: {
        install: 'Namesti',
        subtitle: 'Ali lahko rešite to raven?',
        yourBrain: 'Tvoji možgani',
        age: 'Starost:'
    },
    es_ES: {
        install: 'Instalar',
        subtitle: '¿Puedes resolver este nivel?',
        yourBrain: 'Tu cerebro',
        age: 'Edad:'
    },
    es_US: {
        install: 'Instalar',
        subtitle: '¿Puedes resolver este nivel?',
        yourBrain: 'Tu cerebro',
        age: 'Edad:'
    },
    es_419: {
        install: 'Instalar',
        subtitle: '¿Puedes resolver este nivel?',
        yourBrain: 'Tu cerebro',
        age: 'Edad:'
    },
    sw: {
        install: 'Sakinisha',
        subtitle: 'Je, unaweza kutatua kiwango hiki?',
        yourBrain: 'Ubongo wako',
        age: 'Umri:'
    },
    sv_SE: {
        install: 'Installera',
        subtitle: 'Kan du lösa den här nivån?',
        yourBrain: 'Din hjärna',
        age: 'Ålder:'
    },
    tl: {
        install: 'I-install',
        subtitle: 'Masosolusyunan mo ba ang level na ito?',
        yourBrain: 'Ang iyong utak',
        age: 'Edad:'
    },
    ta_IN: {
        install: 'நிறுவு',
        subtitle: 'இந்த நிலையை நீங்கள் தீர்க்க முடியுமா?',
        yourBrain: 'உங்கள் மூளை',
        age: 'வயது:'
    },
    te_IN: {
        install: 'ఇన్‌స్టాల్',
        subtitle: 'మీరు ఈ స్థాయిని పరిష్కరించగలరా?',
        yourBrain: 'మీ మెదడు',
        age: 'వయస్సు:'
    },
    th: {
        install: 'ติดตั้ง',
        subtitle: 'คุณสามารถแก้ไขด่านนี้ได้หรือไม่?',
        yourBrain: 'สมองของคุณ',
        age: 'อายุ:'
    },
    tr_TR: {
        install: 'Yükle',
        subtitle: 'Bu seviyeyi çözebilir misin?',
        yourBrain: 'Beynin',
        age: 'Yaş:'
    },
    uk: {
        install: 'Встановити',
        subtitle: 'Чи зможете ви вирішити цей рівень?',
        yourBrain: 'Ваш мозок',
        age: 'Вік:'
    },
    ur: {
        install: 'انسٹال',
        subtitle: 'کیا آپ اس سطح کو حل کر سکتے ہیں؟',
        yourBrain: 'آپ کا دماغ',
        age: 'عمر:'
    },
    vi: {
        install: 'Cài đặt',
        subtitle: 'Bạn có thể giải quyết cấp độ này không?',
        yourBrain: 'Bộ não của bạn',
        age: 'Tuổi:'
    },
    zu: {
        install: 'Faka',
        subtitle: 'Ungakwazi ukuxazulula leli zinga?',
        yourBrain: 'Ubuchopho bakho',
        age: 'Iminyaka:'
    }
};

class I18nManager {
    private currentLanguage: string = 'en';
    private fallbackLanguage: string = 'en';

    constructor() {
        this.detectLanguage();
    }

    /**
     * 检测浏览器语言
     */
    private detectLanguage(): void {
        // 获取浏览器语言列表
        const languages = navigator.languages || [navigator.language || 'en'];


        // 遍历语言列表，找到支持的语言
        for (const lang of languages) {
            const mappedLang = this.mapLanguage(lang);
            if (TRANSLATIONS[mappedLang]) {
                this.currentLanguage = mappedLang;
                return;
            }
        }

        // 如果没有找到支持的语言，使用英语作为默认语言
        this.currentLanguage = this.fallbackLanguage;
    }

    /**
     * 映射语言代码
     */
    private mapLanguage(language: string): string {
        // 直接匹配
        if (LANGUAGE_MAP[language]) {
            return LANGUAGE_MAP[language];
        }

        // 主语言匹配（例如 zh-CN -> zh）
        const mainLang = language.split('-')[0];
        if (LANGUAGE_MAP[mainLang]) {
            return LANGUAGE_MAP[mainLang];
        }

        return this.fallbackLanguage;
    }

    /**
     * 获取翻译文本
     */
    public t(key: string): string {
        const translation = TRANSLATIONS[this.currentLanguage]?.[key];
        if (translation) {
            return translation;
        }

        // 回退到英语
        const fallbackTranslation = TRANSLATIONS[this.fallbackLanguage]?.[key];
        if (fallbackTranslation) {
            return fallbackTranslation;
        }

        // 如果都没有找到，返回 key 本身
        return key;
    }

    /**
     * 设置语言
     */
    public setLanguage(language: string): void {
        const mappedLang = this.mapLanguage(language);
        if (TRANSLATIONS[mappedLang]) {
            this.currentLanguage = mappedLang;
        } else {
        }
    }

    /**
     * 获取当前语言
     */
    public getCurrentLanguage(): string {
        return this.currentLanguage;
    }

    /**
     * 获取支持的语言列表
     */
    public getSupportedLanguages(): string[] {
        return Object.keys(TRANSLATIONS);
    }
}

// 创建单例实例
export const i18n = new I18nManager();

// 导出翻译函数
export const t = (key: string): string => i18n.t(key);

// 导出设置语言函数
export const setLanguage = (language: string): void => i18n.setLanguage(language);

// 导出获取当前语言函数
export const getCurrentLanguage = (): string => i18n.getCurrentLanguage();