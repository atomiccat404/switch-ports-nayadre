// Настройки сайта. Сюда допустимо помещать только публичный ключ Supabase.
// Никогда не вставляй service_role, secret key или пароль администратора!
const SITE = {
  supabaseUrl: 'https://gthrpxjbcykyuvyjaaht.supabase.co',
  supabaseKey: 'sb_publishable_155QBEmvjF4K7RD9Bhm6aQ_clg8o3tH',
  // Необязательно: HTTPS-адрес бесплатного Cloudflare Worker для публичного кеша.
  // Оставь пустым до его настройки; админ-панель всегда обращается к Supabase напрямую.
  publicCacheUrl: 'https://porthub-cache.atomiccat404.workers.dev',
  // Пример: icons: { logo: 'assets/my-logo.svg', search: 'assets/search.svg' },
  icons: {
    logo: 'assets/logo.svg',
},
  // Пример: platformImages: { 'PC': 'assets/pc.svg', 'PlayStation 2': 'assets/ps2.png' },
  platformImages: {
    'Arcade': 'assets/platforms/Arcade.svg',
    'Android': 'assets/platforms/Android2.svg',
    'PC': 'assets/platforms/PC.svg',
    'PC Engine': 'assets/platforms/PCE.svg',
     'WEB': 'assets/platforms/WEB.svg',
    'Playstation 1': 'assets/platforms/Playstation 1.svg',
    'Playstation 2': 'assets/platforms/Playstation 2.svg',
    'Playstation 3': 'assets/platforms/Playstation 3.svg',
    'Playstation 4': 'assets/platforms/Playstation 4.svg',
    'Playstation Vita': 'assets/platforms/Playstation 4.svg',
    'PSP': 'assets/platforms/PSP.svg',
    'Sega 32X': 'assets/platforms/Sega 32X.svg',
    'Sega Saturn': 'assets/platforms/Saturn.svg',
    'Nintendo 64': 'assets/platforms/Nintendo 64.svg',
    'Dreamcast': 'assets/platforms/Dreamcast.svg',
    'Game Boy Advance': 'assets/platforms/Game Boy.svg',
    'Nintendo 3DS': 'assets/platforms/Nintendo 3DS.svg',
    'Super Nintendo': 'assets/platforms/Supe Nintendo.svg',
    'Nintendo DS': 'assets/platforms/Nintendo DS.svg',
    'Nintendo Wii': 'assets/platforms/Nintendo Wii.svg',
    'Nintendo Wii U': 'assets/platforms/Nintendo Wii U.svg',
    'Nintendo GameCube': 'assets/platforms/Nintendo GameCube.svg',
    'Xbox': 'assets/platforms/Xbox.svg',
    'Xbox 360': 'assets/platforms/Xbox 360.svg',
    'Game Boy': 'assets/platforms/Game Boy.svg',
    'Game Boy Color': 'assets/platforms/Game Boy Color.svg',
},
  platformIcons: {},
};
