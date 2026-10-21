// Вычисление выражения калькулятора без eval: разбор в обратную польскую запись (сортировочная станция).
// Поддержка: + − × ÷ ^, скобки, √ (корень, префикс), % (процент: 50% = 0,5), унарный минус.

type Token = { kind: "num"; value: number } | { kind: "op"; value: string } | { kind: "paren"; value: "(" | ")" };

const PRECEDENCE: Record<string, number> = { "+": 1, "−": 1, "×": 2, "÷": 2, neg: 3, "√": 4, "^": 5, "%": 6 };
const RIGHT_ASSOC = new Set(["^", "neg", "√"]);
const UNARY = new Set(["neg", "√", "%"]);

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  const src = expr.replace(/\s+/g, "").replace(/\*/g, "×").replace(/\//g, "÷").replace(/-/g, "−").replace(/,/g, ".");
  for (let i = 0; i < src.length; ) {
    const ch = src[i]!;
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j]!)) j++;
      const text = src.slice(i, j);
      if ((text.match(/\./g) ?? []).length > 1) throw new Error("number");
      tokens.push({ kind: "num", value: Number(text) });
      i = j;
    } else if (ch === "(" || ch === ")") {
      tokens.push({ kind: "paren", value: ch });
      i++;
    } else if ("+−×÷^√%".includes(ch)) {
      const prev = tokens.at(-1);
      // Минус в начале, после оператора или «(» — унарный.
      const unaryMinus = ch === "−" && (!prev || prev.kind === "op" && prev.value !== "%" || (prev.kind === "paren" && prev.value === "("));
      tokens.push({ kind: "op", value: unaryMinus ? "neg" : ch });
      i++;
    } else throw new Error("char");
  }
  return tokens;
}

export function evaluate(expr: string): number {
  const output: (number | string)[] = [];
  const stack: Token[] = [];
  for (const token of tokenize(expr)) {
    if (token.kind === "num") output.push(token.value);
    else if (token.kind === "paren" && token.value === "(") stack.push(token);
    else if (token.kind === "paren") {
      while (stack.length && stack.at(-1)!.value !== "(") output.push(stack.pop()!.value);
      if (!stack.length) throw new Error("paren");
      stack.pop();
    } else if (token.value === "%") output.push("%"); // постфиксный — сразу к предыдущему числу
    else {
      while (stack.length) {
        const top = stack.at(-1)!;
        if (top.kind !== "op") break;
        const higher = PRECEDENCE[top.value]! > PRECEDENCE[token.value]!;
        const equal = PRECEDENCE[top.value] === PRECEDENCE[token.value] && !RIGHT_ASSOC.has(token.value);
        if (!(higher || equal) || UNARY.has(token.value)) break;
        output.push(stack.pop()!.value);
      }
      stack.push(token);
    }
  }
  while (stack.length) {
    const top = stack.pop()!;
    if (top.kind === "paren") throw new Error("paren");
    output.push(top.value);
  }

  const values: number[] = [];
  for (const item of output) {
    if (typeof item === "number") {
      values.push(item);
      continue;
    }
    if (UNARY.has(item)) {
      const a = values.pop();
      if (a === undefined) throw new Error("syntax");
      values.push(item === "neg" ? -a : item === "√" ? Math.sqrt(a) : a / 100);
      continue;
    }
    const b = values.pop();
    const a = values.pop();
    if (a === undefined || b === undefined) throw new Error("syntax");
    values.push(item === "+" ? a + b : item === "−" ? a - b : item === "×" ? a * b : item === "÷" ? a / b : a ** b);
  }
  if (values.length !== 1 || !Number.isFinite(values[0]!)) throw new Error("result");
  return values[0]!;
}

/** Число для экрана: без хвостов вроде 0.30000000000000004, очень большие/малые — в виде 1.2e+21. */
export function formatNumber(value: number): string {
  const rounded = Number(value.toPrecision(12));
  return Math.abs(rounded) >= 1e15 || (rounded !== 0 && Math.abs(rounded) < 1e-9)
    ? rounded.toExponential(6)
    : String(rounded);
}
