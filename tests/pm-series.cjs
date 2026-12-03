const fs = require('fs');
const vm = require('vm');
const ctx = { window: {}, console };
ctx.globalThis = ctx;
vm.runInNewContext(fs.readFileSync(require('path').join(__dirname, '..', 'pm-series.js'), 'utf8'), ctx);
const { buildSeriesDates, colorGrupo } = ctx.window;

function eq(name, got, exp) {
  const a = JSON.stringify(got), b = JSON.stringify(exp);
  if (a !== b) {
    console.error('FAIL', name, 'got', a, 'expected', b);
    process.exitCode = 1;
  }
}

eq('semanal acotada', buildSeriesDates('2026-01-05', 'semanal', '2026-01-26'), ['2026-01-05', '2026-01-12', '2026-01-19', '2026-01-26']);
eq('diaria', buildSeriesDates('2026-01-05', 'diaria', '2026-01-07'), ['2026-01-05', '2026-01-06', '2026-01-07']);
eq('fin anterior', buildSeriesDates('2026-02-01', 'mensual', '2026-01-01'), []);
eq('sin fin', buildSeriesDates('2026-01-05', 'semanal', ''), []);
eq('horas no genera fechas', buildSeriesDates('2026-01-05', 'horas', '2026-12-31'), []);
eq('sabado se mueve y no pasa del fin', buildSeriesDates('2026-01-10', 'diaria', '2026-01-10'), []);
eq('tope diaria', buildSeriesDates('2026-01-01', 'diaria', '2028-01-01').length, 366);
eq('trimestral mueve domingo al lunes', buildSeriesDates('2026-01-05', 'trimestral', '2026-10-05'), ['2026-01-05', '2026-04-06', '2026-07-06', '2026-10-05']);
eq('color', colorGrupo('Corte'), '#1a5fa8');
eq('color desconocido', colorGrupo('Otro'), '#555555');
if (!process.exitCode) console.log('pm-series ok');
