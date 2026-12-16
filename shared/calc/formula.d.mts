export type FormulaNode =
  | { type: 'num'; value: number }
  | { type: 'ref'; name: string }
  | { type: 'neg'; arg: FormulaNode }
  | { type: 'bin'; op: string; left: FormulaNode; right: FormulaNode }
  | { type: 'call'; name: string; args: FormulaNode[] };

export declare const MAX_FORMULA_LENGTH: number;
export declare const MAX_FORMULA_DEPTH: number;
export declare const FORMULA_FUNCTIONS: string[];

export declare class FormulaSyntaxError extends Error {}

export declare function parseFormula(src: string): FormulaNode;
export declare function referencesOf(ast: FormulaNode, acc?: Set<string>): Set<string>;
export declare function evaluate(ast: FormulaNode, resolve: (name: string) => number | null): number | null;
export declare function substitute(ast: FormulaNode, valueOf: (name: string) => number | null, fmt: (v: number | null) => string): string;
