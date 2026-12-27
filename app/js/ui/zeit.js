import { esc } from '../helfer.js';

/** Eine Zeit als HTML; „Std." steht darin kleiner als die Zahl. */
export const zeitHtml = (text) => esc(text).replace(/ Std\.$/, '<span class="std"> Std.</span>');
