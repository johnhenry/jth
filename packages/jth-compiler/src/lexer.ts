import { TokenType, token } from "@johnhenry/jth-types/tokens";
import type { Token, TokenTypeValue } from "@johnhenry/jth-types/tokens";
import { JthLexerError } from "@johnhenry/jth-types/errors";

/**
 * Operator characters used for single/multi-char operators.
 */
const OPERATOR_CHARS = new Set([
  "+", "-", "*", "/", "=", "<", ">", "$", ".", "%", "~", "&", "|", "^", "!", "?",
]);

/**
 * Multi-character operators, ordered longest-first so we match greedily.
 */
const MULTI_CHAR_OPERATORS: string[] = [
  "<<-", "->>",
  "<=>",
  "==", "!=", "<=", ">=",
  "**", "$$", "%%", "~~", "++", "--", "&&", "||",
  "...", "..",
];

/**
 * Unicode operator characters.
 */
const UNICODE_OPERATORS = new Set([
  "\u03A3", // Sigma
  "\u03A0", // Pi
  "\u221A", // sqrt
  "\u00F7", // division
  "\u22C5", // dot operator
  "\u2205", // empty set
  "\u0305", // combining overline (for x-bar)
]);

function isUnicodeOperator(ch: string): boolean {
  return UNICODE_OPERATORS.has(ch);
}

function isDigit(ch: string): boolean {
  return ch >= "0" && ch <= "9";
}

function isAlpha(ch: string): boolean {
  return (ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z");
}

function isIdentStart(ch: string): boolean {
  return isAlpha(ch) || ch === "_";
}

function isIdentChar(ch: string): boolean {
  return isAlpha(ch) || isDigit(ch) || ch === "-" || ch === "_";
}

function isWhitespace(ch: string): boolean {
  return ch === " " || ch === "\t" || ch === "\r" || ch === "\n";
}

function isOperatorChar(ch: string): boolean {
  return OPERATOR_CHARS.has(ch);
}

/**
 * Lex jth source code into an array of tokens.
 */
export function lex(source: string): Token[] {
  const tokens: Token[] = [];
  let pos = 0;
  let line = 1;
  let column = 1;

  function peek(offset = 0): string {
    return source[pos + offset];
  }

  function current(): string {
    return source[pos];
  }

  function advance(): string {
    const ch = source[pos];
    pos++;
    if (ch === "\n") {
      line++;
      column = 1;
    } else {
      column++;
    }
    return ch;
  }

  function addToken(type: TokenTypeValue, value: unknown, startLine: number, startCol: number): void {
    tokens.push(token(type, value, startLine, startCol));
  }

  /**
   * Determine if the previous non-whitespace context allows a negative number.
   * Returns true if at start of input, or after an operator/delimiter/semicolon.
   */
  function canStartNegativeNumber(): boolean {
    if (tokens.length === 0) return true;
    const last = tokens[tokens.length - 1];
    const t = last.type;
    return (
      t === TokenType.OPERATOR ||
      t === TokenType.SEMICOLON ||
      t === TokenType.BLOCK_OPEN ||
      t === TokenType.OBJECT_OPEN ||
      t === TokenType.ARRAY_OPEN ||
      t === TokenType.PAREN_OPEN ||
      t === TokenType.COMMENT ||
      t === TokenType.DEFINITION ||
      t === TokenType.VALUE_DEFINITION ||
      t === TokenType.IMPORT ||
      t === TokenType.EXPORT
    );
  }

  function readNumber(startLine: number, startCol: number): void {
    let num = "";

    // Handle negative
    if (current() === "-") {
      num += advance();
    }

    // Hex
    if (current() === "0" && (peek(1) === "x" || peek(1) === "X")) {
      const hexStartLine = startLine;
      const hexStartCol = startCol;
      num += advance(); // 0
      num += advance(); // x
      let digitCount = 0;
      while (pos < source.length && /[0-9a-fA-F]/.test(current())) {
        num += advance();
        digitCount++;
      }
      if (digitCount === 0) {
        throw new JthLexerError(
          `Invalid hex literal: expected at least one hex digit after "${num}"`,
          hexStartLine,
          hexStartCol
        );
      }
      const value = parseInt(num, 16);
      // Check for dynamic operator (number immediately followed by operator/ident char)
      if (pos < source.length && !isWhitespace(current()) && (isOperatorChar(current()) || isIdentStart(current()))) {
        return readDynamicOperator(String(value), startLine, startCol);
      }
      addToken(TokenType.NUMBER, value, startLine, startCol);
      return;
    }

    // Integer/float
    while (pos < source.length && isDigit(current())) {
      num += advance();
    }

    // Decimal part
    if (pos < source.length && current() === "." && pos + 1 < source.length && isDigit(peek(1))) {
      num += advance(); // .
      while (pos < source.length && isDigit(current())) {
        num += advance();
      }
    }

    const value = parseFloat(num);

    // Check for dynamic operator (number immediately followed by operator/ident char, no whitespace)
    if (pos < source.length && !isWhitespace(current()) && current() !== ";" && current() !== "}" && current() !== "]" && current() !== ")") {
      if (isOperatorChar(current()) || isIdentStart(current())) {
        return readDynamicOperator(num, startLine, startCol);
      }
    }

    addToken(TokenType.NUMBER, value, startLine, startCol);
  }

  function readDynamicOperator(numStr: string, startLine: number, startCol: number): void {
    // Read the operator/identifier part that follows the number
    let opPart = "";
    if (isOperatorChar(current())) {
      // Read operator chars
      while (pos < source.length && isOperatorChar(current())) {
        opPart += advance();
      }
    } else if (isIdentStart(current())) {
      // Read identifier chars
      while (pos < source.length && isIdentChar(current())) {
        opPart += advance();
      }
    }
    addToken(TokenType.OPERATOR, numStr + opPart, startLine, startCol);
  }

  function readString(quote: string, startLine: number, startCol: number): void {
    advance(); // skip opening quote
    let str = "";
    while (pos < source.length && current() !== quote) {
      if (current() === "\\") {
        advance(); // skip backslash
        if (pos >= source.length) {
          throw new JthLexerError("Unterminated string escape", line, column);
        }
        const escaped = advance();
        switch (escaped) {
          case "n": str += "\n"; break;
          case "t": str += "\t"; break;
          case "r": str += "\r"; break;
          case "\\": str += "\\"; break;
          case "'": str += "'"; break;
          case '"': str += '"'; break;
          case "`": str += "`"; break;
          default: str += "\\" + escaped; break;
        }
      } else if (current() === "\n" && quote !== "`") {
        throw new JthLexerError("Unterminated string", startLine, startCol);
      } else {
        str += advance();
      }
    }
    if (pos >= source.length) {
      throw new JthLexerError("Unterminated string", startLine, startCol);
    }
    advance(); // skip closing quote
    addToken(TokenType.STRING, str, startLine, startCol);
  }

  function readIdentifierOrKeyword(startLine: number, startCol: number): void {
    let name = "";
    // Identifier: starts with alpha/underscore, then alpha/digit/hyphen/underscore
    while (pos < source.length && isIdentChar(current())) {
      name += advance();
    }
    // Trailing ? for predicates
    if (pos < source.length && current() === "?") {
      name += advance();
    }

    // Check for keywords
    if (name === "true") {
      addToken(TokenType.BOOLEAN, true, startLine, startCol);
    } else if (name === "false") {
      addToken(TokenType.BOOLEAN, false, startLine, startCol);
    } else if (name === "null") {
      addToken(TokenType.NULL, null, startLine, startCol);
    } else if (name === "undefined") {
      addToken(TokenType.UNDEFINED, undefined, startLine, startCol);
    } else {
      addToken(TokenType.IDENTIFIER, name, startLine, startCol);
    }
  }

  function readOperator(startLine: number, startCol: number): void {
    // Try multi-char operators, longest first
    for (const op of MULTI_CHAR_OPERATORS) {
      if (source.startsWith(op, pos)) {
        for (let i = 0; i < op.length; i++) advance();
        addToken(TokenType.OPERATOR, op, startLine, startCol);
        return;
      }
    }
    // Single char operator
    const ch = advance();
    addToken(TokenType.OPERATOR, ch, startLine, startCol);
  }

  function readStars(startLine: number, startCol: number): void {
    let stars = "";
    while (pos < source.length && current() === "*") {
      stars += advance();
    }
    // 3+ stars → hyperoperator, 2 → **, 1 → *
    addToken(TokenType.OPERATOR, stars, startLine, startCol);
  }

  function readInlineJS(startLine: number, startCol: number): void {
    // We've confirmed we're at (( — read balanced parens. Parens/braces
    // inside string/template literals or line comments in the embedded JS
    // must NOT affect the depth count, so we track quote state (with
    // backslash-escape handling) the same way readString does, and skip
    // `//` line comments up to the next newline.
    let depth = 0;
    let code = "";
    let quote: string | null = null; // '"' | "'" | "`" | null
    while (pos < source.length) {
      const ch = current();

      if (quote) {
        // Inside a string/template literal: copy verbatim, honor escapes,
        // exit on the matching unescaped quote. Parens don't count here.
        if (ch === "\\") {
          code += advance();
          if (pos < source.length) code += advance();
          continue;
        }
        if (ch === quote) {
          quote = null;
        }
        code += advance();
        continue;
      }

      if (ch === "'" || ch === '"' || ch === "`") {
        quote = ch;
        code += advance();
        continue;
      }

      // Line comment: skip counting until the next newline (but keep the
      // comment text in the emitted code so behavior/output is unchanged).
      if (ch === "/" && peek(1) === "/") {
        while (pos < source.length && current() !== "\n") {
          code += advance();
        }
        continue;
      }

      if (ch === "(") {
        depth++;
        code += advance();
      } else if (ch === ")") {
        depth--;
        code += advance();
        if (depth === 0) break;
      } else {
        code += advance();
      }
    }
    if (depth !== 0 || quote) {
      throw new JthLexerError("Unterminated inline JS expression", startLine, startCol);
    }
    addToken(TokenType.INLINE_JS, code, startLine, startCol);
  }

  function readComment(startLine: number, startCol: number): void {
    advance(); // skip first /
    advance(); // skip second /
    let text = "";
    // Skip leading space if present
    if (pos < source.length && current() === " ") {
      advance();
    }
    while (pos < source.length && current() !== "\n") {
      text += advance();
    }
    addToken(TokenType.COMMENT, text, startLine, startCol);
  }

  function readHashComment(startLine: number, startCol: number): void {
    advance(); // skip #
    let text = "";
    // Skip leading space if present
    if (pos < source.length && current() === " ") {
      advance();
    }
    while (pos < source.length && current() !== "\n") {
      text += advance();
    }
    addToken(TokenType.COMMENT, text, startLine, startCol);
  }

  function readColon(startLine: number, startCol: number): void {
    advance(); // skip first :

    if (pos < source.length && current() === ":") {
      // Double colon: could be ::import, ::export, or ::name (value definition)
      advance(); // skip second :

      // Read the name/keyword
      let name = "";
      while (pos < source.length && isIdentChar(current())) {
        name += advance();
      }

      if (name === "import") {
        addToken(TokenType.IMPORT, "import", startLine, startCol);
      } else if (name === "export") {
        addToken(TokenType.EXPORT, "export", startLine, startCol);
      } else if (name.length > 0) {
        // Trailing ? for predicates
        if (pos < source.length && current() === "?") {
          name += advance();
        }
        addToken(TokenType.VALUE_DEFINITION, name, startLine, startCol);
      } else {
        throw new JthLexerError("Expected identifier after '::'", startLine, startCol);
      }
    } else {
      // Single colon: :name (definition)
      let name = "";
      while (pos < source.length && isIdentChar(current())) {
        name += advance();
      }
      // Trailing ? for predicates
      if (pos < source.length && current() === "?") {
        name += advance();
      }
      if (name.length === 0) {
        throw new JthLexerError("Expected identifier after ':'", startLine, startCol);
      }
      addToken(TokenType.DEFINITION, name, startLine, startCol);
    }
  }

  // Main lex loop
  while (pos < source.length) {
    const ch = current();
    const startLine = line;
    const startCol = column;

    // Whitespace
    if (isWhitespace(ch)) {
      advance();
      continue;
    }

    // Comment
    if (ch === "/" && peek(1) === "/") {
      readComment(startLine, startCol);
      continue;
    }

    // Semicolon
    if (ch === ";") {
      advance();
      addToken(TokenType.SEMICOLON, ";", startLine, startCol);
      continue;
    }

    // Strings
    if (ch === '"' || ch === "'" || ch === "`") {
      readString(ch, startLine, startCol);
      continue;
    }

    // Block literal: #[
    if (ch === "#" && peek(1) === "[") {
      advance(); // #
      advance(); // [
      addToken(TokenType.BLOCK_OPEN, "#[", startLine, startCol);
      continue;
    }

    // Hash comment: # (but not #[, which is handled above)
    if (ch === "#") {
      readHashComment(startLine, startCol);
      continue;
    }

    // Object open/close
    if (ch === "{") {
      advance();
      addToken(TokenType.OBJECT_OPEN, "{", startLine, startCol);
      continue;
    }
    if (ch === "}") {
      advance();
      addToken(TokenType.OBJECT_CLOSE, "}", startLine, startCol);
      continue;
    }

    // Array open/close
    if (ch === "[") {
      advance();
      addToken(TokenType.ARRAY_OPEN, "[", startLine, startCol);
      continue;
    }
    if (ch === "]") {
      advance();
      addToken(TokenType.ARRAY_CLOSE, "]", startLine, startCol);
      continue;
    }

    // Parentheses / Inline JS
    if (ch === "(") {
      if (peek(1) === "(") {
        // Inline JS: ((...) => ...)
        readInlineJS(startLine, startCol);
        continue;
      }
      advance();
      addToken(TokenType.PAREN_OPEN, "(", startLine, startCol);
      continue;
    }
    if (ch === ")") {
      advance();
      addToken(TokenType.PAREN_CLOSE, ")", startLine, startCol);
      continue;
    }

    // Colon: definitions, value definitions, directives
    if (ch === ":") {
      readColon(startLine, startCol);
      continue;
    }

    // Negative number: - followed by digit, when in a position that allows it
    if (ch === "-" && pos + 1 < source.length && isDigit(peek(1)) && canStartNegativeNumber()) {
      readNumber(startLine, startCol);
      continue;
    }

    // Numbers
    if (isDigit(ch)) {
      readNumber(startLine, startCol);
      continue;
    }

    // Stars (handled specially for hyperoperators)
    if (ch === "*") {
      readStars(startLine, startCol);
      continue;
    }

    // Operators
    if (isOperatorChar(ch)) {
      readOperator(startLine, startCol);
      continue;
    }

    // Unicode operators
    if (isUnicodeOperator(ch)) {
      advance();
      addToken(TokenType.OPERATOR, ch, startLine, startCol);
      continue;
    }

    // Identifiers and keywords
    if (isIdentStart(ch)) {
      readIdentifierOrKeyword(startLine, startCol);
      continue;
    }

    // Unknown character
    throw new JthLexerError(`Unexpected character: '${ch}'`, startLine, startCol);
  }

  addToken(TokenType.EOF, null, line, column);
  return tokens;
}
