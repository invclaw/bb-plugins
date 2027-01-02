import * as sdk from "@get-bb/plugin-sdk/app";

export const catalogs = {
  en: {
    idle: "Idle",
    working: "Working",
    error: "Error",
    sitting: "Sitting",
    open: "Open details for {name}",
    close: "Close details for {name}",
    help: "Custom mappings",
    instructions:
      "Enter one keyword = mascot ID per line. Use # for comments. Custom rules take precedence.",
    probe: "Test a model name or provider ID",
    missing: "No match (hidden)",
    preview: "Preview ({count} mascots)",
    mascot: "Mascot",
    home: "Model Mascot",
    gallery: "Mascot gallery and mapping tester",
    description:
      "Preview the mascots and test your model or provider mappings.",
    dailyActive: "Today's style: {style} (rotates daily)",
    dailyNext: "Switch today's style",
    styleOriginal: "Original (full body)",
    styleManga: "Manga portrait",
    styleChibi: "Chibi sticker",
    styleTarot: "Tarot medallion",
    styleNeoChinese: "Modern Chinese portrait",
    styleRetroCel: "Retro cel anime",
    styleVanillaware: "Painted storybook",
    stylePixel: "Retro pixel portrait",
    minimal: "Minimal",
    high: "High",
    low: "Low",
    max: "Max",
    medium: "Medium",
    none: "None",
    off: "Off",
    persistent: "Persistent",
    ultra: "Ultra",
    ultracode: "Ultracode",
    xhigh: "Extra High",
  },
  "zh-CN": {
    idle: "待命",
    working: "工作中",
    error: "出错",
    sitting: "坐姿",
    open: "打开 {name} 详情",
    close: "关闭 {name} 详情",
    help: "自定义映射",
    instructions:
      "每行填写一条「关键词 = 角色 ID」。用 # 添加注释。自定义规则优先。",
    probe: "输入模型名或服务商 ID 测试匹配",
    missing: "未匹配（已隐藏）",
    preview: "预览（{count} 个角色）",
    mascot: "AI 娘",
    home: "AI 娘",
    gallery: "AI 娘预览与映射测试",
    description: "预览 AI 娘并测试模型或服务商映射。",
    dailyActive: "今日画风：{style}（每天自动切换）",
    dailyNext: "今日换一套",
    styleOriginal: "原版全身",
    styleManga: "漫画半身",
    styleChibi: "Q 版贴纸",
    styleTarot: "塔罗",
    styleNeoChinese: "新中式",
    styleRetroCel: "复古赛璐璐",
    styleVanillaware: "香草社油画绘本",
    stylePixel: "复古像素立绘",
    minimal: "最低",
    high: "高",
    low: "低",
    max: "最高",
    medium: "中",
    none: "无",
    off: "关闭",
    persistent: "恒思",
    ultra: "超强",
    ultracode: "超强编程",
    xhigh: "极高",
  },
  "zh-TW": {
    idle: "待命",
    working: "工作中",
    error: "發生錯誤",
    sitting: "坐姿",
    open: "開啟 {name} 詳細資訊",
    close: "關閉 {name} 詳細資訊",
    help: "自訂對應規則",
    instructions:
      "每行輸入一條「關鍵字 = 角色 ID」。用 # 加入註解。自訂規則優先。",
    probe: "輸入模型名稱或供應商 ID 測試配對",
    missing: "未配對（已隱藏）",
    preview: "預覽（{count} 個角色）",
    mascot: "AI 娘",
    home: "AI 娘",
    gallery: "AI 娘預覽與配對測試",
    description: "預覽 AI 娘並測試模型或供應商對應規則。",
    dailyActive: "今日畫風：{style}（每天自動切換）",
    dailyNext: "今日換一套",
    styleOriginal: "原版全身",
    styleManga: "漫畫半身",
    styleChibi: "Q 版貼紙",
    styleTarot: "塔羅",
    styleNeoChinese: "新中式",
    styleRetroCel: "復古賽璐璐",
    styleVanillaware: "香草社油畫繪本",
    stylePixel: "復古像素立繪",
    minimal: "最低",
    high: "高",
    low: "低",
    max: "最高",
    medium: "中",
    none: "無",
    off: "關閉",
    persistent: "恆思",
    ultra: "超強",
    ultracode: "超強編碼",
    xhigh: "極高",
  },
};

type Message = keyof typeof catalogs.en;
type Translate = (
  key: Message,
  params?: Record<string, string | number>,
) => string;

// Namespace access also builds with older BB shims that omit this export.
const { experimental_createPluginI18n } = sdk;
export const i18n = experimental_createPluginI18n?.(catalogs);

// Earlier hosts may lack the experimental locale API.
const english: Translate = (key, params) =>
  catalogs.en[key].replace(/{(\w+)}/g, (_, name) =>
    String(params?.[name] ?? ""),
  );
export const useT = i18n?.useT ?? (() => english);
export const t = i18n?.t ?? english;

const depthKeys = [
  "off",
  "none",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
  "ultra",
  "ultracode",
  "persistent",
] as const;

export function translateDepth(label: string, translate: Translate) {
  const key = depthKeys.find((id) => catalogs.en[id] === label);
  return key ? translate(key) : label;
}

const styleMessageKeys = {
  original: "styleOriginal",
  manga: "styleManga",
  chibi: "styleChibi",
  tarot: "styleTarot",
  "neo-chinese": "styleNeoChinese",
  "retro-cel": "styleRetroCel",
  vanillaware: "styleVanillaware",
  pixel: "stylePixel",
} as const satisfies Record<string, Message>;

export function translateStyleName(
  styleId: keyof typeof styleMessageKeys,
  translate: Translate,
): string {
  return translate(styleMessageKeys[styleId]);
}
