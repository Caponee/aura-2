// Sanity checks for automations.js parse helpers (run after editing parse block)
import { readFileSync } from 'fs';
const src = readFileSync(new URL('../www/aura/automations.js', import.meta.url), 'utf8');
const start = src.indexOf('const AAParse = {');
if (start < 0) throw new Error('AAParse block not found');
const end = src.indexOf('\n};', start);
if (end < 0) throw new Error('AAParse end not found');
const AAParse = eval('(' + src.slice(start + 'const AAParse = '.length, end + 2) + ')');
const { parseTimeAt, formatTimeAt, parseSunOffset, formatSunOffset, setNumericThreshold } = AAParse;
if (parseTimeAt('07:30:00') !== 450) throw new Error('time parse');
if (formatTimeAt(450) !== '07:30:00') throw new Error('time format');
if (parseSunOffset('-01:25:00') !== -85) throw new Error('sun parse');
if (formatSunOffset(-85) !== '-01:25:00') throw new Error('sun format');
const cfg = { triggers: [{ platform: 'numeric_state', entity_id: 'sensor.x', below: 10 }], actions: [] };
const cfg2 = setNumericThreshold(cfg, 0, 'below', 22);
if (cfg2.triggers[0].below !== 22 || cfg2.triggers[0].above !== undefined) throw new Error('numeric patch');
if (cfg.triggers[0].below !== 10) throw new Error('numeric original mutated');
console.log('automations parse sanity OK');