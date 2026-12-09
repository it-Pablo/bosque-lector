import { Game } from './engine/Game';
import { audio } from './engine/Audio';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { SignInScene } from './scenes/SignInScene';
import { MapScene } from './scenes/MapScene';
import { AlbumScene } from './scenes/AlbumScene';
import { RewardScene } from './scenes/RewardScene';
import { MemotestScene } from './scenes/zone1/MemotestScene';
import { MomentosScene } from './scenes/zone1/MomentosScene';
import { AlacenaScene } from './scenes/zone2/AlacenaScene';
import { HistoriaScene } from './scenes/zone2/HistoriaScene';
import { ConteoScene } from './scenes/zone3/ConteoScene';
import { EstacionesScene } from './scenes/zone3/EstacionesScene';
import { CuadriculaScene } from './scenes/zone4/CuadriculaScene';
import { PinturaScene } from './scenes/zone4/PinturaScene';
import { FinaleScene } from './scenes/FinaleScene';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const game = new Game(canvas);

game.register('boot', () => new BootScene());
game.register('title', () => new TitleScene());
game.register('signin', () => new SignInScene());
game.register('map', () => new MapScene());
game.register('album', () => new AlbumScene());
game.register('reward', (d) => new RewardScene(d));
// Zona 1 — El muelle
game.register('memotest', () => new MemotestScene());
game.register('momentos', () => new MomentosScene());
// Zona 2 — La cocina
game.register('alacena', () => new AlacenaScene());
game.register('historia', () => new HistoriaScene());
// Zona 3 — El río
game.register('conteo', () => new ConteoScene());
game.register('estaciones', () => new EstacionesScene());
// Zona 4 — La cueva
game.register('cuadricula', () => new CuadriculaScene());
game.register('pintura', () => new PinturaScene());
// Álbum completo (12 insignias)
game.register('festejo', () => new FinaleScene());

game.go('boot');
game.start();

// handy for debugging in the console
(window as unknown as { game: Game; audio: typeof audio }).game = game;
(window as unknown as { audio: typeof audio }).audio = audio;
