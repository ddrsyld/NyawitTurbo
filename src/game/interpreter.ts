import { SawitSimulation } from './simulation';
import { Direction, EntityType, GroundType, ItemType } from './types';

export class ScriptError extends Error {
  public line: number;
  constructor(message: string, line: number) {
    super(message);
    this.line = line;
    this.name = 'ScriptError';
  }
}

type TokenType =
  | 'NUMBER'
  | 'STRING'
  | 'IDENT'
  | 'KEYWORD'
  | 'OP'
  | 'PUNCT'
  | 'NEWLINE'
  | 'INDENT'
  | 'DEDENT'
  | 'EOF';

interface Token {
  type: TokenType;
  value: string;
  line: number;
}

const KEYWORDS = new Set([
  'if',
  'elif',
  'else',
  'while',
  'for',
  'in',
  'def',
  'return',
  'break',
  'continue',
  'pass',
  'and',
  'or',
  'not',
  'True',
  'False',
  'None',
]);

function tokenize(source: string): Token[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const tokens: Token[] = [];
  const indentStack: number[] = [0];
  let bracketDepth = 0;

  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    const rawLine = lines[i];

    // Check blank or comment-only lines
    let pos = 0;
    let indent = 0;
    while (pos < rawLine.length && (rawLine[pos] === ' ' || rawLine[pos] === '\t')) {
      indent += rawLine[pos] === '\t' ? 4 : 1;
      pos++;
    }

    if (pos >= rawLine.length || rawLine[pos] === '#') {
      continue;
    }

    if (bracketDepth === 0) {
      const currentIndent = indentStack[indentStack.length - 1];
      if (indent > currentIndent) {
        indentStack.push(indent);
        tokens.push({ type: 'INDENT', value: '', line: lineNum });
      } else if (indent < currentIndent) {
        while (indentStack.length > 1 && indent < indentStack[indentStack.length - 1]) {
          indentStack.pop();
          tokens.push({ type: 'DEDENT', value: '', line: lineNum });
        }
        if (indent !== indentStack[indentStack.length - 1]) {
          throw new ScriptError('Indentasi tidak konsisten (IndentationError)', lineNum);
        }
      }
    }

    while (pos < rawLine.length) {
      const ch = rawLine[pos];
      if (ch === ' ' || ch === '\t') {
        pos++;
        continue;
      }
      if (ch === '#') {
        break;
      }

      // String literal
      if (ch === '"' || ch === "'") {
        const quote = ch;
        pos++;
        let str = '';
        let closed = false;
        while (pos < rawLine.length) {
          const c = rawLine[pos];
          if (c === '\\' && pos + 1 < rawLine.length) {
            const next = rawLine[pos + 1];
            if (next === 'n') str += '\n';
            else if (next === 't') str += '\t';
            else str += next;
            pos += 2;
            continue;
          }
          if (c === quote) {
            closed = true;
            pos++;
            break;
          }
          str += c;
          pos++;
        }
        if (!closed) {
          throw new ScriptError('String tidak ditutup dengan tanda kutip', lineNum);
        }
        tokens.push({ type: 'STRING', value: str, line: lineNum });
        continue;
      }

      // Number
      if (/[0-9]/.test(ch) || (ch === '.' && pos + 1 < rawLine.length && /[0-9]/.test(rawLine[pos + 1]))) {
        const start = pos;
        let hasDot = false;
        while (pos < rawLine.length) {
          const c = rawLine[pos];
          if (/[0-9]/.test(c)) {
            pos++;
          } else if (c === '.' && !hasDot) {
            hasDot = true;
            pos++;
          } else {
            break;
          }
        }
        tokens.push({ type: 'NUMBER', value: rawLine.slice(start, pos), line: lineNum });
        continue;
      }

      // Identifier or keyword
      if (/[a-zA-Z_]/.test(ch)) {
        const start = pos;
        while (pos < rawLine.length && /[a-zA-Z0-9_]/.test(rawLine[pos])) {
          pos++;
        }
        const word = rawLine.slice(start, pos);
        tokens.push({
          type: KEYWORDS.has(word) ? 'KEYWORD' : 'IDENT',
          value: word,
          line: lineNum,
        });
        continue;
      }

      // Two-char operators
      const two = rawLine.slice(pos, pos + 2);
      if (
        ['==', '!=', '<=', '>=', '//', '**', '+=', '-=', '*=', '/=', '%='].includes(two)
      ) {
        tokens.push({ type: 'OP', value: two, line: lineNum });
        pos += 2;
        continue;
      }

      // Single-char operators
      if ('+-*/%<>=!'.includes(ch)) {
        tokens.push({ type: 'OP', value: ch, line: lineNum });
        pos++;
        continue;
      }

      // Punctuation
      if ('()[]{},:.'.includes(ch)) {
        if (ch === '(' || ch === '[' || ch === '{') bracketDepth++;
        if (ch === ')' || ch === ']' || ch === '}') bracketDepth = Math.max(0, bracketDepth - 1);
        tokens.push({ type: 'PUNCT', value: ch, line: lineNum });
        pos++;
        continue;
      }

      throw new ScriptError(`Karakter tidak dikenal: "${ch}"`, lineNum);
    }

    if (bracketDepth === 0) {
      tokens.push({ type: 'NEWLINE', value: '\n', line: lineNum });
    }
  }

  while (indentStack.length > 1) {
    indentStack.pop();
    tokens.push({ type: 'DEDENT', value: '', line: lines.length || 1 });
  }
  tokens.push({ type: 'EOF', value: '', line: lines.length || 1 });
  return tokens;
}

// --- AST Nodes ---

type Expr =
  | { kind: 'Literal'; value: RuntimeValue; line: number }
  | { kind: 'Var'; name: string; line: number }
  | { kind: 'List'; items: Expr[]; line: number }
  | { kind: 'Dict'; entries: { key: Expr; value: Expr }[]; line: number }
  | { kind: 'Unary'; op: string; right: Expr; line: number }
  | { kind: 'Binary'; op: string; left: Expr; right: Expr; line: number }
  | { kind: 'Compare'; left: Expr; ops: string[]; rights: Expr[]; line: number }
  | { kind: 'Ternary'; cond: Expr; ifTrue: Expr; ifFalse: Expr; line: number }
  | { kind: 'Call'; callee: Expr; args: Expr[]; line: number }
  | { kind: 'Member'; object: Expr; property: string; line: number }
  | { kind: 'Index'; object: Expr; index: Expr; line: number };

type Stmt =
  | { kind: 'ExprStmt'; expr: Expr; line: number }
  | { kind: 'Assign'; targets: Expr[]; op: string; values: Expr[]; line: number }
  | { kind: 'If'; branches: { cond: Expr; body: Stmt[] }[]; elseBody: Stmt[] | null; line: number }
  | { kind: 'While'; cond: Expr; body: Stmt[]; line: number }
  | { kind: 'For'; varName: string; iterable: Expr; body: Stmt[]; line: number }
  | { kind: 'Def'; name: string; params: string[]; body: Stmt[]; line: number }
  | { kind: 'Return'; value: Expr | null; line: number }
  | { kind: 'Break'; line: number }
  | { kind: 'Continue'; line: number }
  | { kind: 'Pass'; line: number };

class Parser {
  private tokens: Token[];
  private pos = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(offset = 0): Token {
    return this.tokens[Math.min(this.pos + offset, this.tokens.length - 1)];
  }

  private advance(): Token {
    const t = this.tokens[this.pos];
    if (this.pos < this.tokens.length - 1) this.pos++;
    return t;
  }

  private match(type: TokenType, value?: string): boolean {
    const t = this.peek();
    if (t.type !== type) return false;
    if (value !== undefined && t.value !== value) return false;
    this.advance();
    return true;
  }

  private expect(type: TokenType, value?: string, msg?: string): Token {
    const t = this.peek();
    if (t.type !== type || (value !== undefined && t.value !== value)) {
      throw new ScriptError(
        msg ?? `Diharapkan ${value ?? type}, ditemukan "${t.value || t.type}"`,
        t.line
      );
    }
    return this.advance();
  }

  public parseProgram(): Stmt[] {
    const stmts: Stmt[] = [];
    while (this.peek().type !== 'EOF') {
      while (this.match('NEWLINE')) {
        // skip
      }
      if (this.peek().type === 'EOF') break;
      stmts.push(this.parseStmt());
    }
    return stmts;
  }

  private parseBlock(): Stmt[] {
    this.expect('PUNCT', ':', 'Diharapkan ":" sebelum blok kode');
    this.expect('NEWLINE', undefined, 'Diharapkan baris baru setelah ":"');
    this.expect('INDENT', undefined, 'Diharapkan indentasi di dalam blok');
    const stmts: Stmt[] = [];
    while (this.peek().type !== 'DEDENT' && this.peek().type !== 'EOF') {
      while (this.match('NEWLINE')) {
        // skip
      }
      if (this.peek().type === 'DEDENT' || this.peek().type === 'EOF') break;
      stmts.push(this.parseStmt());
    }
    this.match('DEDENT');
    return stmts;
  }

  private parseStmt(): Stmt {
    const t = this.peek();
    if (t.type === 'KEYWORD') {
      if (t.value === 'if') return this.parseIf();
      if (t.value === 'while') return this.parseWhile();
      if (t.value === 'for') return this.parseFor();
      if (t.value === 'def') return this.parseDef();
      if (t.value === 'return') {
        this.advance();
        let val: Expr | null = null;
        if (this.peek().type !== 'NEWLINE' && this.peek().type !== 'EOF') {
          val = this.parseExpr();
        }
        this.consumeNewline();
        return { kind: 'Return', value: val, line: t.line };
      }
      if (t.value === 'break') {
        this.advance();
        this.consumeNewline();
        return { kind: 'Break', line: t.line };
      }
      if (t.value === 'continue') {
        this.advance();
        this.consumeNewline();
        return { kind: 'Continue', line: t.line };
      }
      if (t.value === 'pass') {
        this.advance();
        this.consumeNewline();
        return { kind: 'Pass', line: t.line };
      }
    }

    // Expression or Assignment (including tuple targets: a, b = 1, 2)
    const first = this.parseExpr();
    const targets: Expr[] = [first];
    while (this.match('PUNCT', ',')) {
      targets.push(this.parseExpr());
    }

    const next = this.peek();
    if (
      next.type === 'OP' &&
      ['=', '+=', '-=', '*=', '/=', '%='].includes(next.value)
    ) {
      const op = this.advance().value;
      const values: Expr[] = [this.parseExpr()];
      while (this.match('PUNCT', ',')) {
        values.push(this.parseExpr());
      }
      this.consumeNewline();
      return { kind: 'Assign', targets, op, values, line: t.line };
    }

    if (targets.length > 1) {
      throw new ScriptError('Ekspresi tuple tidak valid di sini', t.line);
    }
    this.consumeNewline();
    return { kind: 'ExprStmt', expr: first, line: t.line };
  }

  private consumeNewline() {
    if (this.peek().type === 'NEWLINE') {
      this.advance();
    } else if (this.peek().type !== 'EOF' && this.peek().type !== 'DEDENT') {
      throw new ScriptError(
        `Token tak terduga "${this.peek().value}" di akhir baris`,
        this.peek().line
      );
    }
  }

  private parseIf(): Stmt {
    const startLine = this.expect('KEYWORD', 'if').line;
    const branches: { cond: Expr; body: Stmt[] }[] = [];
    const cond = this.parseExpr();
    const body = this.parseBlock();
    branches.push({ cond, body });

    while (this.peek().type === 'KEYWORD' && this.peek().value === 'elif') {
      this.advance();
      const elifCond = this.parseExpr();
      const elifBody = this.parseBlock();
      branches.push({ cond: elifCond, body: elifBody });
    }

    let elseBody: Stmt[] | null = null;
    if (this.peek().type === 'KEYWORD' && this.peek().value === 'else') {
      this.advance();
      elseBody = this.parseBlock();
    }

    return { kind: 'If', branches, elseBody, line: startLine };
  }

  private parseWhile(): Stmt {
    const line = this.expect('KEYWORD', 'while').line;
    const cond = this.parseExpr();
    const body = this.parseBlock();
    return { kind: 'While', cond, body, line };
  }

  private parseFor(): Stmt {
    const line = this.expect('KEYWORD', 'for').line;
    const varTok = this.expect('IDENT', undefined, 'Diharapkan nama variabel loop');
    this.expect('KEYWORD', 'in', 'Diharapkan kata kunci "in"');
    const iterable = this.parseExpr();
    const body = this.parseBlock();
    return { kind: 'For', varName: varTok.value, iterable, body, line };
  }

  private parseDef(): Stmt {
    const line = this.expect('KEYWORD', 'def').line;
    const nameTok = this.expect('IDENT', undefined, 'Diharapkan nama fungsi');
    this.expect('PUNCT', '(');
    const params: string[] = [];
    if (!this.match('PUNCT', ')')) {
      do {
        params.push(this.expect('IDENT', undefined, 'Diharapkan nama parameter').value);
      } while (this.match('PUNCT', ','));
      this.expect('PUNCT', ')');
    }
    const body = this.parseBlock();
    return { kind: 'Def', name: nameTok.value, params, body, line };
  }

  private parseExpr(): Expr {
    const expr = this.parseOr();
    if (this.peek().type === 'KEYWORD' && this.peek().value === 'if') {
      const line = this.peek().line;
      this.advance();
      const cond = this.parseOr();
      this.expect('KEYWORD', 'else', 'Ternary expression butuh "else"');
      const ifFalse = this.parseExpr();
      return { kind: 'Ternary', cond, ifTrue: expr, ifFalse, line };
    }
    return expr;
  }

  private parseOr(): Expr {
    let left = this.parseAnd();
    while (this.peek().type === 'KEYWORD' && this.peek().value === 'or') {
      const tok = this.advance();
      const right = this.parseAnd();
      left = { kind: 'Binary', op: 'or', left, right, line: tok.line };
    }
    return left;
  }

  private parseAnd(): Expr {
    let left = this.parseNot();
    while (this.peek().type === 'KEYWORD' && this.peek().value === 'and') {
      const tok = this.advance();
      const right = this.parseNot();
      left = { kind: 'Binary', op: 'and', left, right, line: tok.line };
    }
    return left;
  }

  private parseNot(): Expr {
    if (this.peek().type === 'KEYWORD' && this.peek().value === 'not') {
      const tok = this.advance();
      return { kind: 'Unary', op: 'not', right: this.parseNot(), line: tok.line };
    }
    return this.parseCompare();
  }

  private parseCompare(): Expr {
    const left = this.parseAddSub();
    const ops: string[] = [];
    const rights: Expr[] = [];

    while (true) {
      const t = this.peek();
      if (t.type === 'OP' && ['==', '!=', '<', '<=', '>', '>='].includes(t.value)) {
        ops.push(this.advance().value);
        rights.push(this.parseAddSub());
      } else if (t.type === 'KEYWORD' && t.value === 'in') {
        ops.push(this.advance().value);
        rights.push(this.parseAddSub());
      } else if (
        t.type === 'KEYWORD' &&
        t.value === 'not' &&
        this.peek(1).type === 'KEYWORD' &&
        this.peek(1).value === 'in'
      ) {
        this.advance();
        this.advance();
        ops.push('not in');
        rights.push(this.parseAddSub());
      } else {
        break;
      }
    }

    if (ops.length === 0) return left;
    return { kind: 'Compare', left, ops, rights, line: left.line };
  }

  private parseAddSub(): Expr {
    let left = this.parseMulDiv();
    while (this.peek().type === 'OP' && (this.peek().value === '+' || this.peek().value === '-')) {
      const tok = this.advance();
      const right = this.parseMulDiv();
      left = { kind: 'Binary', op: tok.value, left, right, line: tok.line };
    }
    return left;
  }

  private parseMulDiv(): Expr {
    let left = this.parseUnary();
    while (
      this.peek().type === 'OP' &&
      ['*', '/', '//', '%'].includes(this.peek().value)
    ) {
      const tok = this.advance();
      const right = this.parseUnary();
      left = { kind: 'Binary', op: tok.value, left, right, line: tok.line };
    }
    return left;
  }

  private parseUnary(): Expr {
    const t = this.peek();
    if (t.type === 'OP' && (t.value === '-' || t.value === '+')) {
      this.advance();
      return { kind: 'Unary', op: t.value, right: this.parseUnary(), line: t.line };
    }
    return this.parsePower();
  }

  private parsePower(): Expr {
    const left = this.parsePostfix();
    if (this.peek().type === 'OP' && this.peek().value === '**') {
      const tok = this.advance();
      const right = this.parseUnary();
      return { kind: 'Binary', op: '**', left, right, line: tok.line };
    }
    return left;
  }

  private parsePostfix(): Expr {
    let expr = this.parsePrimary();
    while (true) {
      const t = this.peek();
      if (t.type === 'PUNCT' && t.value === '(') {
        this.advance();
        const args: Expr[] = [];
        if (!this.match('PUNCT', ')')) {
          do {
            args.push(this.parseExpr());
          } while (this.match('PUNCT', ','));
          this.expect('PUNCT', ')', 'Diharapkan ")" penutup argumen');
        }
        expr = { kind: 'Call', callee: expr, args, line: t.line };
      } else if (t.type === 'PUNCT' && t.value === '.') {
        this.advance();
        const prop = this.expect('IDENT', undefined, 'Diharapkan nama properti/metode');
        expr = { kind: 'Member', object: expr, property: prop.value, line: t.line };
      } else if (t.type === 'PUNCT' && t.value === '[') {
        this.advance();
        const index = this.parseExpr();
        this.expect('PUNCT', ']', 'Diharapkan "]" penutup indeks');
        expr = { kind: 'Index', object: expr, index, line: t.line };
      } else {
        break;
      }
    }
    return expr;
  }

  private parsePrimary(): Expr {
    const t = this.peek();
    if (t.type === 'NUMBER') {
      this.advance();
      return { kind: 'Literal', value: Number(t.value), line: t.line };
    }
    if (t.type === 'STRING') {
      this.advance();
      return { kind: 'Literal', value: t.value, line: t.line };
    }
    if (t.type === 'KEYWORD') {
      if (t.value === 'True') {
        this.advance();
        return { kind: 'Literal', value: true, line: t.line };
      }
      if (t.value === 'False') {
        this.advance();
        return { kind: 'Literal', value: false, line: t.line };
      }
      if (t.value === 'None') {
        this.advance();
        return { kind: 'Literal', value: null, line: t.line };
      }
    }
    if (t.type === 'IDENT') {
      this.advance();
      return { kind: 'Var', name: t.value, line: t.line };
    }
    if (t.type === 'PUNCT' && t.value === '(') {
      this.advance();
      const inner = this.parseExpr();
      this.expect('PUNCT', ')', 'Diharapkan ")"');
      return inner;
    }
    if (t.type === 'PUNCT' && t.value === '[') {
      this.advance();
      const items: Expr[] = [];
      if (!this.match('PUNCT', ']')) {
        do {
          if (this.peek().type === 'PUNCT' && this.peek().value === ']') break;
          items.push(this.parseExpr());
        } while (this.match('PUNCT', ','));
        this.expect('PUNCT', ']', 'Diharapkan "]" penutup list');
      }
      return { kind: 'List', items, line: t.line };
    }
    if (t.type === 'PUNCT' && t.value === '{') {
      this.advance();
      const entries: { key: Expr; value: Expr }[] = [];
      if (!this.match('PUNCT', '}')) {
        do {
          if (this.peek().type === 'PUNCT' && this.peek().value === '}') break;
          const key = this.parseExpr();
          this.expect('PUNCT', ':', 'Diharapkan ":" pada dictionary');
          const value = this.parseExpr();
          entries.push({ key, value });
        } while (this.match('PUNCT', ','));
        this.expect('PUNCT', '}', 'Diharapkan "}" penutup dictionary');
      }
      return { kind: 'Dict', entries, line: t.line };
    }

    throw new ScriptError(`Ekspresi tidak valid dekat "${t.value || t.type}"`, t.line);
  }
}

// --- Runtime VM ---

export type RuntimeValue =
  | number
  | string
  | boolean
  | null
  | RuntimeValue[]
  | { [key: string]: RuntimeValue }
  | UserFunction
  | BuiltinFunction;

interface UserFunction {
  __kind: 'user_fn';
  name: string;
  params: string[];
  body: Stmt[];
  closure: Scope;
}

interface BuiltinFunction {
  __kind: 'builtin_fn';
  name: string;
  actionCost?: number; // drone ticks
  call: (args: RuntimeValue[], line: number) => RuntimeValue;
}

class Scope {
  private vars = new Map<string, RuntimeValue>();
  public parent: Scope | null;

  constructor(parent: Scope | null = null) {
    this.parent = parent;
  }

  get(name: string): RuntimeValue | undefined {
    if (this.vars.has(name)) return this.vars.get(name);
    if (this.parent) return this.parent.get(name);
    return undefined;
  }

  has(name: string): boolean {
    if (this.vars.has(name)) return true;
    return this.parent ? this.parent.has(name) : false;
  }

  set(name: string, val: RuntimeValue) {
    // If defined in parent global/outer scope? In Python, assignment binds locally unless global,
    // wait: if inside loop/if (same function scope), set directly on current scope.
    this.vars.set(name, val);
  }
}

type Signal =
  | { type: 'none' }
  | { type: 'break' }
  | { type: 'continue' }
  | { type: 'return'; value: RuntimeValue };

export interface StepYield {
  kind: 'action' | 'ops_limit';
  costTicks: number;
  line: number;
}

function isTruthy(val: RuntimeValue): boolean {
  if (val === null || val === false || val === 0 || val === '') return false;
  if (Array.isArray(val)) return val.length > 0;
  if (typeof val === 'object' && !('__kind' in val)) {
    return Object.keys(val).length > 0;
  }
  return true;
}

function formatValue(val: RuntimeValue): string {
  if (val === null) return 'None';
  if (val === true) return 'True';
  if (val === false) return 'False';
  if (typeof val === 'number' || typeof val === 'string') return String(val);
  if (Array.isArray(val)) return `[${val.map(formatValue).join(', ')}]`;
  if (typeof val === 'object') {
    if ('__kind' in val) return `<fungsi ${val.name}>`;
    const parts = Object.entries(val).map(([k, v]) => `${k}: ${formatValue(v)}`);
    return `{${parts.join(', ')}}`;
  }
  return String(val);
}

export class SawitVM {
  private ast: Stmt[];
  private globalScope: Scope;
  private runner: Generator<StepYield, Signal, unknown>;
  private opsSinceYield = 0;
  public currentLine = 1;
  public finished = false;

  constructor(source: string, sim: SawitSimulation, onPrint: (text: string, line: number) => void) {
    const tokens = tokenize(source);
    const parser = new Parser(tokens);
    this.ast = parser.parseProgram();
    this.globalScope = this.createGlobalScope(sim, onPrint);
    this.runner = this.execBlock(this.ast, this.globalScope, true);
  }

  private createGlobalScope(
    sim: SawitSimulation,
    onPrint: (text: string, line: number) => void
  ): Scope {
    const scope = new Scope(null);

    // Direction constants + Indonesian aliases
    scope.set('North', Direction.North);
    scope.set('South', Direction.South);
    scope.set('East', Direction.East);
    scope.set('West', Direction.West);
    scope.set('Utara', Direction.North);
    scope.set('Selatan', Direction.South);
    scope.set('Timur', Direction.East);
    scope.set('Barat', Direction.West);

    // Enum namespaces
    scope.set('Entities', {
      Rumput: EntityType.Rumput,
      Kacangan: EntityType.Kacangan,
      SawitTenera: EntityType.SawitTenera,
      SawitUnggul: EntityType.SawitUnggul,
      Biogas: EntityType.Biogas,
    });

    scope.set('Grounds', {
      Semak: GroundType.Semak,
      TanahGembur: GroundType.TanahGembur,
    });

    scope.set('Items', {
      Biomassa: ItemType.Biomassa,
      Pupuk: ItemType.Pupuk,
      TBS: ItemType.TBS,
      CPO: ItemType.CPO,
      Energi: ItemType.Energi,
    });

    const addFn = (
      name: string,
      call: (args: RuntimeValue[], line: number) => RuntimeValue,
      actionCost?: number
    ) => {
      scope.set(name, { __kind: 'builtin_fn', name, call, actionCost });
    };

    // Drone action APIs (consume action ticks)
    addFn(
      'move',
      (args, line) => {
        if (args.length !== 1) throw new ScriptError('move(arah) membutuhkan 1 argumen', line);
        const dir = args[0] as Direction;
        if (!Object.values(Direction).includes(dir)) {
          throw new ScriptError(`Arah tidak valid: ${formatValue(args[0])}. Gunakan North/South/East/West.`, line);
        }
        return sim.move(dir);
      },
      1.0
    );

    addFn('harvest', () => sim.harvest(), 0.75);
    addFn('can_harvest', () => sim.canHarvest());
    addFn('till', () => sim.till(), 0.85);

    addFn(
      'plant',
      (args, line) => {
        if (args.length !== 1) throw new ScriptError('plant(tanaman) membutuhkan 1 argumen', line);
        return sim.plant(args[0] as EntityType);
      },
      0.75
    );

    addFn('use_water', () => sim.useWater(), 0.55);
    addFn('get_water', () => sim.getWater());
    addFn('get_pos_x', () => sim.getPosX());
    addFn('get_pos_y', () => sim.getPosY());
    addFn('get_world_size', () => sim.getWorldSize());
    addFn('get_entity_type', () => sim.getEntityType());
    addFn('get_ground_type', () => sim.getGroundType());
    addFn('get_time', () => sim.getTime());

    addFn('num_items', (args, line) => {
      if (args.length !== 1) throw new ScriptError('num_items(item) membutuhkan 1 argumen', line);
      return sim.numItems(args[0] as ItemType);
    });

    addFn(
      'clear',
      () => {
        sim.clear();
        return null;
      },
      1.0
    );

    addFn(
      'do_a_flip',
      () => {
        sim.doAFlip();
        return null;
      },
      1.2
    );

    // Python standard built-ins
    addFn('print', (args, line) => {
      onPrint(args.map(formatValue).join(' '), line);
      return null;
    });

    addFn('range', (args, line) => {
      let start = 0;
      let stop = 0;
      let step = 1;
      if (args.length === 1) {
        stop = Number(args[0]);
      } else if (args.length === 2) {
        start = Number(args[0]);
        stop = Number(args[1]);
      } else if (args.length === 3) {
        start = Number(args[0]);
        stop = Number(args[1]);
        step = Number(args[2]);
      } else {
        throw new ScriptError('range() menerima 1 sampai 3 argumen angka', line);
      }
      if (step === 0 || Number.isNaN(start) || Number.isNaN(stop) || Number.isNaN(step)) {
        throw new ScriptError('Argumen range() tidak valid', line);
      }
      const res: number[] = [];
      if (step > 0) {
        for (let i = start; i < stop && res.length < 5000; i += step) res.push(i);
      } else {
        for (let i = start; i > stop && res.length < 5000; i += step) res.push(i);
      }
      return res;
    });

    addFn('len', (args, line) => {
      if (args.length !== 1) throw new ScriptError('len() butuh 1 argumen', line);
      const v = args[0];
      if (Array.isArray(v) || typeof v === 'string') return v.length;
      if (v && typeof v === 'object' && !('__kind' in v)) return Object.keys(v).length;
      throw new ScriptError('Objek tidak memiliki panjang (len)', line);
    });

    addFn('abs', (args) => Math.abs(Number(args[0] ?? 0)));
    addFn('int', (args) => Math.trunc(Number(args[0] ?? 0)));
    addFn('str', (args) => formatValue(args[0] ?? ''));
    addFn('min', (args) => {
      const nums = Array.isArray(args[0]) ? args[0].map(Number) : args.map(Number);
      return Math.min(...nums);
    });
    addFn('max', (args) => {
      const nums = Array.isArray(args[0]) ? args[0].map(Number) : args.map(Number);
      return Math.max(...nums);
    });

    return scope;
  }

  public step(): StepYield | null {
    if (this.finished) return null;
    this.opsSinceYield = 0;
    const res = this.runner.next();
    if (res.done) {
      this.finished = true;
      return null;
    }
    return res.value;
  }

  private *checkOpsBudget(line: number): Generator<StepYield, void, unknown> {
    this.opsSinceYield++;
    if (this.opsSinceYield >= 1200) {
      this.opsSinceYield = 0;
      yield { kind: 'ops_limit', costTicks: 0.05, line };
    }
  }

  private *execBlock(
    stmts: Stmt[],
    scope: Scope,
    isTopLevel = false
  ): Generator<StepYield, Signal, unknown> {
    for (const stmt of stmts) {
      const sig = yield* this.execStmt(stmt, scope);
      if (sig.type !== 'none') {
        if (isTopLevel && (sig.type === 'break' || sig.type === 'continue' || sig.type === 'return')) {
          throw new ScriptError(`"${sig.type}" di luar blok yang valid`, stmt.line);
        }
        return sig;
      }
    }
    return { type: 'none' };
  }

  private *execStmt(stmt: Stmt, scope: Scope): Generator<StepYield, Signal, unknown> {
    this.currentLine = stmt.line;
    yield* this.checkOpsBudget(stmt.line);

    switch (stmt.kind) {
      case 'Pass':
        return { type: 'none' };
      case 'Break':
        return { type: 'break' };
      case 'Continue':
        return { type: 'continue' };
      case 'Return': {
        const value = stmt.value ? yield* this.evalExpr(stmt.value, scope) : null;
        return { type: 'return', value };
      }
      case 'ExprStmt': {
        yield* this.evalExpr(stmt.expr, scope);
        return { type: 'none' };
      }
      case 'Def': {
        const fn: UserFunction = {
          __kind: 'user_fn',
          name: stmt.name,
          params: stmt.params,
          body: stmt.body,
          closure: scope,
        };
        scope.set(stmt.name, fn);
        return { type: 'none' };
      }
      case 'Assign': {
        const evaluatedVals: RuntimeValue[] = [];
        for (const v of stmt.values) {
          evaluatedVals.push(yield* this.evalExpr(v, scope));
        }

        if (stmt.targets.length !== evaluatedVals.length) {
          throw new ScriptError('Jumlah variabel dan nilai assignment tidak cocok', stmt.line);
        }

        for (let i = 0; i < stmt.targets.length; i++) {
          const target = stmt.targets[i];
          const rhs = evaluatedVals[i];
          if (target.kind === 'Var') {
            if (stmt.op === '=') {
              scope.set(target.name, rhs);
            } else {
              const prev = scope.get(target.name);
              if (prev === undefined) {
                throw new ScriptError(`Variabel "${target.name}" belum didefinisikan`, stmt.line);
              }
              scope.set(target.name, this.applyCompound(stmt.op, prev, rhs, stmt.line));
            }
          } else if (target.kind === 'Index') {
            const obj = yield* this.evalExpr(target.object, scope);
            const idx = yield* this.evalExpr(target.index, scope);
            if (Array.isArray(obj) && typeof idx === 'number') {
              const iNorm = idx < 0 ? obj.length + idx : idx;
              if (iNorm < 0 || iNorm >= obj.length) {
                throw new ScriptError(`Indeks list ${idx} di luar batas`, stmt.line);
              }
              obj[iNorm] =
                stmt.op === '=' ? rhs : this.applyCompound(stmt.op, obj[iNorm], rhs, stmt.line);
            } else if (obj && typeof obj === 'object' && !Array.isArray(obj) && !('__kind' in obj)) {
              const dict = obj as { [key: string]: RuntimeValue };
              const key = String(idx);
              dict[key] =
                stmt.op === '=' ? rhs : this.applyCompound(stmt.op, dict[key] ?? 0, rhs, stmt.line);
            } else {
              throw new ScriptError('Target indeks tidak dapat diubah', stmt.line);
            }
          } else {
            throw new ScriptError('Target assignment tidak valid', stmt.line);
          }
        }
        return { type: 'none' };
      }
      case 'If': {
        for (const br of stmt.branches) {
          const condVal = yield* this.evalExpr(br.cond, scope);
          if (isTruthy(condVal)) {
            return yield* this.execBlock(br.body, scope);
          }
        }
        if (stmt.elseBody) {
          return yield* this.execBlock(stmt.elseBody, scope);
        }
        return { type: 'none' };
      }
      case 'While': {
        while (isTruthy(yield* this.evalExpr(stmt.cond, scope))) {
          yield* this.checkOpsBudget(stmt.line);
          const sig = yield* this.execBlock(stmt.body, scope);
          if (sig.type === 'break') break;
          if (sig.type === 'return') return sig;
        }
        return { type: 'none' };
      }
      case 'For': {
        const iterVal = yield* this.evalExpr(stmt.iterable, scope);
        let items: RuntimeValue[];
        if (Array.isArray(iterVal)) {
          items = iterVal;
        } else if (typeof iterVal === 'string') {
          items = iterVal.split('');
        } else if (iterVal && typeof iterVal === 'object' && !('__kind' in iterVal)) {
          items = Object.keys(iterVal);
        } else {
          throw new ScriptError('Objek tidak dapat diiterasi oleh for-loop', stmt.line);
        }

        for (const item of items) {
          yield* this.checkOpsBudget(stmt.line);
          scope.set(stmt.varName, item);
          const sig = yield* this.execBlock(stmt.body, scope);
          if (sig.type === 'break') break;
          if (sig.type === 'return') return sig;
        }
        return { type: 'none' };
      }
    }
  }

  private applyCompound(op: string, left: RuntimeValue, right: RuntimeValue, line: number): RuntimeValue {
    const baseOp = op.slice(0, -1);
    return this.evalBinary(baseOp, left, right, line);
  }

  private *evalExpr(expr: Expr, scope: Scope): Generator<StepYield, RuntimeValue, unknown> {
    switch (expr.kind) {
      case 'Literal':
        return expr.value;
      case 'Var': {
        if (!scope.has(expr.name)) {
          throw new ScriptError(`Variabel "${expr.name}" belum didefinisikan`, expr.line);
        }
        return scope.get(expr.name) ?? null;
      }
      case 'List': {
        const out: RuntimeValue[] = [];
        for (const item of expr.items) {
          out.push(yield* this.evalExpr(item, scope));
        }
        return out;
      }
      case 'Dict': {
        const out: { [key: string]: RuntimeValue } = {};
        for (const entry of expr.entries) {
          const k = yield* this.evalExpr(entry.key, scope);
          const v = yield* this.evalExpr(entry.value, scope);
          out[String(k)] = v;
        }
        return out;
      }
      case 'Unary': {
        const val = yield* this.evalExpr(expr.right, scope);
        if (expr.op === 'not') return !isTruthy(val);
        if (expr.op === '-') return -Number(val);
        if (expr.op === '+') return +Number(val);
        return val;
      }
      case 'Ternary': {
        const cond = yield* this.evalExpr(expr.cond, scope);
        return isTruthy(cond)
          ? yield* this.evalExpr(expr.ifTrue, scope)
          : yield* this.evalExpr(expr.ifFalse, scope);
      }
      case 'Binary': {
        if (expr.op === 'and') {
          const left = yield* this.evalExpr(expr.left, scope);
          return isTruthy(left) ? yield* this.evalExpr(expr.right, scope) : left;
        }
        if (expr.op === 'or') {
          const left = yield* this.evalExpr(expr.left, scope);
          return isTruthy(left) ? left : yield* this.evalExpr(expr.right, scope);
        }
        const l = yield* this.evalExpr(expr.left, scope);
        const r = yield* this.evalExpr(expr.right, scope);
        return this.evalBinary(expr.op, l, r, expr.line);
      }
      case 'Compare': {
        let currentLeft = yield* this.evalExpr(expr.left, scope);
        for (let i = 0; i < expr.ops.length; i++) {
          const right = yield* this.evalExpr(expr.rights[i], scope);
          if (!this.evalCompareOp(expr.ops[i], currentLeft, right, expr.line)) {
            return false;
          }
          currentLeft = right;
        }
        return true;
      }
      case 'Member': {
        const obj = yield* this.evalExpr(expr.object, scope);
        if (Array.isArray(obj)) {
          if (expr.property === 'append') {
            return {
              __kind: 'builtin_fn',
              name: 'append',
              call: (args) => {
                obj.push(args[0] ?? null);
                return null;
              },
            };
          }
          if (expr.property === 'pop') {
            return {
              __kind: 'builtin_fn',
              name: 'pop',
              call: () => obj.pop() ?? null,
            };
          }
        }
        if (obj && typeof obj === 'object' && !('__kind' in obj) && !Array.isArray(obj)) {
          if (expr.property in obj) {
            return obj[expr.property];
          }
          if (expr.property === 'get') {
            return {
              __kind: 'builtin_fn',
              name: 'get',
              call: (args) => {
                const k = String(args[0]);
                return k in obj ? obj[k] : (args[1] ?? null);
              },
            };
          }
          if (expr.property === 'keys') {
            return {
              __kind: 'builtin_fn',
              name: 'keys',
              call: () => Object.keys(obj),
            };
          }
        }
        throw new ScriptError(`Properti "${expr.property}" tidak ditemukan`, expr.line);
      }
      case 'Index': {
        const obj = yield* this.evalExpr(expr.object, scope);
        const idx = yield* this.evalExpr(expr.index, scope);
        if (Array.isArray(obj) && typeof idx === 'number') {
          const iNorm = idx < 0 ? obj.length + idx : idx;
          if (iNorm < 0 || iNorm >= obj.length) {
            throw new ScriptError(`Indeks list ${idx} di luar batas`, expr.line);
          }
          return obj[iNorm];
        }
        if (typeof obj === 'string' && typeof idx === 'number') {
          const iNorm = idx < 0 ? obj.length + idx : idx;
          if (iNorm < 0 || iNorm >= obj.length) {
            throw new ScriptError(`Indeks string ${idx} di luar batas`, expr.line);
          }
          return obj[iNorm];
        }
        if (obj && typeof obj === 'object' && !('__kind' in obj) && !Array.isArray(obj)) {
          const k = String(idx);
          if (!(k in obj)) {
            throw new ScriptError(`Kunci "${k}" tidak ada di dictionary`, expr.line);
          }
          return obj[k];
        }
        throw new ScriptError('Operasi indeks tidak didukung', expr.line);
      }
      case 'Call': {
        const callee = yield* this.evalExpr(expr.callee, scope);
        const args: RuntimeValue[] = [];
        for (const a of expr.args) {
          args.push(yield* this.evalExpr(a, scope));
        }

        if (callee && typeof callee === 'object' && !Array.isArray(callee) && '__kind' in callee) {
          const fn = callee as UserFunction | BuiltinFunction;
          if (fn.__kind === 'builtin_fn') {
            this.currentLine = expr.line;
            const result = fn.call(args, expr.line);
            if (fn.actionCost && fn.actionCost > 0) {
              yield { kind: 'action', costTicks: fn.actionCost, line: expr.line };
            }
            return result;
          }
          if (fn.__kind === 'user_fn') {
            if (args.length !== fn.params.length) {
              throw new ScriptError(
                `Fungsi ${fn.name}() butuh ${fn.params.length} argumen, diberikan ${args.length}`,
                expr.line
              );
            }
            const fnScope = new Scope(fn.closure);
            for (let i = 0; i < fn.params.length; i++) {
              fnScope.set(fn.params[i], args[i]);
            }
            const sig = yield* this.execBlock(fn.body, fnScope);
            return sig.type === 'return' ? sig.value : null;
          }
        }
        throw new ScriptError('Objek tidak dapat dipanggil sebagai fungsi', expr.line);
      }
    }
  }

  private evalBinary(op: string, l: RuntimeValue, r: RuntimeValue, line: number): RuntimeValue {
    if (op === '+' && (typeof l === 'string' || typeof r === 'string')) {
      return formatValue(l) + formatValue(r);
    }
    if (op === '+' && Array.isArray(l) && Array.isArray(r)) {
      return [...l, ...r];
    }
    const a = Number(l);
    const b = Number(r);
    switch (op) {
      case '+':
        return a + b;
      case '-':
        return a - b;
      case '*':
        return a * b;
      case '/':
        if (b === 0) throw new ScriptError('Pembagian dengan nol (ZeroDivisionError)', line);
        return a / b;
      case '//':
        if (b === 0) throw new ScriptError('Pembagian dengan nol (ZeroDivisionError)', line);
        return Math.floor(a / b);
      case '%':
        if (b === 0) throw new ScriptError('Modulo dengan nol (ZeroDivisionError)', line);
        return ((a % b) + b) % b;
      case '**':
        return Math.pow(a, b);
      default:
        throw new ScriptError(`Operator tidak didukung: ${op}`, line);
    }
  }

  private evalCompareOp(op: string, l: RuntimeValue, r: RuntimeValue, line: number): boolean {
    switch (op) {
      case '==':
        return l === r;
      case '!=':
        return l !== r;
      case '<':
        return Number(l) < Number(r);
      case '<=':
        return Number(l) <= Number(r);
      case '>':
        return Number(l) > Number(r);
      case '>=':
        return Number(l) >= Number(r);
      case 'in':
        if (Array.isArray(r)) return r.includes(l);
        if (typeof r === 'string') return r.includes(String(l));
        if (r && typeof r === 'object' && !('__kind' in r)) return String(l) in r;
        throw new ScriptError('Operator "in" butuh list, string, atau dictionary', line);
      case 'not in':
        return !this.evalCompareOp('in', l, r, line);
      default:
        return false;
    }
  }
}
