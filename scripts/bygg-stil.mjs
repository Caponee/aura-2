#!/usr/bin/env node
/**
 * Lägger in stilmotorn (www/aura/stil.js) i motor.js, customize.js och karta3d.js.
 * Kör efter varje ändring i stil.js:  node scripts/bygg-stil.mjs
 * Kontrollera bara (ändrar inget):    node scripts/bygg-stil.mjs --kolla
 */
import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const mapp = join(dirname(fileURLToPath(import.meta.url)), '../www/aura');
export const START = '/* ── STIL: början (ändra i stil.js, kör sedan node scripts/bygg-stil.mjs) ── */';
export const SLUT = '/* ── STIL: slut ── */';
const kolla = process.argv.includes('--kolla');
// Kommentaren överst i stil.js behövs bara i källan
const stil = readFileSync(join(mapp, 'stil.js'), 'utf8').replace(/^\/\*[\s\S]*?\*\/\n/, '').trim();
new Function(stil + '\nreturn STIL;')();

let fel = 0;
for (const fil of ['motor.js', 'customize.js', 'karta3d.js']) {
  const p = join(mapp, fil), text = readFileSync(p, 'utf8'), a = text.indexOf(START), b = text.indexOf(SLUT);
  if (a < 0 || b < a) { console.error(`${fil}: hittar inte markeringarna för stilmotorn`); fel++; continue; }
  // motor.js har Windows-radslut och ska få behålla dem
  const ny = (text.slice(0, a + START.length) + '\n' + stil + '\n' + text.slice(b)).replace(/\r?\n/g, text.includes('\r\n') ? '\r\n' : '\n');
  if (ny === text) { console.log(`${fil}: redan uppdaterad`); continue; }
  if (kolla) { console.error(`${fil}: har en gammal stilmotor – kör node scripts/bygg-stil.mjs`); fel++; continue; }
  writeFileSync(p, ny);
  console.log(`${fil}: stilmotorn inlagd`);
}
process.exit(fel ? 1 : 0);
