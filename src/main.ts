import '@fontsource/orbitron/700.css';
import '@fontsource/orbitron/400.css';
import './ui/style.css';
import { load } from './core/save';
import { worldFor } from './core/worlds';
import { Game } from './game/game';
import { music } from './services/audio';
import { initMonetization } from './services/monetization';
import { renderIcons } from './ui/icons';
import { UI } from './ui/ui';

renderIcons();
const canvas = document.getElementById('game') as HTMLCanvasElement;
const ui = new UI();
const game = new Game(canvas, {
  onHud: (d) => ui.onHud(d),
  onToast: (text, tone) => ui.toast(text, tone),
  onLaunch: () => ui.onLaunch(),
  onCash: (amount, x, y) => ui.onCash(amount, x, y),
  onEnd: (s) => ui.onEnd(s),
});
ui.attach(game);
// Anuncios y compras reales (solo en la app nativa); en la web siguen simulados.
void initMonetization();
music.setTheme(worldFor(load().level).kind);
(window as unknown as { __game: Game }).__game = game;
