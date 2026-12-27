import '@fontsource/orbitron/700.css';
import '@fontsource/orbitron/400.css';
import './ui/style.css';
import { Game } from './game/game';
import { UI } from './ui/ui';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ui = new UI();
const game = new Game(canvas, {
  onHud: (d) => ui.onHud(d),
  onToast: (text, tone) => ui.toast(text, tone),
  onLaunch: () => ui.onLaunch(),
  onEnd: (s) => ui.onEnd(s),
});
ui.attach(game);
(window as unknown as { __game: Game }).__game = game;
