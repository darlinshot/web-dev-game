export type Language = "en" | "vi";

/**
 * Single source of truth for UI copy. The English dictionary defines the key
 * union, so adding a key forces the Vietnamese dictionary to keep up.
 */
const en = {
  "app.brand": "NIGHT SHIFT // LAST STOP",
  "app.prototype": "PROTOTYPE BUILD",
  "menu.eyebrow": "GAS STATION · 02:47 AM",
  "menu.subtitle":
    "The last stop before the road goes dark. Keep the pumps running, serve whoever walks in, and pretend you don't hear the knocking.",
  "menu.play": "Start shift",
  "menu.settings": "Settings",
  "menu.language": "Language",
  "menu.footer": "Three.js engine · React interface · No gameplay systems wired yet",
  "settings.title": "Settings",
  "settings.back": "Back",
  "settings.language": "Language",
  "settings.languageHint": "Applied immediately across the entire interface.",
  "settings.audio": "Audio",
  "settings.audioHint": "Placeholder mix controls for the future soundscape.",
  "settings.master": "Master volume",
  "settings.music": "Music",
  "settings.effects": "Sound effects",
  "settings.uiOnly": "Audio is not implemented yet. These controls are UI-only.",
  "game.night": "NIGHT 01",
  "game.objectiveLabel": "OBJECTIVE",
  "game.objective":
    "Inspect the station and test the engine. Missions, customers and threats are not wired yet.",
  "game.controls": "WASD / Arrow keys — move · Esc — pause",
  "game.pause": "Pause",
  "game.interact": "E — interact",
  "game.objectiveProgress": "Progress",
  "game.objectiveCompleted": "Completed",
  "game.objectiveAllComplete": "All tasks complete",
  "game.engineDemo": "ENGINE DEMO · GAS STATION GREYBOX",
  "pause.eyebrow": "SHIFT INTERRUPTED",
  "pause.title": "PAUSED",
  "pause.subtitle": "The pumps are still running. The road is still empty.",
  "pause.resume": "Resume shift",
  "pause.settings": "Settings",
  "pause.menu": "Return to main menu",
  "pause.hint": "Press Esc to resume",
  "error.title": "The station went dark",
  "error.body":
    "The 3D renderer could not start. Check that WebGL is enabled, then reload the page.",
  "error.back": "Return to main menu",
} as const;

export type TranslationKey = keyof typeof en;

const vi: Record<TranslationKey, string> = {
  "app.brand": "NIGHT SHIFT // LAST STOP",
  "app.prototype": "BẢN DỰNG THỬ NGHIỆM",
  "menu.eyebrow": "TRẠM XĂNG · 02:47 SÁNG",
  "menu.subtitle":
    "Điểm dừng cuối cùng trước khi con đường chìm vào bóng tối. Giữ máy bơm hoạt động, tiếp đón bất kỳ ai bước vào, và giả vờ như bạn không nghe thấy tiếng gõ cửa.",
  "menu.play": "Bắt đầu ca trực",
  "menu.settings": "Cài đặt",
  "menu.language": "Ngôn ngữ",
  "menu.footer": "Engine Three.js · Giao diện React · Chưa nối hệ thống gameplay",
  "settings.title": "Cài đặt",
  "settings.back": "Quay lại",
  "settings.language": "Ngôn ngữ",
  "settings.languageHint": "Áp dụng ngay cho toàn bộ giao diện.",
  "settings.audio": "Âm thanh",
  "settings.audioHint": "Bộ điều chỉnh tạm thời cho âm thanh trong tương lai.",
  "settings.master": "Âm lượng tổng",
  "settings.music": "Nhạc nền",
  "settings.effects": "Hiệu ứng âm thanh",
  "settings.uiOnly":
    "Âm thanh chưa được triển khai. Các thanh trượt này chỉ có tác dụng trên giao diện.",
  "game.night": "ĐÊM 01",
  "game.objectiveLabel": "MỤC TIÊU",
  "game.objective":
    "Kiểm tra trạm xăng và thử nghiệm engine. Nhiệm vụ, khách hàng và mối nguy chưa được nối vào game.",
  "game.controls": "WASD / Phím mũi tên — di chuyển · Esc — tạm dừng",
  "game.pause": "Tạm dừng",
  "game.interact": "E — tương tác",
  "game.objectiveProgress": "Tiến độ",
  "game.objectiveCompleted": "Đã hoàn thành",
  "game.objectiveAllComplete": "Tất cả nhiệm vụ đã hoàn thành",
  "game.engineDemo": "DEMO ENGINE · PHÁC THẢO TRẠM XĂNG",
  "pause.eyebrow": "CA TRỰC BỊ GIÁN ĐOẠN",
  "pause.title": "TẠM DỪNG",
  "pause.subtitle": "Máy bơm vẫn chạy. Con đường vẫn trống.",
  "pause.resume": "Tiếp tục ca trực",
  "pause.settings": "Cài đặt",
  "pause.menu": "Về màn hình chính",
  "pause.hint": "Nhấn Esc để tiếp tục",
  "error.title": "Trạm xăng mất điện",
  "error.body":
    "Không thể khởi động trình kết xuất 3D. Hãy kiểm tra WebGL đã bật chưa rồi tải lại trang.",
  "error.back": "Về màn hình chính",
};

const dictionaries: Record<Language, Record<TranslationKey, string>> = {
  en,
  vi,
};

export type Translator = (key: TranslationKey) => string;

export function translate(language: Language, key: TranslationKey): string {
  return dictionaries[language][key];
}

export function createTranslator(language: Language): Translator {
  return (key) => translate(language, key);
}
