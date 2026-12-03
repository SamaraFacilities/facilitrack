/* Fechas de una serie de PM acotada y color por grupo de máquina.
   Sin red ni zona horaria UTC: todo el cálculo es en hora local. */
(function (root) {
  const GRUPOS = [
    { nombre: 'Corte', color: '#1a5fa8' },
    { nombre: 'Armado', color: '#1f6135' },
    { nombre: 'Servicios', color: '#8a6200' },
    { nombre: 'Acabados', color: '#6b3fa0' },
    { nombre: 'Embarque', color: '#9a3412' },
    { nombre: 'General', color: '#555555' },
  ];
  const STEP = {
    diaria: (d) => d.setDate(d.getDate() + 1),
    semanal: (d) => d.setDate(d.getDate() + 7),
    mensual: (d) => d.setMonth(d.getMonth() + 1),
    trimestral: (d) => d.setMonth(d.getMonth() + 3),
  };
  const CAP = { diaria: 366, semanal: 104, mensual: 60, trimestral: 40 };

  function ymdLocal(d) {
    const z = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
  }
  function parseLocal(s) {
    if (!s) return null;
    const d = new Date(String(s).slice(0, 10) + 'T00:00:00');
    return Number.isNaN(d.getTime()) ? null : d;
  }
  function habil(d) {
    const x = new Date(d.getTime());
    const day = x.getDay();
    if (day === 6) x.setDate(x.getDate() + 2);
    if (day === 0) x.setDate(x.getDate() + 1);
    return x;
  }

  function buildSeriesDates(startStr, freq, endStr) {
    if (!STEP[freq]) return [];
    const start = parseLocal(startStr);
    const end = parseLocal(endStr);
    if (!start || !end || start > end) return [];
    const out = [];
    const cur = new Date(start.getTime());
    const cap = CAP[freq];
    while (cur <= end && out.length < cap) {
      const day = cur.getDay();
      if (freq === 'diaria') {
        if (day !== 0 && day !== 6) out.push(ymdLocal(cur));
      } else {
        const moved = habil(cur);
        if (moved <= end) out.push(ymdLocal(moved));
      }
      STEP[freq](cur);
    }
    return [...new Set(out)];
  }

  function colorGrupo(nombre) {
    const g = GRUPOS.find((x) => x.nombre === nombre);
    return g ? g.color : '#555555';
  }

  root.PM_GRUPOS = GRUPOS;
  root.buildSeriesDates = buildSeriesDates;
  root.colorGrupo = colorGrupo;
  root.ymdLocal = ymdLocal;
  root.parseFechaLocal = parseLocal;
})(typeof window !== 'undefined' ? window : globalThis);
