export type Language = "en" | "vi";

/**
 * Single source of truth for UI copy. The English dictionary defines the key
 * union, so adding a key forces the Vietnamese dictionary to keep up.
 */
const en = {
  "app.brand": "NIGHT SHIFT // LAST STOP",
  "app.prototype": "PROTOTYPE BUILD",
  "menu.subtitle":
    "The last stop before the road goes dark. Keep the pumps running, serve whoever walks in, and pretend you don't hear the knocking.",
  "menu.play": "Start Game",
  "menu.settings": "Settings",
  "menu.controls": "Controls",
  "menu.controlsTitle": "Controls",
  "menu.controlsClose": "Close",
  "menu.controlsMove": "WASD / Arrow keys — Move",
  "menu.controlsLook": "Mouse — Look",
  "menu.controlsInteract": "E — Interact",
  "menu.controlsSprint": "Shift — Sprint",
  "menu.controlsPause": "Esc — Pause",
  "menu.videoUnsupported": "Cinematic background unavailable. The station is still here.",
  "menu.language": "Language",
  "menu.footer": "Three.js engine · React interface · No gameplay systems wired yet",
  "settings.title": "Settings",
  "settings.back": "Back",
  "settings.language": "Language",
  "settings.languageHint": "Applied immediately across the entire interface.",
  "settings.audio": "Audio",
  "settings.audioHint": "Menu-only soundscape. Changes apply immediately.",
  "settings.master": "Master volume",
  "settings.music": "Music",
  "settings.ambience": "Ambience",
  "settings.effects": "UI sound effects",
  "settings.mute": "Mute menu audio",
  "settings.muted": "Muted",
  "settings.unmuted": "On",
  "settings.brightness": "Brightness",
  "settings.brightnessHint": "Adjust overall screen brightness. 100% matches the intended PS1 horror atmosphere.",
  "settings.resetBrightness": "Reset to Default",
  "settings.uiOnly": "Gameplay audio is not wired yet; these controls affect the Main Menu only.",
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
  "menu.subtitle":
    "Điểm dừng cuối cùng trước khi con đường chìm vào bóng tối. Giữ máy bơm hoạt động, tiếp đón bất kỳ ai bước vào, và giả vờ như bạn không nghe thấy tiếng gõ cửa.",
  "menu.play": "Bắt đầu trò chơi",
  "menu.settings": "Cài đặt",
  "menu.controls": "Điều khiển",
  "menu.controlsTitle": "Điều khiển",
  "menu.controlsClose": "Đóng",
  "menu.controlsMove": "WASD / Phím mũi tên — Di chuyển",
  "menu.controlsLook": "Chuột — Nhìn xung quanh",
  "menu.controlsInteract": "E — Tương tác",
  "menu.controlsSprint": "Shift — Chạy nhanh",
  "menu.controlsPause": "Esc — Tạm dừng",
  "menu.videoUnsupported": "Không thể phát nền điện ảnh. Trạm xăng vẫn ở đây.",
  "menu.language": "Ngôn ngữ",
  "menu.footer": "Engine Three.js · Giao diện React · Chưa nối hệ thống gameplay",
  "settings.title": "Cài đặt",
  "settings.back": "Quay lại",
  "settings.language": "Ngôn ngữ",
  "settings.languageHint": "Áp dụng ngay cho toàn bộ giao diện.",
  "settings.audio": "Âm thanh",
  "settings.audioHint": "Âm thanh riêng của menu. Thay đổi được áp dụng ngay.",
  "settings.master": "Âm lượng tổng",
  "settings.music": "Nhạc nền",
  "settings.ambience": "Âm thanh môi trường",
  "settings.effects": "Hiệu ứng giao diện",
  "settings.mute": "Tắt âm thanh menu",
  "settings.muted": "Đã tắt",
  "settings.unmuted": "Đang bật",
  "settings.brightness": "Độ sáng",
  "settings.brightnessHint": "Điều chỉnh độ sáng màn hình. 100% khớp với không gian PS1 kinh dị dự kiến.",
  "settings.resetBrightness": "Khôi phục mặc định",
  "settings.uiOnly":
    "Âm thanh gameplay chưa được nối. Các điều chỉnh này chỉ áp dụng cho màn hình chính.",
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
