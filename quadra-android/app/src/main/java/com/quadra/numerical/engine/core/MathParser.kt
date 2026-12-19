package com.quadra.numerical.engine.core

import kotlin.math.E
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.acosh
import kotlin.math.asin
import kotlin.math.asinh
import kotlin.math.atan
import kotlin.math.atanh
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.cosh
import kotlin.math.exp
import kotlin.math.floor
import kotlin.math.ln
import kotlin.math.log2
import kotlin.math.max
import kotlin.math.pow
import kotlin.math.sign
import kotlin.math.sin
import kotlin.math.sinh
import kotlin.math.sqrt
import kotlin.math.tan
import kotlin.math.tanh

const val MAX_TEXT_LENGTH = 300
const val MAX_POWER = 1000.0
const val MAX_RESULT_BITS = 1_000_000.0

private val FUNCTIONS = setOf(
    "sin", "cos", "tan", "cot", "sec", "csc",
    "asin", "acos", "atan",
    "sinh", "cosh", "tanh",
    "asinh", "acosh", "atanh",
    "exp", "ln", "log", "sqrt", "cbrt",
    "abs", "Abs", "floor", "ceiling", "ceil", "sign"
)

private val CONSTANTS = mapOf(
    "e" to E,
    "pi" to PI
)

private val ALLOWED_CHARS_REGEX = Regex("^[0-9A-Za-z+\\-*/^().,\\s]*$")
private val SCI_NUMBER_REGEX = Regex("\\d*\\.?\\d+[eE][+-]?\\d+")
private val WORD_REGEX = Regex("[A-Za-z]+")
private val ATTRIBUTE_REGEX = Regex("\\.\\s*[A-Za-z]")

sealed class Expr {
    data class Num(val value: Double) : Expr()
    data class Var(val name: String) : Expr()
    data class Const(val name: String) : Expr()
    data class Neg(val inner: Expr) : Expr()
    data class BinOp(val op: Char, val left: Expr, val right: Expr) : Expr()
    data class Call(val name: String, val args: List<Expr>) : Expr()

    fun eval(vars: Map<String, Double>): Double = when (this) {
        is Num -> value
        is Const -> CONSTANTS[name] ?: throw InvalidInputError("Unknown constant: $name")
        is Var -> vars[name] ?: throw InvalidInputError("Missing variable: $name")
        is Neg -> -inner.eval(vars)
        is BinOp -> {
            val l = left.eval(vars)
            val r = right.eval(vars)
            val res = when (op) {
                '+' -> l + r
                '-' -> l - r
                '*' -> l * r
                '/' -> {
                    if (r == 0.0) throw ArithmeticException("division by zero")
                    l / r
                }
                '^' -> {
                    if (l < 0.0 && r != floor(r)) throw ArithmeticException("complex result (domain error)")
                    l.pow(r)
                }
                else -> throw InvalidInputError("Unsupported operator: $op")
            }
            if (res.isNaN()) throw ArithmeticException("undefined (NaN)")
            if (!res.isFinite()) throw ArithmeticException("overflow or division by zero")
            res
        }
        is Call -> evalCall(name, args.map { it.eval(vars) })
    }

    /** Zero-allocation fast evaluator for functions of x and y (used by solvers & graph plotting). */
    fun evalXY(x: Double, y: Double = 0.0): Double = when (this) {
        is Num -> value
        is Const -> when (name) {
            "e" -> E
            "pi" -> PI
            else -> throw InvalidInputError("Unknown constant: $name")
        }
        is Var -> when (name) {
            "x" -> x
            "y" -> y
            else -> throw InvalidInputError("Missing variable: $name")
        }
        is Neg -> -inner.evalXY(x, y)
        is BinOp -> {
            val l = left.evalXY(x, y)
            val r = right.evalXY(x, y)
            val res = when (op) {
                '+' -> l + r
                '-' -> l - r
                '*' -> l * r
                '/' -> {
                    if (r == 0.0) throw ArithmeticException("division by zero")
                    l / r
                }
                '^' -> {
                    if (l < 0.0 && r != floor(r)) throw ArithmeticException("complex result (domain error)")
                    l.pow(r)
                }
                else -> throw InvalidInputError("Unsupported operator: $op")
            }
            if (res.isNaN()) throw ArithmeticException("undefined (NaN)")
            if (!res.isFinite()) throw ArithmeticException("overflow or division by zero")
            res
        }
        is Call -> {
            if (args.isEmpty()) throw InvalidInputError("Function '$name' requires arguments")
            val v = args[0].evalXY(x, y)
            val baseArg = if (name == "log" && args.size >= 2) args[1].evalXY(x, y) else Double.NaN
            evalCallFast(name, v, baseArg)
        }
    }

    fun symbols(out: MutableSet<String> = mutableSetOf()): MutableSet<String> {
        when (this) {
            is Var -> out.add(name)
            is Neg -> inner.symbols(out)
            is BinOp -> {
                left.symbols(out)
                right.symbols(out)
            }
            is Call -> args.forEach { it.symbols(out) }
            is Num, is Const -> Unit
        }
        return out
    }

    fun checkPowers() {
        when (this) {
            is BinOp -> {
                if (op == '^') {
                    val expVal = tryEvalConst(right)
                    if (expVal != null && expVal.isFinite()) {
                        if (abs(expVal) > MAX_POWER) {
                            throw InvalidInputError("Exponent too large (max ${MAX_POWER.toInt()})")
                        }
                        val baseVal = tryEvalConst(left)
                        if (baseVal != null && baseVal.isFinite()) {
                            val bits = abs(expVal) * log2(max(abs(baseVal), 2.0))
                            if (bits > MAX_RESULT_BITS) {
                                throw InvalidInputError("The number is too large to calculate")
                            }
                        }
                    }
                }
                left.checkPowers()
                right.checkPowers()
            }
            is Neg -> inner.checkPowers()
            is Call -> args.forEach { it.checkPowers() }
            is Num, is Var, is Const -> Unit
        }
    }

    fun differentiate(v: String): Expr = when (this) {
        is Num, is Const -> Num(0.0)
        is Var -> if (name == v) Num(1.0) else Num(0.0)
        is Neg -> Neg(inner.differentiate(v))
        is BinOp -> {
            val du = left.differentiate(v)
            val dv = right.differentiate(v)
            when (op) {
                '+' -> BinOp('+', du, dv)
                '-' -> BinOp('-', du, dv)
                '*' -> BinOp('+', BinOp('*', du, right), BinOp('*', left, dv))
                '/' -> BinOp(
                    '/',
                    BinOp('-', BinOp('*', du, right), BinOp('*', left, dv)),
                    BinOp('^', right, Num(2.0))
                )
                '^' -> {
                    if (v !in right.symbols()) {
                        // Power rule: v * u^(v-1) * u'
                        BinOp(
                            '*',
                            BinOp('*', right, BinOp('^', left, BinOp('-', right, Num(1.0)))),
                            du
                        )
                    } else if (v !in left.symbols()) {
                        // Exponential rule: u^v * ln(u) * v'
                        BinOp('*', BinOp('*', this, Call("ln", listOf(left))), dv)
                    } else {
                        // General u^v: u^v * (v' * ln(u) + v * u' / u)
                        BinOp(
                            '*',
                            this,
                            BinOp(
                                '+',
                                BinOp('*', dv, Call("ln", listOf(left))),
                                BinOp('/', BinOp('*', right, du), left)
                            )
                        )
                    }
                }
                else -> throw InvalidInputError("Cannot differentiate operator: $op")
            }
        }
        is Call -> {
            if (args.isEmpty()) throw InvalidInputError("Function $name requires an argument")
            val u = args[0]
            val du = u.differentiate(v)
            val chain = when (name.lowercase()) {
                "sin" -> Call("cos", listOf(u))
                "cos" -> Neg(Call("sin", listOf(u)))
                "tan" -> BinOp('/', Num(1.0), BinOp('^', Call("cos", listOf(u)), Num(2.0)))
                "cot" -> Neg(BinOp('/', Num(1.0), BinOp('^', Call("sin", listOf(u)), Num(2.0))))
                "sec" -> BinOp('*', Call("sec", listOf(u)), Call("tan", listOf(u)))
                "csc" -> Neg(BinOp('*', Call("csc", listOf(u)), Call("cot", listOf(u))))
                "asin" -> BinOp('/', Num(1.0), Call("sqrt", listOf(BinOp('-', Num(1.0), BinOp('^', u, Num(2.0))))))
                "acos" -> Neg(BinOp('/', Num(1.0), Call("sqrt", listOf(BinOp('-', Num(1.0), BinOp('^', u, Num(2.0)))))))
                "atan" -> BinOp('/', Num(1.0), BinOp('+', Num(1.0), BinOp('^', u, Num(2.0))))
                "sinh" -> Call("cosh", listOf(u))
                "cosh" -> Call("sinh", listOf(u))
                "tanh" -> BinOp('/', Num(1.0), BinOp('^', Call("cosh", listOf(u)), Num(2.0)))
                "asinh" -> BinOp('/', Num(1.0), Call("sqrt", listOf(BinOp('+', BinOp('^', u, Num(2.0)), Num(1.0)))))
                "acosh" -> BinOp('/', Num(1.0), Call("sqrt", listOf(BinOp('-', BinOp('^', u, Num(2.0)), Num(1.0)))))
                "atanh" -> BinOp('/', Num(1.0), BinOp('-', Num(1.0), BinOp('^', u, Num(2.0))))
                "exp" -> Call("exp", listOf(u))
                "ln" -> BinOp('/', Num(1.0), u)
                "log" -> {
                    if (args.size == 2) {
                        val base = args[1]
                        BinOp('/', Num(1.0), BinOp('*', u, Call("ln", listOf(base))))
                    } else {
                        BinOp('/', Num(1.0), u)
                    }
                }
                "sqrt" -> BinOp('/', Num(1.0), BinOp('*', Num(2.0), Call("sqrt", listOf(u))))
                "cbrt" -> BinOp('/', Num(1.0), BinOp('*', Num(3.0), BinOp('^', Call("cbrt", listOf(u)), Num(2.0))))
                "abs" -> BinOp('/', u, Call("abs", listOf(u)))
                else -> throw InvalidInputError("Symbolic derivative not supported for function '$name'")
            }
            BinOp('*', chain, du)
        }
    }

    fun simplify(): Expr {
        return when (this) {
            is Num, is Var, is Const -> this
            is Neg -> {
                val s = inner.simplify()
                when (s) {
                    is Num -> Num(if (s.value == 0.0) 0.0 else -s.value)
                    is Neg -> s.inner
                    else -> Neg(s)
                }
            }
            is Call -> Call(name, args.map { it.simplify() })
            is BinOp -> {
                val l = left.simplify()
                val r = right.simplify()
                if (l is Num && r is Num) {
                    val evaluated = runCatching { BinOp(op, l, r).eval(emptyMap()) }.getOrNull()
                    if (evaluated != null && evaluated.isFinite()) return Num(evaluated)
                }
                when (op) {
                    '+' -> when {
                        l is Num && l.value == 0.0 -> r
                        r is Num && r.value == 0.0 -> l
                        r is Neg -> BinOp('-', l, r.inner).simplify()
                        else -> BinOp('+', l, r)
                    }
                    '-' -> when {
                        r is Num && r.value == 0.0 -> l
                        l is Num && l.value == 0.0 -> Neg(r).simplify()
                        r is Neg -> BinOp('+', l, r.inner).simplify()
                        l == r -> Num(0.0)
                        else -> BinOp('-', l, r)
                    }
                    '*' -> when {
                        (l is Num && l.value == 0.0) || (r is Num && r.value == 0.0) -> Num(0.0)
                        l is Num && l.value == 1.0 -> r
                        r is Num && r.value == 1.0 -> l
                        l is Num && l.value == -1.0 -> Neg(r).simplify()
                        r is Num && r.value == -1.0 -> Neg(l).simplify()
                        else -> BinOp('*', l, r)
                    }
                    '/' -> when {
                        l is Num && l.value == 0.0 -> Num(0.0)
                        r is Num && r.value == 1.0 -> l
                        l == r -> Num(1.0)
                        else -> BinOp('/', l, r)
                    }
                    '^' -> when {
                        r is Num && r.value == 0.0 -> Num(1.0)
                        r is Num && r.value == 1.0 -> l
                        l is Num && l.value == 1.0 -> Num(1.0)
                        else -> BinOp('^', l, r)
                    }
                    else -> BinOp(op, l, r)
                }
            }
        }
    }

    fun toPrettyString(parentPrec: Int = 0): String = when (this) {
        is Num -> formatCompact(value, 6)
        is Var -> name
        is Const -> if (name == "pi") "π" else name
        is Neg -> {
            val innerStr = inner.toPrettyString(3)
            val s = "-$innerStr"
            if (parentPrec > 3) "($s)" else s
        }
        is Call -> {
            val argStr = args.joinToString(", ") { it.toPrettyString(0) }
            "${if (name == "Abs") "abs" else name}($argStr)"
        }
        is BinOp -> {
            val prec = when (op) {
                '+', '-' -> 1
                '*', '/' -> 2
                '^' -> 4
                else -> 0
            }
            val lStr = left.toPrettyString(if (op == '^') prec + 1 else prec)
            val rStr = right.toPrettyString(if (op == '-' || op == '/') prec + 1 else prec)
            val combined = when (op) {
                '+' -> "$lStr + $rStr"
                '-' -> "$lStr - $rStr"
                '*' -> "$lStr*$rStr"
                '/' -> "$lStr/$rStr"
                '^' -> "$lStr^$rStr"
                else -> "$lStr $op $rStr"
            }
            if (prec < parentPrec) "($combined)" else combined
        }
    }
}

private fun tryEvalConst(expr: Expr): Double? {
    if (expr.symbols().isNotEmpty()) return null
    return runCatching { expr.eval(emptyMap()) }.getOrNull()
}

private fun evalCall(name: String, args: List<Double>): Double {
    if (args.isEmpty()) throw InvalidInputError("Function '$name' requires arguments")
    val v = args[0]
    val res = when (name) {
        "sin" -> sin(v)
        "cos" -> cos(v)
        "tan" -> tan(v)
        "cot" -> {
            val t = tan(v)
            if (t == 0.0) throw ArithmeticException("division by zero")
            1.0 / t
        }
        "sec" -> {
            val c = cos(v)
            if (c == 0.0) throw ArithmeticException("division by zero")
            1.0 / c
        }
        "csc" -> {
            val s = sin(v)
            if (s == 0.0) throw ArithmeticException("division by zero")
            1.0 / s
        }
        "asin" -> {
            if (v < -1.0 || v > 1.0) throw ArithmeticException("math domain error")
            asin(v)
        }
        "acos" -> {
            if (v < -1.0 || v > 1.0) throw ArithmeticException("math domain error")
            acos(v)
        }
        "atan" -> atan(v)
        "sinh" -> sinh(v)
        "cosh" -> cosh(v)
        "tanh" -> tanh(v)
        "asinh" -> asinh(v)
        "acosh" -> {
            if (v < 1.0) throw ArithmeticException("math domain error")
            acosh(v)
        }
        "atanh" -> {
            if (v <= -1.0 || v >= 1.0) throw ArithmeticException("math domain error")
            atanh(v)
        }
        "exp" -> exp(v)
        "ln" -> {
            if (v <= 0.0) throw ArithmeticException("math domain error")
            ln(v)
        }
        "log" -> {
            if (v <= 0.0) throw ArithmeticException("math domain error")
            if (args.size >= 2) {
                val base = args[1]
                if (base <= 0.0 || base == 1.0) throw ArithmeticException("math domain error")
                ln(v) / ln(base)
            } else {
                ln(v)
            }
        }
        "sqrt" -> {
            if (v < 0.0) throw ArithmeticException("math domain error")
            sqrt(v)
        }
        "cbrt" -> java.lang.Math.cbrt(v)
        "abs", "Abs" -> abs(v)
        "floor" -> floor(v)
        "ceiling", "ceil" -> ceil(v)
        "sign" -> sign(v)
        else -> throw InvalidInputError("Unknown function: $name")
    }
    if (res.isNaN()) throw ArithmeticException("undefined (NaN)")
    if (!res.isFinite()) throw ArithmeticException("overflow or division by zero")
    return res
}

private fun evalCallFast(name: String, v: Double, logBase: Double): Double {
    val res = when (name) {
        "sin" -> sin(v)
        "cos" -> cos(v)
        "tan" -> tan(v)
        "cot" -> {
            val t = tan(v)
            if (t == 0.0) throw ArithmeticException("division by zero")
            1.0 / t
        }
        "sec" -> {
            val c = cos(v)
            if (c == 0.0) throw ArithmeticException("division by zero")
            1.0 / c
        }
        "csc" -> {
            val s = sin(v)
            if (s == 0.0) throw ArithmeticException("division by zero")
            1.0 / s
        }
        "asin" -> {
            if (v < -1.0 || v > 1.0) throw ArithmeticException("math domain error")
            asin(v)
        }
        "acos" -> {
            if (v < -1.0 || v > 1.0) throw ArithmeticException("math domain error")
            acos(v)
        }
        "atan" -> atan(v)
        "sinh" -> sinh(v)
        "cosh" -> cosh(v)
        "tanh" -> tanh(v)
        "asinh" -> asinh(v)
        "acosh" -> {
            if (v < 1.0) throw ArithmeticException("math domain error")
            acosh(v)
        }
        "atanh" -> {
            if (v <= -1.0 || v >= 1.0) throw ArithmeticException("math domain error")
            atanh(v)
        }
        "exp" -> exp(v)
        "ln" -> {
            if (v <= 0.0) throw ArithmeticException("math domain error")
            ln(v)
        }
        "log" -> {
            if (v <= 0.0) throw ArithmeticException("math domain error")
            if (!logBase.isNaN()) {
                if (logBase <= 0.0 || logBase == 1.0) throw ArithmeticException("math domain error")
                ln(v) / ln(logBase)
            } else {
                ln(v)
            }
        }
        "sqrt" -> {
            if (v < 0.0) throw ArithmeticException("math domain error")
            sqrt(v)
        }
        "cbrt" -> java.lang.Math.cbrt(v)
        "abs", "Abs" -> abs(v)
        "floor" -> floor(v)
        "ceiling", "ceil" -> ceil(v)
        "sign" -> sign(v)
        else -> throw InvalidInputError("Unknown function: $name")
    }
    if (res.isNaN()) throw ArithmeticException("undefined (NaN)")
    if (!res.isFinite()) throw ArithmeticException("overflow or division by zero")
    return res
}

private enum class TokType { NUM, IDENT, OP, LPAREN, RPAREN, COMMA }
private data class Token(val type: TokType, val text: String)

private fun splitWordIntoTokens(word: String, names: Set<String>): List<String>? {
    val sorted = names.sortedByDescending { it.length }
    val dp = arrayOfNulls<List<String>>(word.length + 1)
    dp[0] = emptyList()
    for (i in 1..word.length) {
        for (name in sorted) {
            if (name.length <= i && dp[i - name.length] != null && word.substring(i - name.length, i) == name) {
                dp[i] = dp[i - name.length]!! + name
                break
            }
        }
    }
    return dp[word.length]
}

private fun checkText(text: String, allowedVars: Set<String>) {
    if (text.length > MAX_TEXT_LENGTH) {
        throw InvalidInputError("The expression is too long (max $MAX_TEXT_LENGTH characters)")
    }
    if (!ALLOWED_CHARS_REGEX.matches(text)) {
        val bad = text.filter { !ALLOWED_CHARS_REGEX.matches(it.toString()) }.toSortedSet().joinToString(" ")
        throw InvalidInputError("Unsupported character: $bad. Use only numbers, letters, + - * / ^ ( ) and ,")
    }
    if (ATTRIBUTE_REGEX.containsMatchIn(text)) {
        throw InvalidInputError("Cannot read the function (a '.' must be inside a number)")
    }

    val names = mutableSetOf<String>()
    names.addAll(FUNCTIONS)
    names.addAll(CONSTANTS.keys)
    allowedVars.forEach {
        names.add(it)
        names.add(it.uppercase())
    }

    val stripped = text.replace(SCI_NUMBER_REGEX, "0")
    val unknown = sortedSetOf<String>()
    for (m in WORD_REGEX.findAll(stripped)) {
        val word = m.value
        if (word !in names && splitWordIntoTokens(word, names) == null) {
            unknown.add(word)
        }
    }
    if (unknown.isNotEmpty()) {
        val only = allowedVars.sorted().joinToString(" and ").ifEmpty { "numbers" }
        throw InvalidInputError("Unknown variable: ${unknown.joinToString(", ")}. Use only $only")
    }
}

private fun tokenize(raw: String, allowedVars: Set<String>): List<Token> {
    val text = raw.replace("**", "^")
    val names = mutableSetOf<String>()
    names.addAll(FUNCTIONS)
    names.addAll(CONSTANTS.keys)
    allowedVars.forEach {
        names.add(it)
        names.add(it.uppercase())
    }

    val base = mutableListOf<Token>()
    var i = 0
    while (i < text.length) {
        val ch = text[i]
        when {
            ch.isWhitespace() -> i++
            ch.isDigit() || ch == '.' -> {
                val sciMatch = SCI_NUMBER_REGEX.matchAt(text, i)
                if (sciMatch != null) {
                    base.add(Token(TokType.NUM, sciMatch.value))
                    i = sciMatch.range.last + 1
                } else {
                    val start = i
                    var seenDot = false
                    while (i < text.length && (text[i].isDigit() || (text[i] == '.' && !seenDot))) {
                        if (text[i] == '.') seenDot = true
                        i++
                    }
                    base.add(Token(TokType.NUM, text.substring(start, i)))
                }
            }
            ch.isLetter() -> {
                val start = i
                while (i < text.length && text[i].isLetter()) i++
                val word = text.substring(start, i)
                when {
                    word in FUNCTIONS -> base.add(Token(TokType.IDENT, word))
                    word in CONSTANTS.keys -> base.add(Token(TokType.IDENT, word))
                    word in allowedVars -> base.add(Token(TokType.IDENT, word))
                    word.lowercase() in allowedVars -> base.add(Token(TokType.IDENT, word.lowercase()))
                    else -> {
                        val parts = splitWordIntoTokens(word, names)
                            ?: throw InvalidInputError("Unknown identifier: $word")
                        parts.forEachIndexed { idx, p ->
                            if (idx > 0) base.add(Token(TokType.OP, "*"))
                            val norm = if (p.lowercase() in allowedVars) p.lowercase() else p
                            base.add(Token(TokType.IDENT, norm))
                        }
                    }
                }
            }
            ch == '(' -> { base.add(Token(TokType.LPAREN, "(")); i++ }
            ch == ')' -> { base.add(Token(TokType.RPAREN, ")")); i++ }
            ch == ',' -> { base.add(Token(TokType.COMMA, ",")); i++ }
            ch in "+-*/^" -> { base.add(Token(TokType.OP, ch.toString())); i++ }
            else -> throw InvalidInputError("Unexpected character: '$ch'")
        }
    }

    // Insert implicit multiplication tokens (e.g., 2x, 2(x+1), (x)(y), x sin(x), pi x)
    val result = mutableListOf<Token>()
    for (idx in base.indices) {
        val cur = base[idx]
        if (idx > 0) {
            val prev = base[idx - 1]
            val prevIsValue = prev.type == TokType.NUM ||
                prev.type == TokType.RPAREN ||
                (prev.type == TokType.IDENT && prev.text !in FUNCTIONS)
            val curStartsValue = cur.type == TokType.NUM ||
                cur.type == TokType.IDENT ||
                cur.type == TokType.LPAREN
            if (prevIsValue && curStartsValue) {
                result.add(Token(TokType.OP, "*"))
            }
        }
        result.add(cur)
    }
    return result
}

private class RecursiveParser(private val tokens: List<Token>, private val allowedVars: Set<String>) {
    private var pos = 0

    private fun peek(): Token? = tokens.getOrNull(pos)
    private fun consume(): Token = tokens[pos++]

    fun parse(): Expr {
        if (tokens.isEmpty()) throw InvalidInputError("Enter a function")
        val expr = parseExpr()
        if (pos < tokens.size) {
            throw InvalidInputError("Unexpected token '${tokens[pos].text}'")
        }
        return expr
    }

    private fun parseExpr(): Expr {
        var left = parseTerm()
        while (peek()?.type == TokType.OP && (peek()?.text == "+" || peek()?.text == "-")) {
            val op = consume().text[0]
            val right = parseTerm()
            left = Expr.BinOp(op, left, right)
        }
        return left
    }

    private fun parseTerm(): Expr {
        var left = parseUnary()
        while (peek()?.type == TokType.OP && (peek()?.text == "*" || peek()?.text == "/")) {
            val op = consume().text[0]
            val right = parseUnary()
            left = Expr.BinOp(op, left, right)
        }
        return left
    }

    private fun parseUnary(): Expr {
        val tok = peek()
        if (tok?.type == TokType.OP && tok.text == "+") {
            consume()
            return parseUnary()
        }
        if (tok?.type == TokType.OP && tok.text == "-") {
            consume()
            return Expr.Neg(parseUnary())
        }
        return parsePower()
    }

    private fun parsePower(): Expr {
        val base = parsePrimary()
        if (peek()?.type == TokType.OP && peek()?.text == "^") {
            consume()
            // Right-associative power (matches math convention: 2^3^2 = 2^(3^2), -x^2 = -(x^2))
            val exp = parseUnary()
            return Expr.BinOp('^', base, exp)
        }
        return base
    }

    private fun parsePrimary(): Expr {
        val tok = peek() ?: throw InvalidInputError("Unexpected end of expression")
        return when (tok.type) {
            TokType.NUM -> {
                consume()
                val v = tok.text.toDoubleOrNull()
                    ?: throw InvalidInputError("Invalid number '${tok.text}'")
                Expr.Num(v)
            }
            TokType.IDENT -> {
                consume()
                when {
                    tok.text in FUNCTIONS -> {
                        if (peek()?.type != TokType.LPAREN) {
                            throw InvalidInputError("Function '${tok.text}' must be followed by '('")
                        }
                        consume() // '('
                        val args = mutableListOf<Expr>()
                        if (peek()?.type != TokType.RPAREN) {
                            args.add(parseExpr())
                            while (peek()?.type == TokType.COMMA) {
                                consume()
                                args.add(parseExpr())
                            }
                        }
                        if (peek()?.type != TokType.RPAREN) {
                            throw InvalidInputError("Missing closing ')' for '${tok.text}'")
                        }
                        consume() // ')'
                        Expr.Call(tok.text, args)
                    }
                    tok.text in CONSTANTS.keys -> Expr.Const(tok.text)
                    tok.text in allowedVars -> Expr.Var(tok.text)
                    else -> throw InvalidInputError("Unknown variable: ${tok.text}")
                }
            }
            TokType.LPAREN -> {
                consume()
                val inner = parseExpr()
                if (peek()?.type != TokType.RPAREN) {
                    throw InvalidInputError("Missing closing ')'")
                }
                consume()
                inner
            }
            else -> throw InvalidInputError("Unexpected token '${tok.text}'")
        }
    }
}

object MathParser {
    fun parseToExpr(text: String, allowedVars: Set<String>): Expr {
        val trimmed = text.trim()
        if (trimmed.isEmpty()) throw InvalidInputError("Enter a function")
        checkText(trimmed, allowedVars)
        val tokens = tokenize(trimmed, allowedVars)
        val expr = RecursiveParser(tokens, allowedVars).parse()
        expr.checkPowers()
        val unknown = expr.symbols().filter { it !in allowedVars }
        if (unknown.isNotEmpty()) {
            val only = allowedVars.sorted().joinToString(" and ").ifEmpty { "numbers" }
            throw InvalidInputError("Unknown variable: ${unknown.sorted().joinToString(", ")}. Use only $only")
        }
        return expr
    }

    fun parseFunction(text: String): (Double) -> Double {
        val expr = parseToExpr(text, setOf("x"))
        return { x -> expr.evalXY(x) }
    }

    data class FunctionWithDerivative(
        val f: (Double) -> Double,
        val df: (Double) -> Double,
        val derivativeText: String,
        val functionText: String,
        val derivativeExpr: Expr
    )

    fun parseFunctionAndDerivative(text: String): FunctionWithDerivative {
        val expr = parseToExpr(text, setOf("x"))
        val deriv = expr.differentiate("x").simplify()
        return FunctionWithDerivative(
            f = { x -> expr.evalXY(x) },
            df = { x -> deriv.evalXY(x) },
            derivativeText = deriv.toPrettyString(),
            functionText = expr.toPrettyString(),
            derivativeExpr = deriv
        )
    }

    fun parseFunctionXY(text: String): (Double, Double) -> Double {
        val expr = parseToExpr(text, setOf("x", "y"))
        return { x, y -> expr.evalXY(x, y) }
    }

    fun parseNumber(input: String): Double {
        val shown = input.trim()
        if (shown.isEmpty()) throw InvalidInputError("Enter a number")
        return try {
            val expr = parseToExpr(shown, emptySet())
            val num = expr.eval(emptyMap())
            if (!num.isFinite()) throw InvalidInputError("'$shown' is not a valid number")
            num
        } catch (e: QuadraEngineError) {
            throw InvalidInputError("'$shown' is not a valid number")
        } catch (e: Exception) {
            throw InvalidInputError("'$shown' is not a valid number")
        }
    }
}
