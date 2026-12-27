export const W = 720;
export const H = 1280;
export const PLAYER_Y = 1020;
export const ROW_GAP = 520;
export const SCROLL_SPEED = 430;
export const BOLT_SPEED = 1150;
export const BASE_FIRE_INTERVAL = 0.3;
export const CORE_TIME = 9;
export const COLS = 5;
export const COL_W = W / COLS;

export const COLORS = {
  bg: 0x05030f,
  cyan: 0x22e6ff,
  magenta: 0xff2bd6,
  green: 0x3dff9a,
  red: 0xff3b5c,
  yellow: 0xffe14a,
  violet: 0x8a5cff,
  white: 0xffffff,
};

export const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
