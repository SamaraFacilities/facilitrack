#!/usr/bin/env python3
"""Genera tema-oscuro.css a partir de los CSS de la app (y los <style> de index.html).
Uso: python3 tools/gen-tema-oscuro.py   (desde la raiz del repo)
Cada regla con colores claros se repite bajo html[data-theme="dark"] con el color oscuro equivalente.
Lo que no se puede deducir de los CSS (variables, fondo de pagina, casos sueltos) vive en tools/tema-oscuro-base.css."""
import re, colorsys, sys, os
import tinycss2
from tinycss2 import ast

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = ['samara-ui.css', 'facilities-theme.css', 'herramientas.css', 'reportes.css', 'topbar.css']
P = 'html[data-theme="dark"] '

def hex_rgb(h):
    h = h.lstrip('#')
    if len(h) in (3, 4): h = ''.join(c*2 for c in h[:3])
    return tuple(int(h[i:i+2], 16)/255 for i in (0, 2, 4))
def to_hex(r, g, b): return '#%02x%02x%02x' % tuple(max(0, min(255, round(v*255))) for v in (r, g, b))
def hls(c): return colorsys.rgb_to_hls(*c)
def lum(c): return 0.2126*c[0] + 0.7152*c[1] + 0.0722*c[2]

CANVAS = {'#eeeeec', '#efefed', '#e0e0de', '#e1e1de'}   # fondo de pagina en claro
def is_gray(c):
    h, l, s = hls(c); return s < 0.18

def map_bg(c, hexs=None):
    """Fondo/borde claro -> oscuro, conservando que lo elevado es mas claro."""
    if hexs in CANVAS and hexs != '#e1e1de': return '#121211'
    if not is_gray(c):
        h, l, s = hls(c)
        if l > 0.82: return to_hex(*colorsys.hls_to_rgb(h, 0.17, min(s, 0.35)))   # tintes claros (amarillo, azul, rojo suaves)
        return None   # relleno de color fuerte: se queda
    L = lum(c)
    if L >= 0.985: return '#1b1b1a'
    if L >= 0.955: return '#222221'
    if L >= 0.925: return '#262625'
    if L >= 0.88:  return '#2e2e2c'
    if L >= 0.78:  return '#3b3b39'
    if L >= 0.60:  return '#55554f'
    if L >= 0.42:  return '#8a8a84'     # gris medio
    if L >= 0.25:  return '#bdbdb8'
    return '#f2f2f0'                    # relleno negro -> relleno claro

def map_line(c, hexs=None):
    if not is_gray(c):
        h, l, s = hls(c)
        return to_hex(*colorsys.hls_to_rgb(h, 0.30, min(s, 0.4))) if l > 0.82 else None
    L = lum(c)
    if L >= 0.97: return '#1b1b1a'
    if L >= 0.90: return '#343432'
    if L >= 0.80: return '#42423f'
    if L >= 0.60: return '#5a5a55'
    if L >= 0.42: return '#8a8a84'
    return '#f2f2f0'

def map_text(c, hexs=None):
    if not is_gray(c):
        h, l, s = hls(c)
        if l > 0.85: return None
        nl = max(0.62, min(0.76, 1.05 - l*0.95))
        return to_hex(*colorsys.hls_to_rgb(h, nl, min(1, s*0.9)))
    L = lum(c)
    if L >= 0.80: return None            # blanco sobre relleno: lo decide la regla
    if L >= 0.60: return '#8a8a84'
    if L >= 0.42: return '#a4a4a0'
    if L >= 0.30: return '#bcbcb7'
    if L >= 0.18: return '#d9d9d5'
    return '#f2f2f0'

HEX = re.compile(r'#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b')
RGBA = re.compile(r'rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)')

def role_of(prop):
    p = prop.lower()
    if p in ('background', 'background-color', 'background-image'): return 'bg'
    if p.startswith('border') or p.startswith('outline') or p in ('column-rule',): return 'line'
    if p in ('fill', 'stroke'): return 'paint'
    if p in ('color', 'caret-color', '-webkit-text-fill-color', 'text-decoration-color'): return 'text'
    return None

def convert(value, role):
    if role == 'paint':   # trazos y rellenos SVG: lo claro es una guia (se oscurece), lo oscuro es un icono o linea de datos (se aclara)
        m = HEX.search(value)
        role = 'line' if m and lum(hex_rgb(m.group(0))) >= 0.78 else 'text'
    fn = {'bg': map_bg, 'line': map_line, 'text': map_text}[role]
    changed = False
    def h(m):
        nonlocal changed
        s = m.group(0).lower()
        r = fn(hex_rgb(s), s)
        if r: changed = True; return r
        return m.group(0)
    out = HEX.sub(h, value)
    def r_(m):
        nonlocal changed
        rr, gg, bb = (int(m.group(i))/255 for i in (1, 2, 3)); a = m.group(4)
        if a is None: return m.group(0)
        if rr == gg == bb == 0: return m.group(0)                        # sombras negras
        if role == 'bg' and lum((rr, gg, bb)) < 0.25 and float(a) < 0.8: return m.group(0)   # velos oscuros sobre la pantalla
        if rr == gg == bb == 1 and role == 'text': return m.group(0)
        r = fn((rr, gg, bb))
        if not r: return m.group(0)
        changed = True
        x = hex_rgb(r); return 'rgba(%d,%d,%d,%s)' % (round(x[0]*255), round(x[1]*255), round(x[2]*255), a)
    out = RGBA.sub(r_, out)
    return out, changed

BLACK_VARS = ('var(--txt)', 'var(--accent)', 'var(--accent-2)', 'var(--navy)', 'var(--navy2)', 'var(--fsm-navy)', 'var(--role-accent)')
def has_bg(decls):
    return any(role_of(n) == 'bg' for n, v in decls)
def has_black_fill(decls):
    for name, val in decls:
        if role_of(name) == 'bg':
            if val.strip().lower() in BLACK_VARS: return True
            for m in HEX.finditer(val):
                c = hex_rgb(m.group(0))
                if is_gray(c) and lum(c) < 0.25: return True
    return False
def is_white(v):
    v = v.strip().lower()
    return v in ('#fff', '#ffffff', 'white') or bool(re.match(r'rgba\(\s*255\s*,\s*255\s*,\s*255', v))

def selectors(prelude):
    parts, cur = [], []
    for t in prelude:
        if t.type == 'literal' and t.value == ',':
            parts.append(tinycss2.serialize(cur).strip()); cur = []
        else: cur.append(t)
    parts.append(tinycss2.serialize(cur).strip())
    return [p for p in parts if p]

def decl_pairs(rule):
    decls = [d for d in tinycss2.parse_declaration_list(rule.content, skip_whitespace=True, skip_comments=True) if d.type == 'declaration']
    return [(d.name, tinycss2.serialize(d.value).strip()) for d in decls]

BLACK_SEL = set()
def norm_sel(sel): return ' '.join(re.split(r'\s*[>+~]\s*|\s+', sel.strip()))
def inside_black(sel):
    t = norm_sel(sel).split(' ')
    return any(' '.join(t[:i]) in BLACK_SEL for i in range(1, len(t)))

def rule_block(pairs, inside=False):
    black = has_black_fill(pairs) or (inside and not has_bg(pairs))
    out = []
    for name, val in pairs:
        role = role_of(name)
        if role:
            if role == 'text' and black and is_white(val):
                out.append('%s:#141414!important' % name); continue
            if role == 'text' and black and re.match(r'rgba\(\s*255', val.strip().lower()):
                out.append('%s:%s!important' % (name, re.sub(r'rgba\(\s*255\s*,\s*255\s*,\s*255', 'rgba(20,20,20', val.strip(), flags=re.I))); continue
            nv, ch = convert(val, role)
            if ch: out.append('%s:%s!important' % (name, nv))
        elif name.lower() in ('box-shadow',):
            pass
    return out

def selector_ok(s):
    return not re.match(r'^(html|:root)\b', s) and '::view-transition' not in s

def collect_black(rules):
    for r in rules:
        if r.type == 'qualified-rule':
            if has_black_fill(decl_pairs(r)):
                for sel in selectors(r.prelude): BLACK_SEL.add(norm_sel(sel))
        elif r.type == 'at-rule' and r.lower_at_keyword in ('media', 'supports') and r.content is not None:
            collect_black(tinycss2.parse_rule_list(r.content, skip_whitespace=True, skip_comments=True))

def walk(rules, indent=''):
    res = []
    for r in rules:
        if r.type == 'qualified-rule':
            pairs = decl_pairs(r)
            groups = {}
            for sel in selectors(r.prelude):
                if not selector_ok(sel): continue
                body = rule_block(pairs, inside_black(sel))
                if body: groups.setdefault(';'.join(body), []).append(P + sel)
            for body, sels in groups.items(): res.append('%s%s{%s}' % (indent, ','.join(sels), body))
        elif r.type == 'at-rule' and r.lower_at_keyword in ('media', 'supports') and r.content is not None:
            inner = walk(tinycss2.parse_rule_list(r.content, skip_whitespace=True, skip_comments=True), '')
            if inner: res.append('@%s %s{\n%s\n}' % (r.lower_at_keyword, tinycss2.serialize(r.prelude).strip(), '\n'.join(inner)))
    return res


def attr_selectors(decl):
    """Selectores que encuentran un estilo en linea escrito tal cual (con o sin espacio tras los dos puntos)."""
    k, v = decl.split(':', 1); k = k.strip(); v = v.strip()
    forms = {'%s:%s' % (k, v), '%s: %s' % (k, v)}
    m = re.fullmatch(r'#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})', v)
    if m:
        c = hex_rgb(v); forms.add('%s: rgb(%d, %d, %d)' % (k, *(round(x*255) for x in c)))
    out = []
    for f in forms:
        out += ['[style*="%s;"]' % f, '[style*="%s "]' % f, '[style$="%s"]' % f, '[style*="%s!"]' % f]
    return out

def inline_overrides():
    import glob
    seen, rules, combos = set(), [], set()
    files = ['index.html'] + sorted(glob.glob(os.path.join(ROOT, '*.js')))
    for f in files:
        path = f if os.path.isabs(f) else os.path.join(ROOT, f)
        txt = open(path, encoding='utf-8', errors='ignore').read()
        for m in re.finditer(r'style\s*=\s*(?:"([^"]*)"|\'([^\']*)\')', txt):
            st = m.group(1) or m.group(2)
            if '${' in st or '"+' in st or "'+" in st: pass
            decls = [d.strip() for d in st.split(';') if ':' in d and d.strip()]
            black_bg, white_txt = False, False
            for d in decls:
                k, v = (x.strip() for x in d.split(':', 1)); kl = k.lower(); vl = v.lower()
                if '${' in v or 'var(' in vl and not vl.startswith('var(--txt)'): 
                    if not (kl in ('background', 'background-color') and vl == 'var(--txt)'): continue
                if kl in ('background', 'background-color'):
                    if vl == 'var(--txt)': black_bg = True; combos.add(('[style*="%s:var(--txt)"]' % k, None)); continue
                    mm = HEX.fullmatch(v)
                    if mm and is_gray(hex_rgb(v)) and lum(hex_rgb(v)) < 0.25: black_bg = True
                if kl == 'color' and is_white(v): white_txt = True
                role = role_of(k)
                if not role or not HEX.search(v) or (k, v) in seen: continue
                nv, ch = convert(v, role)
                if not ch: continue
                seen.add((k, v))
                prop = k
                if kl in ('border', 'outline'): prop = kl + '-color'; nv = ' '.join(x for x in nv.split() if x.startswith('#') or x.startswith('rgb')) or nv
                elif kl.startswith('border-') and kl.count('-') == 1: prop = kl + '-color'; nv = ' '.join(x for x in nv.split() if x.startswith('#') or x.startswith('rgb')) or nv
                rules.append('%s{%s:%s!important}' % (','.join(P + a for a in attr_selectors(d)), prop, nv))
            if black_bg and white_txt:
                for d in decls:
                    k, v = (x.strip() for x in d.split(':', 1))
                    if k.lower() in ('background', 'background-color') and (HEX.fullmatch(v) or v.lower() == 'var(--txt)'):
                        for a in attr_selectors(d):
                            for b in attr_selectors('color:#fff'):
                                combos.add((a, b))
    for a, b in sorted(c for c in combos if c[1]):
        rules.append('%s%s%s{color:#141414!important}' % (P, a, b))
    return rules

def main():
    out = ['/* GENERADO por tools/gen-tema-oscuro.py a partir de los CSS de la app. No editar a mano: edita el generador o tools/tema-oscuro-base.css y vuelve a correrlo. */']
    base = os.path.join(ROOT, 'tools', 'tema-oscuro-base.css')
    if os.path.exists(base): out.append(open(base, encoding='utf-8').read())
    sheets = [(f, open(os.path.join(ROOT, f), encoding='utf-8').read()) for f in SRC]
    html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    for i, m in enumerate(re.finditer(r'<style[^>]*>(.*?)</style>', html, re.S)):
        sheets.append(('index.html <style> #%d' % (i+1), m.group(1)))
    for name, css in sheets:
        collect_black(tinycss2.parse_stylesheet(css, skip_whitespace=True, skip_comments=True))
    for name, css in sheets:
        rules = walk(tinycss2.parse_stylesheet(css, skip_whitespace=True, skip_comments=True))
        out.append('/* ---- %s ---- */' % name); out += rules
    out.append('/* ---- estilos en linea ---- */'); out += inline_overrides()
    fin = os.path.join(ROOT, 'tools', 'tema-oscuro-final.css')
    if os.path.exists(fin): out.append(open(fin, encoding='utf-8').read())
    open(os.path.join(ROOT, 'tema-oscuro.css'), 'w', encoding='utf-8').write('\n'.join(out) + '\n')
    print('tema-oscuro.css', sum(len(x) for x in out), 'bytes')
main()
