// RTTR Script: the small programming language of the console (console.html).
//
// French keywords (English ones work too), case and accents ignored:
//   si … alors … sinon si … sinon … fin        tant que … faire … fin
//   pour i de 1 à 10 (pas 2) faire … fin       pour chaque x dans liste faire … fin
//   répéter 5 fois … fin                       fonction nom(a, b) … retourner a + b … fin
//   arrêter / continuer                        et, ou, non, vrai, faux, rien
// Statements end at the end of the line (or ';'). Comments start with # or //.
// A function can be called without parentheses at the start of a line: afficher "Bonjour", x
//
// The interpreter is asynchronous: built-in functions may return promises (commands sent to the game).
(function (root) {
  'use strict';

  // ---- Names ----------------------------------------------------------------------------------------------------------
  /** Identifiers ignore case and accents: "Répéter" == "repeter" */
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  const KEYWORDS = {
    si: 'if', if: 'if', alors: 'then', then: 'then', sinon: 'else', else: 'else', fin: 'end', end: 'end',
    tant: 'while', while: 'while', faire: 'do', do: 'do', pour: 'for', for: 'for', chaque: 'each', each: 'each',
    dans: 'in', in: 'in', repeter: 'repeat', repeat: 'repeat', fonction: 'function', function: 'function',
    retourner: 'return', retour: 'return', return: 'return', arreter: 'break', sortir: 'break', break: 'break',
    continuer: 'continue', continue: 'continue', et: 'and', and: 'and', ou: 'or', or: 'or', non: 'not', not: 'not',
    vrai: 'true', true: 'true', faux: 'false', false: 'false', rien: 'nil', nil: 'nil', null: 'nil',
    elif: 'elif', sinonsi: 'elif',
  };
  // Words that only have a meaning at one place (they stay usable as variable names elsewhere)
  const CONTEXT = {
    que: ['que'], de: ['de', 'from'], a: ['a', 'to', 'jusqua'], pas: ['pas', 'step'], fois: ['fois', 'times'],
  };
  const isCtx = (tok, word) => tok.type === 'ident' && CONTEXT[word].includes(tok.value);

  class ScriptError extends Error {
    constructor(message, line) { super(message); this.line = line; }
  }

  // ---- Lexer ------------------------------------------------------------------------------------------------------------
  function tokenize(src) {
    const toks = [];
    let i = 0, line = 1;
    const push = (type, value, extra) => toks.push(Object.assign({type, value, line}, extra));
    while (i < src.length) {
      const c = src[i];
      if (c === '\n') { push('nl'); line++; i++; continue; }
      if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
      if (c === '#' || (c === '/' && src[i + 1] === '/')) { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (c === ';') { push('nl'); i++; continue; }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
        let j = i;
        while (j < src.length && /[0-9_]/.test(src[j])) j++;
        if (src[j] === '.' && /[0-9]/.test(src[j + 1] || '')) { j++; while (j < src.length && /[0-9]/.test(src[j])) j++; }
        push('num', parseFloat(src.slice(i, j).replace(/_/g, '')));
        i = j;
        continue;
      }
      if (c === '"' || c === '\'' || c === '«' || c === '“') {
        const close = c === '«' ? '»' : c === '“' ? '”' : c;
        let j = i + 1, s = '';
        while (j < src.length && src[j] !== close) {
          if (src[j] === '\n') throw new ScriptError('Texte non fermé : il manque ' + close, line);
          if (src[j] === '\\' && j + 1 < src.length) {
            const e = src[++j];
            s += e === 'n' ? '\n' : e === 't' ? '\t' : e;
          } else s += src[j];
          j++;
        }
        if (j >= src.length) throw new ScriptError('Texte non fermé : il manque ' + close, line);
        push('str', s);
        i = j + 1;
        continue;
      }
      if (/[\p{L}_]/u.test(c)) {
        let j = i;
        while (j < src.length && /[\p{L}\p{N}_̀-ͯ]/u.test(src[j])) j++;
        // "l'arbre", "jusqu'à": an apostrophe inside a word is part of it
        while ((src[j] === '\'' || src[j] === '’') && /[\p{L}]/u.test(src[j + 1] || '') && /^(l|d|jusqu|qu)$/i.test(norm(src.slice(i, j)))) {
          j++;
          while (j < src.length && /[\p{L}\p{N}_̀-ͯ]/u.test(src[j])) j++;
        }
        const raw = src.slice(i, j);
        const word = norm(raw).replace(/['’]/g, '');
        if (KEYWORDS[word]) push('kw', KEYWORDS[word], {raw});
        else push('ident', word, {raw});
        i = j;
        continue;
      }
      const two = src.slice(i, i + 2);
      if (['==', '!=', '<>', '<=', '>=', '+=', '-=', '*=', '/=', '≠', '≤', '≥'].includes(two) || ['≠', '≤', '≥'].includes(c)) {
        const op = c === '≠' ? '!=' : c === '≤' ? '<=' : c === '≥' ? '>=' : two === '<>' ? '!=' : two;
        push('op', op);
        i += ['≠', '≤', '≥'].includes(c) ? 1 : 2;
        continue;
      }
      if ('+-*/%<>=()[]{},.:'.includes(c)) { push('op', c); i++; continue; }
      throw new ScriptError('Caractère inattendu : « ' + c + ' »', line);
    }
    push('nl');
    push('eof');
    return toks;
  }

  // ---- Parser -------------------------------------------------------------------------------------------------------------
  function parse(src) {
    const toks = tokenize(src);
    let p = 0;
    const peek = (o = 0) => toks[p + o];
    const next = () => toks[p++];
    const isOp = (v, t = peek()) => t.type === 'op' && t.value === v;
    const isKw = (v, t = peek()) => t.type === 'kw' && t.value === v;
    const describe = t => t.type === 'eof' ? 'la fin du programme' : t.type === 'nl' ? 'la fin de la ligne'
      : t.type === 'str' ? 'le texte "' + t.value + '"' : '« ' + (t.raw || t.value) + ' »';
    const fail = (msg, t = peek()) => { throw new ScriptError(msg, t.line); };
    const expectOp = (v, what) => { if (!isOp(v)) fail('Il manque « ' + v + ' »' + (what ? ' ' + what : '') + ', trouvé ' + describe(peek())); return next(); };
    const skipNl = () => { while (peek().type === 'nl') p++; };
    const endOfStatement = () => {
      const t = peek();
      if (t.type === 'nl') { p++; return; }
      if (t.type === 'eof' || isKw('end', t) || isKw('else', t) || isKw('elif', t)) return;
      fail('Fin de ligne attendue, trouvé ' + describe(t));
    };

    function block(...enders) {
      const body = [];
      for (;;) {
        skipNl();
        const t = peek();
        if (t.type === 'eof') return body;
        if (t.type === 'kw' && enders.includes(t.value)) return body;
        body.push(statement());
      }
    }
    function expectEnd(start, what) {
      skipNl();
      if (!isKw('end')) fail('Il manque « fin » pour le « ' + what + ' » de la ligne ' + start.line);
      next();
    }

    function statement() {
      const t = peek();
      const line = t.line;
      if (t.type === 'kw') {
        switch (t.value) {
          case 'if': { next(); return ifStatement(t); }
          case 'while': {
            next();
            if (isCtx(peek(), 'que')) next();
            const cond = expression(true);
            if (isKw('do')) next();
            const body = block('end');
            expectEnd(t, t.raw);
            return {type: 'while', cond, body, line};
          }
          case 'for': {
            next();
            if (isKw('each')) {
              next();
              const v = peek();
              if (v.type !== 'ident') fail('Nom de variable attendu après « pour chaque »');
              next();
              if (!isKw('in')) fail('« dans » attendu : pour chaque ' + v.value + ' dans liste');
              next();
              const list = expression(true);
              if (isKw('do')) next();
              const body = block('end');
              expectEnd(t, t.raw);
              return {type: 'foreach', name: v.value, list, body, line};
            }
            const v = peek();
            if (v.type !== 'ident') fail('Nom de variable attendu après « pour »');
            next();
            if (isCtx(peek(), 'de')) next();
            else if (isOp('=')) next();
            else fail('« de » attendu : pour ' + v.value + ' de 1 à 10');
            const from = expression(true);
            if (!isCtx(peek(), 'a')) fail('« à » attendu : pour ' + v.value + ' de 1 à 10');
            next();
            const to = expression(true);
            let step = null;
            if (isCtx(peek(), 'pas')) { next(); step = expression(true); }
            if (isKw('do')) next();
            const body = block('end');
            expectEnd(t, t.raw);
            return {type: 'for', name: v.value, from, to, step, body, line};
          }
          case 'repeat': {
            next();
            const count = expression(true);
            if (isCtx(peek(), 'fois')) next();
            if (isKw('do')) next();
            const body = block('end');
            expectEnd(t, t.raw);
            return {type: 'repeat', count, body, line};
          }
          case 'function': {
            next();
            const n = peek();
            if (n.type !== 'ident') fail('Nom de fonction attendu après « fonction »');
            next();
            const params = paramList();
            const body = block('end');
            expectEnd(t, 'fonction');
            return {type: 'function', name: n.value, params, body, line};
          }
          case 'return': {
            next();
            const value = (peek().type === 'nl' || peek().type === 'eof' || isKw('end')) ? null : expression(true);
            endOfStatement();
            return {type: 'return', value, line};
          }
          case 'break': next(); endOfStatement(); return {type: 'break', line};
          case 'continue': next(); endOfStatement(); return {type: 'continue', line};
          case 'end': fail('« fin » en trop : aucun bloc à fermer');
          // fallthrough (fail throws)
          case 'else': case 'elif': fail('« sinon » sans « si »');
          // fallthrough
          default: break;
        }
      }
      // Call without parentheses: afficher "x =", x
      if (t.type === 'ident') {
        const n = peek(1);
        if (n.type === 'num' || n.type === 'str' || n.type === 'ident' || (n.type === 'kw' && ['true', 'false', 'nil', 'not'].includes(n.value))
          || (n.type === 'op' && (n.value === '[' || n.value === '{'))) {
          next();
          const args = [expression(true)];
          while (isOp(',')) { next(); args.push(expression(true)); }
          endOfStatement();
          return {type: 'expr', expr: {type: 'call', callee: {type: 'var', name: t.value, raw: t.raw, line}, args, line}, line};
        }
      }
      const target = expression(false);
      if (peek().type === 'op' && ['=', '+=', '-=', '*=', '/='].includes(peek().value)) {
        const op = next().value;
        if (!['var', 'index', 'member'].includes(target.type)) fail('On ne peut pas donner une valeur à cette expression');
        let value = expression(true);
        if (op !== '=') value = {type: 'bin', op: op[0], left: target, right: value, line};
        endOfStatement();
        return {type: 'assign', target, value, line};
      }
      endOfStatement();
      return {type: 'expr', expr: target, line};
    }

    function ifStatement(start) {
      const cond = expression(true);
      if (isKw('then')) next();
      const body = block('end', 'else', 'elif');
      let orelse = null;
      if (isKw('elif') || (isKw('else') && isKw('if', peek(1)))) {
        const t = next();
        if (t.value === 'else') next();
        orelse = [Object.assign(ifStatement(start), {line: t.line})];
        return {type: 'if', cond, body, orelse, line: start.line};
      }
      if (isKw('else')) { next(); orelse = block('end'); }
      expectEnd(start, start.raw);
      return {type: 'if', cond, body, orelse, line: start.line};
    }

    function paramList() {
      expectOp('(', 'après le nom de la fonction');
      const params = [];
      skipNl();
      while (!isOp(')')) {
        const t = next();
        if (t.type !== 'ident') fail('Nom de paramètre attendu', t);
        params.push(t.value);
        skipNl();
        if (isOp(',')) { next(); skipNl(); } else if (!isOp(')')) fail('« , » ou « ) » attendu');
      }
      next();
      return params;
    }

    // Expressions, from the lowest priority. eqAssign: "=" compares (false at the start of a statement, where it assigns)
    function expression(eqAssign) { return orExpr(eqAssign); }
    function orExpr(eq) {
      let left = andExpr(eq);
      while (isKw('or')) { const t = next(); left = {type: 'or', left, right: andExpr(eq), line: t.line}; }
      return left;
    }
    function andExpr(eq) {
      let left = notExpr(eq);
      while (isKw('and')) { const t = next(); left = {type: 'and', left, right: notExpr(eq), line: t.line}; }
      return left;
    }
    function notExpr(eq) {
      if (isKw('not')) { const t = next(); return {type: 'not', expr: notExpr(eq), line: t.line}; }
      return comparison(eq);
    }
    function comparison(eq) {
      let left = additive();
      for (;;) {
        const t = peek();
        if (t.type !== 'op') return left;
        let op = t.value;
        if (op === '=' && eq) op = '==';
        if (!['==', '!=', '<', '>', '<=', '>='].includes(op)) return left;
        next();
        left = {type: 'bin', op, left, right: additive(), line: t.line};
      }
    }
    function additive() {
      let left = multiplicative();
      while (isOp('+') || isOp('-')) { const t = next(); left = {type: 'bin', op: t.value, left, right: multiplicative(), line: t.line}; }
      return left;
    }
    function multiplicative() {
      let left = unary();
      while (isOp('*') || isOp('/') || isOp('%')) { const t = next(); left = {type: 'bin', op: t.value, left, right: unary(), line: t.line}; }
      return left;
    }
    function unary() {
      if (isOp('-')) { const t = next(); return {type: 'neg', expr: unary(), line: t.line}; }
      if (isOp('+')) { next(); return unary(); }
      return postfix();
    }
    function postfix() {
      let e = primary();
      for (;;) {
        if (isOp('(')) {
          const t = next();
          const args = [];
          skipNl();
          while (!isOp(')')) {
            args.push(expression(true));
            skipNl();
            if (isOp(',')) { next(); skipNl(); } else if (!isOp(')')) fail('« , » ou « ) » attendu dans l\'appel');
          }
          next();
          e = {type: 'call', callee: e, args, line: t.line};
        } else if (isOp('[')) {
          const t = next();
          const index = expression(true);
          expectOp(']');
          e = {type: 'index', obj: e, index, line: t.line};
        } else if (isOp('.')) {
          const t = next();
          const n = next();
          if (n.type !== 'ident' && n.type !== 'kw') fail('Nom attendu après « . »', n);
          e = {type: 'member', obj: e, name: n.type === 'kw' ? norm(n.raw) : n.value, line: t.line};
        } else return e;
      }
    }
    function primary() {
      const t = next();
      switch (t.type) {
        case 'num': return {type: 'lit', value: t.value, line: t.line};
        case 'str': return {type: 'lit', value: t.value, line: t.line};
        case 'ident': return {type: 'var', name: t.value, raw: t.raw, line: t.line};
        case 'kw':
          if (t.value === 'true') return {type: 'lit', value: true, line: t.line};
          if (t.value === 'false') return {type: 'lit', value: false, line: t.line};
          if (t.value === 'nil') return {type: 'lit', value: null, line: t.line};
          if (t.value === 'function') {
            const params = paramList();
            const body = block('end');
            expectEnd(t, 'fonction');
            return {type: 'lambda', params, body, line: t.line};
          }
          break;
        case 'op':
          if (t.value === '(') {
            skipNl();
            const e = expression(true);
            skipNl();
            expectOp(')', 'pour fermer la parenthèse');
            return e;
          }
          if (t.value === '[') {
            const items = [];
            skipNl();
            while (!isOp(']')) {
              items.push(expression(true));
              skipNl();
              if (isOp(',')) { next(); skipNl(); } else if (!isOp(']')) fail('« , » ou « ] » attendu dans la liste');
            }
            next();
            return {type: 'list', items, line: t.line};
          }
          if (t.value === '{') {
            const entries = [];
            skipNl();
            while (!isOp('}')) {
              const k = next();
              if (k.type !== 'ident' && k.type !== 'str') fail('Nom de champ attendu', k);
              expectOp(':');
              entries.push([k.type === 'ident' ? k.value : k.value, expression(true)]);
              skipNl();
              if (isOp(',')) { next(); skipNl(); } else if (!isOp('}')) fail('« , » ou « } » attendu');
            }
            next();
            return {type: 'object', entries, line: t.line};
          }
          break;
      }
      fail('Valeur attendue, trouvé ' + describe(t), t);
    }

    const body = block();
    return {type: 'program', body};
  }

  // ---- Values -------------------------------------------------------------------------------------------------------------
  const isPos = v => v && typeof v === 'object' && !Array.isArray(v) && typeof v.x === 'number' && typeof v.y === 'number';

  function show(v, nested) {
    if (v === null || v === undefined) return 'rien';
    if (v === true) return 'vrai';
    if (v === false) return 'faux';
    if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(Math.round(v * 1000) / 1000).replace('.', ',');
    if (typeof v === 'string') return nested ? '"' + v + '"' : v;
    if (Array.isArray(v)) return '[' + v.map(x => show(x, true)).join(', ') + ']';
    if (v instanceof UserFunction) return 'fonction ' + v.name;
    if (typeof v === 'function') return 'fonction ' + (v.scriptName || '');
    if (isPos(v) && Object.keys(v).length === 2) return '(' + v.x + ', ' + v.y + ')';
    return '{' + Object.keys(v).map(k => k + ': ' + show(v[k], true)).join(', ') + '}';
  }
  function typeName(v) {
    if (v === null || v === undefined) return 'rien';
    if (typeof v === 'boolean') return 'booléen';
    if (typeof v === 'number') return 'nombre';
    if (typeof v === 'string') return 'texte';
    if (Array.isArray(v)) return 'liste';
    if (v instanceof UserFunction || typeof v === 'function') return 'fonction';
    if (isPos(v)) return 'position';
    return 'objet';
  }
  const truthy = v => !(v === null || v === undefined || v === false || v === 0 || v === '' || (Array.isArray(v) && v.length === 0));
  function equals(a, b) {
    if (a === b) return true;
    if (a === null || b === null || a === undefined || b === undefined) return false;
    if (typeof a === 'string' && typeof b === 'string') return norm(a) === norm(b);
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => equals(x, b[i]));
    if (typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
      const ka = Object.keys(a), kb = Object.keys(b);
      return ka.length === kb.length && ka.every(k => equals(a[k], b[k]));
    }
    return false;
  }

  class UserFunction {
    constructor(name, params, body, env) { Object.assign(this, {name, params, body, env}); }
  }
  class Env {
    constructor(parent) { this.vars = new Map(); this.parent = parent; }
    find(name) { for (let e = this; e; e = e.parent) if (e.vars.has(name)) return e; return null; }
    get(name) { const e = this.find(name); return e ? e.vars.get(name) : undefined; }
    has(name) { return !!this.find(name); }
    set(name, v) { (this.find(name) || this).vars.set(name, v); }
    define(name, v) { this.vars.set(name, v); }
  }
  class BreakSignal {}
  class ContinueSignal {}
  class ReturnSignal { constructor(v) { this.value = v; } }
  class StopSignal {}

  // ---- Interpreter --------------------------------------------------------------------------------------------------------
  /**
   * new Interpreter({builtins, onLine, shouldStop})
   *  builtins: {name: function(args, ctx)} (names are normalized; a function may return a promise)
   *  onLine(line): called before each statement (may return a promise to wait for)
   *  print(text): output of afficher()
   *  shouldStop(): true to stop the program (checked before each statement)
   */
  class Interpreter {
    constructor(options = {}) {
      this.options = options;
      this.globals = new Env(null);
      this.steps = 0;
      this.depth = 0;
      this.builtins = new Map();
      for (const [name, fn] of Object.entries(Object.assign({}, CORE, options.builtins || {}))) {
        for (const alias of name.split('|')) this.builtins.set(norm(alias), Object.assign(fn, {scriptName: name.split('|')[0]}));
      }
    }

    async run(src) {
      const program = typeof src === 'string' ? parse(src) : src;
      try {
        await this.execBlock(program.body, this.globals);
      } catch (e) {
        if (e instanceof StopSignal) return 'stopped';
        if (e instanceof BreakSignal || e instanceof ContinueSignal) throw new ScriptError('« arrêter » ou « continuer » hors d\'une boucle', this.line);
        if (e instanceof ReturnSignal) return 'done';
        throw e;
      }
      return 'done';
    }

    async tick(line) {
      this.line = line;
      if (this.options.shouldStop && this.options.shouldStop()) throw new StopSignal();
      // onLine may return a promise: the console slows the program down to show the running line
      if (this.options.onLine) { const r = this.options.onLine(line); if (r && r.then) await r; }
      // Let the page breathe: long loops would freeze it
      if (++this.steps % 400 === 0) await new Promise(r => setTimeout(r, 0));
    }

    async execBlock(body, env) {
      for (const s of body) await this.exec(s, env);
    }

    async loopBody(body, env) {
      try {
        await this.execBlock(body, env);
      } catch (e) {
        if (e instanceof BreakSignal) return false;
        if (e instanceof ContinueSignal) return true;
        throw e;
      }
      return true;
    }

    async exec(s, env) {
      await this.tick(s.line);
      switch (s.type) {
        case 'expr': await this.eval(s.expr, env); return;
        case 'assign': return this.assign(s.target, await this.eval(s.value, env), env);
        case 'if':
          if (truthy(await this.eval(s.cond, env))) await this.execBlock(s.body, env);
          else if (s.orelse) await this.execBlock(s.orelse, env);
          return;
        case 'while':
          while (truthy(await this.eval(s.cond, env))) {
            if (!await this.loopBody(s.body, env)) break;
            await this.tick(s.line);
          }
          return;
        case 'for': {
          const from = this.num(await this.eval(s.from, env), s.line, 'le début de la boucle');
          const to = this.num(await this.eval(s.to, env), s.line, 'la fin de la boucle');
          const step = s.step ? this.num(await this.eval(s.step, env), s.line, 'le pas') : (to >= from ? 1 : -1);
          if (step === 0) throw new ScriptError('Le pas de la boucle ne peut pas être 0', s.line);
          for (let i = from; step > 0 ? i <= to : i >= to; i += step) {
            env.set(s.name, i);
            if (!await this.loopBody(s.body, env)) break;
            await this.tick(s.line);
          }
          return;
        }
        case 'foreach': {
          let list = await this.eval(s.list, env);
          if (typeof list === 'string') list = Array.from(list);
          else if (list && typeof list === 'object' && !Array.isArray(list)) list = Object.keys(list);
          if (!Array.isArray(list)) throw new ScriptError('« pour chaque » a besoin d\'une liste, pas de : ' + typeName(list), s.line);
          for (const item of list.slice()) {
            env.set(s.name, item);
            if (!await this.loopBody(s.body, env)) break;
            await this.tick(s.line);
          }
          return;
        }
        case 'repeat': {
          const n = this.num(await this.eval(s.count, env), s.line, 'le nombre de répétitions');
          for (let i = 0; i < n; i++) {
            if (!await this.loopBody(s.body, env)) break;
            await this.tick(s.line);
          }
          return;
        }
        case 'function': env.set(s.name, new UserFunction(s.name, s.params, s.body, env)); return;
        case 'return': throw new ReturnSignal(s.value ? await this.eval(s.value, env) : null);
        case 'break': throw new BreakSignal();
        case 'continue': throw new ContinueSignal();
      }
      throw new ScriptError('Instruction inconnue', s.line);
    }

    async assign(target, value, env) {
      if (target.type === 'var') {
        if (!env.has(target.name) && this.builtins.has(target.name))
          throw new ScriptError('« ' + target.raw + ' » est une fonction du langage : choisissez un autre nom de variable', target.line);
        env.set(target.name, value);
        return;
      }
      const obj = await this.eval(target.obj, env);
      if (target.type === 'index') {
        const i = await this.eval(target.index, env);
        if (Array.isArray(obj)) {
          const k = this.listIndex(obj, i, target.line, true);
          obj[k] = value;
        } else if (obj && typeof obj === 'object') obj[String(i)] = value;
        else throw new ScriptError('On ne peut pas modifier un élément de : ' + typeName(obj), target.line);
        return;
      }
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new ScriptError('« .' + target.name + ' » : ce n\'est pas un objet (' + typeName(obj) + ')', target.line);
      obj[target.name] = value;
    }

    num(v, line, what) {
      if (typeof v !== 'number' || isNaN(v)) throw new ScriptError('Il faut un nombre pour ' + what + ', pas : ' + show(v, true), line);
      return v;
    }

    /** Lists are numbered from 1, like the loops (negative indexes count from the end) */
    listIndex(list, i, line, forWrite) {
      if (typeof i !== 'number' || !Number.isInteger(i)) throw new ScriptError('Position dans la liste invalide : ' + show(i, true), line);
      const k = i < 0 ? list.length + i : i - 1;
      if (k < 0 || k > list.length || (k === list.length && !forWrite))
        throw new ScriptError('La liste n\'a pas d\'élément n°' + i + ' (elle en a ' + list.length + ')', line);
      return k;
    }

    async eval(e, env) {
      switch (e.type) {
        case 'lit': return e.value;
        case 'var': {
          if (env.has(e.name)) return env.get(e.name);
          if (this.builtins.has(e.name)) return this.builtins.get(e.name);
          throw new ScriptError('Variable inconnue : « ' + e.raw + ' »' + this.suggest(e.name), e.line);
        }
        case 'list': { const out = []; for (const x of e.items) out.push(await this.eval(x, env)); return out; }
        case 'object': { const out = {}; for (const [k, x] of e.entries) out[k] = await this.eval(x, env); return out; }
        case 'lambda': return new UserFunction('anonyme', e.params, e.body, env);
        case 'and': return truthy(await this.eval(e.left, env)) ? truthy(await this.eval(e.right, env)) : false;
        case 'or': return truthy(await this.eval(e.left, env)) ? true : truthy(await this.eval(e.right, env));
        case 'not': return !truthy(await this.eval(e.expr, env));
        case 'neg': return -this.num(await this.eval(e.expr, env), e.line, '« - »');
        case 'bin': return this.binary(e.op, await this.eval(e.left, env), await this.eval(e.right, env), e.line);
        case 'index': {
          const obj = await this.eval(e.obj, env);
          const i = await this.eval(e.index, env);
          if (Array.isArray(obj)) return obj[this.listIndex(obj, i, e.line)];
          if (typeof obj === 'string') return Array.from(obj)[this.listIndex(Array.from(obj), i, e.line)];
          if (obj && typeof obj === 'object') return obj[String(i)] === undefined ? null : obj[String(i)];
          throw new ScriptError('On ne peut pas prendre un élément de : ' + typeName(obj), e.line);
        }
        case 'member': {
          const obj = await this.eval(e.obj, env);
          if (Array.isArray(obj) || typeof obj === 'string') {
            if (['longueur', 'taille', 'length'].includes(e.name)) return Array.from(obj).length;
          }
          if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new ScriptError('« .' + e.name + ' » : ce n\'est pas un objet (' + typeName(obj) + ')', e.line);
          return obj[e.name] === undefined ? null : obj[e.name];
        }
        case 'call': {
          const c = e.callee;
          if (c.type === 'var' && !env.has(c.name) && !this.builtins.has(c.name))
            throw new ScriptError('Fonction inconnue : « ' + c.raw + ' »' + this.suggest(c.name), e.line);
          const fn = await this.eval(c, env);
          const args = [];
          for (const a of e.args) args.push(await this.eval(a, env));
          return this.call(fn, args, e.line, e.callee.raw || '');
        }
      }
      throw new ScriptError('Expression inconnue', e.line);
    }

    async call(fn, args, line, name) {
      if (fn instanceof UserFunction) {
        if (++this.depth > 200) { this.depth = 0; throw new ScriptError('Trop d\'appels imbriqués (récursion infinie ?)', line); }
        const scope = new Env(fn.env);
        fn.params.forEach((p, i) => scope.define(p, args[i] === undefined ? null : args[i]));
        try {
          await this.execBlock(fn.body, scope);
          return null;
        } catch (err) {
          if (err instanceof ReturnSignal) return err.value;
          if (err instanceof BreakSignal || err instanceof ContinueSignal)
            throw new ScriptError('« arrêter » ou « continuer » hors d\'une boucle (dans la fonction ' + fn.name + ')', this.line);
          throw err;
        } finally {
          this.depth--;
        }
      }
      if (typeof fn === 'function') {
        try {
          const r = await fn(args, this, line);
          return r === undefined ? null : r;
        } catch (err) {
          if (err instanceof ScriptError || err instanceof StopSignal) {
            if (err instanceof ScriptError && err.line === undefined) err.line = line;
            throw err;
          }
          throw new ScriptError(err && err.message ? err.message : String(err), line);
        }
      }
      throw new ScriptError((name ? '« ' + name + ' » n\'est pas une fonction' : 'Ce n\'est pas une fonction') + ' (' + typeName(fn) + ')', line);
    }

    binary(op, a, b, line) {
      switch (op) {
        case '==': return equals(a, b);
        case '!=': return !equals(a, b);
        case '+':
          if (typeof a === 'string' || typeof b === 'string') return show(a) + show(b);
          if (Array.isArray(a) && Array.isArray(b)) return a.concat(b);
          if (isPos(a) && isPos(b)) return {x: a.x + b.x, y: a.y + b.y};
          return this.num(a, line, '« + »') + this.num(b, line, '« + »');
        case '-':
          if (isPos(a) && isPos(b)) return {x: a.x - b.x, y: a.y - b.y};
          return this.num(a, line, '« - »') - this.num(b, line, '« - »');
        case '*':
          if (typeof a === 'string' && typeof b === 'number') return a.repeat(Math.max(0, b));
          return this.num(a, line, '« * »') * this.num(b, line, '« * »');
        case '/': {
          const d = this.num(b, line, '« / »');
          if (d === 0) throw new ScriptError('Division par zéro', line);
          return this.num(a, line, '« / »') / d;
        }
        case '%': {
          const d = this.num(b, line, '« % »');
          if (d === 0) throw new ScriptError('Division par zéro', line);
          const r = this.num(a, line, '« % »') % d;
          return r < 0 ? r + Math.abs(d) : r;
        }
        case '<': case '>': case '<=': case '>=': {
          if (!((typeof a === 'number' && typeof b === 'number') || (typeof a === 'string' && typeof b === 'string')))
            throw new ScriptError('Comparaison impossible entre ' + show(a, true) + ' et ' + show(b, true), line);
          return op === '<' ? a < b : op === '>' ? a > b : op === '<=' ? a <= b : a >= b;
        }
      }
      throw new ScriptError('Opérateur inconnu ' + op, line);
    }

    suggest(name) {
      const names = [...this.builtins.keys(), ...this.globals.vars.keys()];
      let best = null, bestD = Math.min(3, Math.max(1, Math.floor(name.length / 3)) + 1);
      for (const n of names) {
        const d = distance(name, n);
        if (d < bestD) { best = n; bestD = d; }
      }
      return best ? ' (vouliez-vous dire « ' + best + ' » ?)' : '';
    }
  }

  function distance(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 99;
    const d = Array.from({length: a.length + 1}, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++)
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }

  // ---- Built-in functions of the language (the game ones are added by the console) --------------------------------------
  const needNum = (v, what) => {
    if (typeof v !== 'number' || isNaN(v)) throw new ScriptError(what + ' : il faut un nombre, pas ' + show(v, true));
    return v;
  };
  const needList = (v, what) => {
    if (!Array.isArray(v)) throw new ScriptError(what + ' : il faut une liste, pas ' + show(v, true));
    return v;
  };
  const CORE = {
    'afficher|print|ecrire|dire': (args, it) => { if (it.options.print) it.options.print(args.map(a => show(a)).join(' ')); },
    'attendre|wait|pause': async (args, it) => {
      const s = args.length ? needNum(args[0], 'attendre') : 1;
      const end = Date.now() + s * 1000;
      while (Date.now() < end) {
        if (it.options.shouldStop && it.options.shouldStop()) throw new StopSignal();
        await new Promise(r => setTimeout(r, Math.min(100, Math.max(0, end - Date.now()))));
      }
    },
    'longueur|taille|len|length': ([v]) => {
      if (typeof v === 'string' || Array.isArray(v)) return Array.from(v).length;
      if (v && typeof v === 'object') return Object.keys(v).length;
      throw new ScriptError('longueur : il faut une liste ou un texte');
    },
    'ajouter|append|push': ([list, v]) => { needList(list, 'ajouter').push(v); return list; },
    'retirer|enlever|remove|pop': ([list, i]) => {
      needList(list, 'retirer');
      if (!list.length) return null;
      if (i === undefined) return list.pop();
      const k = needNum(i, 'retirer') < 0 ? list.length + i : i - 1;
      if (k < 0 || k >= list.length) throw new ScriptError('retirer : pas d\'élément n°' + i);
      return list.splice(k, 1)[0];
    },
    'contient|contains': ([list, v]) => {
      if (typeof list === 'string') return norm(list).includes(norm(show(v)));
      return needList(list, 'contient').some(x => equals(x, v));
    },
    'trier|sort': async ([list, key], it, line) => {
      const items = needList(list, 'trier').slice();
      if (key === undefined) return items.sort((a, b) => (typeof a === 'number' && typeof b === 'number') ? a - b : show(a).localeCompare(show(b)));
      const keyed = [];
      for (const x of items) keyed.push([await it.call(key, [x], line), x]);
      keyed.sort((a, b) => (typeof a[0] === 'number' && typeof b[0] === 'number') ? a[0] - b[0] : show(a[0]).localeCompare(show(b[0])));
      return keyed.map(k => k[1]);
    },
    'inverser|reverse': ([list]) => needList(list, 'inverser').slice().reverse(),
    'liste|list': ([n, v]) => (n === undefined ? [] : Array.from({length: Math.max(0, needNum(n, 'liste'))}, () => (v === undefined ? null : v))),
    'intervalle|range': ([a, b]) => {
      if (b === undefined) { b = a; a = 1; }
      needNum(a, 'intervalle'); needNum(b, 'intervalle');
      const out = [];
      for (let i = a; i <= b; i++) out.push(i);
      return out;
    },
    'aleatoire|hasard|random': ([a, b]) => {
      if (Array.isArray(a)) return a.length ? a[Math.floor(Math.random() * a.length)] : null;
      if (a === undefined) return Math.random();
      if (b === undefined) { b = a; a = 1; }
      a = Math.ceil(needNum(a, 'aleatoire')); b = Math.floor(needNum(b, 'aleatoire'));
      return a + Math.floor(Math.random() * (b - a + 1));
    },
    'abs': ([v]) => Math.abs(needNum(v, 'abs')),
    'min': args => { const l = Array.isArray(args[0]) ? args[0] : args; return l.length ? Math.min(...l.map(v => needNum(v, 'min'))) : null; },
    'max': args => { const l = Array.isArray(args[0]) ? args[0] : args; return l.length ? Math.max(...l.map(v => needNum(v, 'max'))) : null; },
    'somme|sum': ([l]) => needList(l, 'somme').reduce((s, v) => s + needNum(v, 'somme'), 0),
    'arrondi|round': ([v]) => Math.round(needNum(v, 'arrondi')),
    'plancher|entier|floor': ([v]) => Math.floor(needNum(v, 'plancher')),
    'plafond|ceil': ([v]) => Math.ceil(needNum(v, 'plafond')),
    'racine|sqrt': ([v]) => Math.sqrt(needNum(v, 'racine')),
    'texte|str|chaine': ([v]) => show(v),
    'en_nombre|vers_nombre|num|number': ([v]) => {
      const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
      return isNaN(n) ? null : n;
    },
    'type': ([v]) => typeName(v),
    'pos|position|point': ([x, y]) => {
      if (isPos(x)) return {x: x.x, y: x.y};
      return {x: Math.round(needNum(x, 'pos')), y: Math.round(needNum(y, 'pos'))};
    },
    'erreur|error': ([msg]) => { throw new ScriptError(show(msg)); },
    'maintenant|horloge|now': () => Date.now() / 1000,
  };

  const api = {parse, tokenize, Interpreter, ScriptError, StopSignal, UserFunction, show, typeName, truthy, equals, norm, isPos, KEYWORDS, CORE};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RttrScript = api;
})(typeof self !== 'undefined' ? self : this);
