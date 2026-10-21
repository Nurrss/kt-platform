// Обычный (не "use client") модуль: скрипт темы вставляет серверный layout.

export const THEME_STORAGE_KEY = "kt_theme";

/**
 * Скрипт для <head>: выполняется до первой отрисовки, поэтому страница не мигает светлой темой.
 * Ставит на <html> data-theme="light|dark" (выбор пользователя или настройка системы),
 * а класс theme-ready — чуть позже, чтобы плавная смена цветов не срабатывала при загрузке.
 */
export const themeScript = `(function(){try{var c=localStorage.getItem("${THEME_STORAGE_KEY}");var d=c==="dark"||(c!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.setAttribute("data-theme",d?"dark":"light");requestAnimationFrame(function(){requestAnimationFrame(function(){document.documentElement.classList.add("theme-ready")})})}catch(e){}})()`;
