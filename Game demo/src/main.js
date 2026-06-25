import './styles.css';
import { Game } from './Game.js';

const app = document.querySelector('#app');
const game = new Game(app);

game.init();

if (import.meta.env.DEV) {
  window.__skylineRush = game;
}
