/** Safe scalar-field expression evaluator. No eval, Function, or JS property access. */
const functions = Object.freeze({
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  abs: Math.abs,
  sqrt: Math.sqrt,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  exp: Math.exp,
  log: Math.log,
  min: Math.min,
  max: Math.max,
  pow: Math.pow,
  clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
  mix: (a, b, t) => a + (b - a) * t,
  smoothstep: (a, b, x) => {
    const t = a === b ? Number(x >= b) : Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  },
});
const arities = {
  sin: 1,
  cos: 1,
  tan: 1,
  abs: 1,
  sqrt: 1,
  floor: 1,
  ceil: 1,
  round: 1,
  exp: 1,
  log: 1,
  min: 2,
  max: 2,
  pow: 2,
  clamp: 3,
  mix: 3,
  smoothstep: 3,
};
const vars = new Set(["x", "y", "h", "pi", "e"]);
export function compileMathExpression(expression) {
  if (typeof expression !== "string" || !expression.trim() || expression.length > 512)
    throw new Error("Expression must contain 1–512 characters");
  const tokens = [];
  let i = 0;
  while (i < expression.length) {
    if (/\s/.test(expression[i])) {
      i++;
      continue;
    }
    const chunk = expression.slice(i);
    const match =
      /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|^[a-zA-Z_][a-zA-Z_0-9]*|^[()+\-*/^,]/.exec(chunk);
    if (!match) throw new Error(`Invalid expression character at position ${i + 1}`);
    const value = match[0];
    tokens.push({ value, pos: i });
    i += value.length;
    if (tokens.length > 256) throw new Error("Expression too complex");
  }
  let p = 0;
  const peek = () => tokens[p]?.value;
  const consume = (v) => {
    if (peek() !== v) throw new Error(`Expected ${v}`);
    p++;
  };
  const parse = (min = 0, depth = 0) => {
    if (depth > 40) throw new Error("Expression nesting too deep");
    let node;
    const t = peek();
    if (t === "+" || t === "-") {
      p++;
      node = { op: "unary", sign: t, arg: parse(4, depth + 1) };
    } else if (t === "(") {
      p++;
      node = parse(0, depth + 1);
      consume(")");
    } else if (t && /^(?:\d|\.)/.test(t)) {
      p++;
      node = { op: "number", value: Number(t) };
      if (!Number.isFinite(node.value)) throw new Error("Invalid number");
    } else if (t && /^[a-zA-Z_]/.test(t)) {
      p++;
      if (peek() === "(") {
        if (!Object.hasOwn(functions, t)) throw new Error(`Unknown function: ${t}`);
        p++;
        const args = [];
        if (peek() !== ")") {
          do {
            args.push(parse(0, depth + 1));
            if (peek() !== ",") break;
            p++;
          } while (true);
        }
        consume(")");
        if (args.length !== arities[t]) throw new Error(`${t} expects ${arities[t]} arguments`);
        node = { op: "call", name: t, args };
      } else {
        if (!vars.has(t)) throw new Error(`Unknown variable: ${t}`);
        node = { op: "var", name: t };
      }
    } else throw new Error(`Unexpected token: ${t ?? "end of expression"}`);
    while (true) {
      const op = peek(),
        prec = op === "+" || op === "-" ? 1 : op === "*" || op === "/" ? 2 : op === "^" ? 4 : 0;
      if (!prec || prec < min) break;
      p++;
      node = {
        op: "binary",
        sign: op,
        left: node,
        right: parse(prec + (op === "^" ? 0 : 1), depth + 1),
      };
    }
    return node;
  };
  const root = parse();
  if (p !== tokens.length) throw new Error(`Unexpected token: ${peek()}`);
  const evaluate = (node, x, y, h) => {
    switch (node.op) {
      case "number":
        return node.value;
      case "var":
        return node.name === "x"
          ? x
          : node.name === "y"
            ? y
            : node.name === "h"
              ? h
              : node.name === "pi"
                ? Math.PI
                : Math.E;
      case "unary":
        return (node.sign === "-" ? -1 : 1) * evaluate(node.arg, x, y, h);
      case "call":
        return functions[node.name](...node.args.map((a) => evaluate(a, x, y, h)));
      case "binary": {
        const a = evaluate(node.left, x, y, h),
          b = evaluate(node.right, x, y, h);
        return node.sign === "+"
          ? a + b
          : node.sign === "-"
            ? a - b
            : node.sign === "*"
              ? a * b
              : node.sign === "/"
                ? a / b
                : a ** b;
      }
    }
  };
  return (x, y, h) => evaluate(root, x, y, h);
}
export function mathExpression(
  input,
  {
    expression = "0.5 + 0.25 * sin(x * 8 * pi) * cos(y * 8 * pi)",
    resolution = 256,
    clamp = true,
  } = {},
) {
  const fn = compileMathExpression(expression);
  const width = input?.width ?? resolution,
    height = input?.height ?? resolution;
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 2 ||
    height < 2 ||
    width > 4096 ||
    height > 4096
  )
    throw new RangeError("Invalid field dimensions");
  if (input && (!(input.data instanceof Float32Array) || input.data.length !== width * height))
    throw new TypeError("Invalid input heightmap");
  const data = new Float32Array(width * height);
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const index = j * width + i,
        value = fn(i / (width - 1), j / (height - 1), input?.data[index] ?? 0);
      if (!Number.isFinite(value))
        throw new Error(`Expression produced a non-finite value at (${i}, ${j})`);
      data[index] = clamp ? Math.max(0, Math.min(1, value)) : value;
    }
  return { width, height, data, metadata: { ...(input?.metadata ?? {}), expression } };
}
