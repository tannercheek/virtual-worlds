// The short message at the bottom of the screen.

import { byId } from './dom.js';

/** @type {number|undefined} */
let tt;
/** @param {string} m */
export function toast(m){const toastEl=byId('toast');toastEl.textContent=m;toastEl.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>toastEl.classList.remove('on'),2600)}
