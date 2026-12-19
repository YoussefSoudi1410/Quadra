package com.quadra.numerical.engine

enum class MethodCategory(val label: String, val shortLabel: String) {
    ROOT_FINDING("Root Finding", "Roots"),
    INTEGRATION("Numerical Integration", "Integrals"),
    INTERPOLATION("Interpolation", "Interp"),
    ODE("Differential Equations", "ODEs")
}

enum class MethodId {
    BISECTION,
    NEWTON_RAPHSON,
    SECANT,
    FIXED_POINT,
    TRAPEZOIDAL,
    SIMPSON_13,
    SIMPSON_38,
    SIMPSON,
    SIMPSON_REPORT,
    LAGRANGE,
    NEWTON_DIVIDED,
    EULER,
    MODIFIED_EULER,
    RUNGE_KUTTA4
}

enum class ColumnFormat { INT, NUMBER, SCIENTIFIC, TEXT }

data class TableColumn(
    val key: String,
    val label: String,
    val format: ColumnFormat
)

data class XYPointInput(val x: String, val y: String)

data class MethodPreset(
    val label: String,
    val params: Map<String, String>,
    val points: List<XYPointInput> = emptyList()
)

data class MethodDefinition(
    val id: MethodId,
    val name: String,
    val shortName: String,
    val category: MethodCategory,
    val description: String,
    val formula: String,
    val convergence: String,
    val steps: List<String>,
    val columns: List<TableColumn>,
    val defaultParams: Map<String, String>,
    val defaultPoints: List<XYPointInput> = emptyList(),
    val presets: List<MethodPreset> = emptyList()
)

object MethodRegistry {
    val all: List<MethodDefinition> = listOf(
        // ===================== ROOT FINDING =====================
        MethodDefinition(
            id = MethodId.BISECTION,
            name = "Bisection Method",
            shortName = "Bisection",
            category = MethodCategory.ROOT_FINDING,
            description = "Bracketing method that halves [a, b] where f(a) and f(b) have opposite signs.",
            formula = "c = (a + b) / 2,   eₙ = |cₙ − cₙ₋₁|",
            convergence = "Guaranteed linear convergence (rate 1/2) when f(a)·f(b) < 0.",
            steps = listOf(
                "Verify a < b and f(a)·f(b) ≤ 0.",
                "Compute midpoint c = (a + b) / 2 and evaluate f(c).",
                "Stop if f(c) = 0 or |cₙ − cₙ₋₁| < tol.",
                "Replace b = c if f(a)·f(c) < 0, else replace a = c."
            ),
            columns = listOf(
                TableColumn("n", "Iter", ColumnFormat.INT),
                TableColumn("a", "a", ColumnFormat.NUMBER),
                TableColumn("b", "b", ColumnFormat.NUMBER),
                TableColumn("c", "c", ColumnFormat.NUMBER),
                TableColumn("f(c)", "f(c)", ColumnFormat.SCIENTIFIC),
                TableColumn("error", "Error", ColumnFormat.SCIENTIFIC)
            ),
            defaultParams = mapOf("expr" to "x^3 - x - 2", "a" to "1", "b" to "2", "tol" to "1e-6", "maxIter" to "100"),
            presets = listOf(
                MethodPreset("x³ − x − 2", mapOf("expr" to "x^3 - x - 2", "a" to "1", "b" to "2", "tol" to "1e-6", "maxIter" to "100")),
                MethodPreset("cos(x) − x", mapOf("expr" to "cos(x) - x", "a" to "0", "b" to "1", "tol" to "1e-6", "maxIter" to "100")),
                MethodPreset("e⁻ˣ − x", mapOf("expr" to "exp(-x) - x", "a" to "0", "b" to "1", "tol" to "1e-6", "maxIter" to "100"))
            )
        ),
        MethodDefinition(
            id = MethodId.NEWTON_RAPHSON,
            name = "Newton-Raphson Method",
            shortName = "Newton-Raphson",
            category = MethodCategory.ROOT_FINDING,
            description = "Open method using tangent lines with automatic exact symbolic differentiation.",
            formula = "xₙ₊₁ = xₙ − f(xₙ) / f′(xₙ)",
            convergence = "Quadratic convergence near simple roots when f′(r) ≠ 0.",
            steps = listOf(
                "Compute exact symbolic derivative f′(x) automatically.",
                "Evaluate f(xₙ) and f′(xₙ); abort if f′(xₙ) = 0.",
                "Update xₙ₊₁ = xₙ − f(xₙ) / f′(xₙ).",
                "Repeat until |xₙ₊₁ − xₙ| < tol."
            ),
            columns = listOf(
                TableColumn("n", "Iter", ColumnFormat.INT),
                TableColumn("x", "xₙ", ColumnFormat.NUMBER),
                TableColumn("f(x)", "f(xₙ)", ColumnFormat.SCIENTIFIC),
                TableColumn("f'(x)", "f′(xₙ)", ColumnFormat.NUMBER),
                TableColumn("x_new", "xₙ₊₁", ColumnFormat.NUMBER),
                TableColumn("error", "Error", ColumnFormat.SCIENTIFIC)
            ),
            defaultParams = mapOf("expr" to "x^3 - x - 2", "x0" to "1.5", "tol" to "1e-6", "maxIter" to "100"),
            presets = listOf(
                MethodPreset("x³ − x − 2", mapOf("expr" to "x^3 - x - 2", "x0" to "1.5", "tol" to "1e-6", "maxIter" to "100")),
                MethodPreset("cos(x) − x", mapOf("expr" to "cos(x) - x", "x0" to "0.5", "tol" to "1e-8", "maxIter" to "100")),
                MethodPreset("x·ln(x) − 1", mapOf("expr" to "x*ln(x) - 1", "x0" to "2", "tol" to "1e-7", "maxIter" to "100"))
            )
        ),
        MethodDefinition(
            id = MethodId.SECANT,
            name = "Secant Method",
            shortName = "Secant",
            category = MethodCategory.ROOT_FINDING,
            description = "Derivative-free open method projecting the chord through two recent points.",
            formula = "xₙ₊₁ = xₙ − f(xₙ)·(xₙ − xₙ₋₁) / (f(xₙ) − f(xₙ₋₁))",
            convergence = "Superlinear convergence (order φ ≈ 1.618) near simple roots.",
            steps = listOf(
                "Start with two guesses x₀ and x₁.",
                "Evaluate f(x₀) and f(x₁); abort if f(x₁) = f(x₀).",
                "Compute x₂ from the secant intercept.",
                "Shift (x₀, x₁) ← (x₁, x₂) until |x₂ − x₁| < tol."
            ),
            columns = listOf(
                TableColumn("n", "Iter", ColumnFormat.INT),
                TableColumn("x0", "xₙ₋₁", ColumnFormat.NUMBER),
                TableColumn("x1", "xₙ", ColumnFormat.NUMBER),
                TableColumn("f(x0)", "f(xₙ₋₁)", ColumnFormat.SCIENTIFIC),
                TableColumn("f(x1)", "f(xₙ)", ColumnFormat.SCIENTIFIC),
                TableColumn("x2", "xₙ₊₁", ColumnFormat.NUMBER),
                TableColumn("error", "Error", ColumnFormat.SCIENTIFIC)
            ),
            defaultParams = mapOf("expr" to "x^3 - x - 2", "x0" to "1", "x1" to "2", "tol" to "1e-6", "maxIter" to "100"),
            presets = listOf(
                MethodPreset("x³ − x − 2", mapOf("expr" to "x^3 - x - 2", "x0" to "1", "x1" to "2", "tol" to "1e-6", "maxIter" to "100")),
                MethodPreset("eˣ − 3x", mapOf("expr" to "exp(x) - 3*x", "x0" to "0", "x1" to "1", "tol" to "1e-6", "maxIter" to "100")),
                MethodPreset("sin(x) − x/2", mapOf("expr" to "sin(x) - x/2", "x0" to "1.5", "x1" to "2.2", "tol" to "1e-6", "maxIter" to "100"))
            )
        ),
        MethodDefinition(
            id = MethodId.FIXED_POINT,
            name = "Fixed-Point Iteration",
            shortName = "Fixed-Point",
            category = MethodCategory.ROOT_FINDING,
            description = "Solves x = g(x) by repeated substitution with automatic |g′(x₀)| < 1 contraction check.",
            formula = "xₙ₊₁ = g(xₙ),   |g′(x₀)| < 1",
            convergence = "Locally linear convergence when |g′(x)| < 1 near the fixed point.",
            steps = listOf(
                "Compute symbolic g′(x₀) to warn if |g′(x₀)| ≥ 1.",
                "Iterate xₙ₊₁ = g(xₙ) and compute |xₙ₊₁ − xₙ|.",
                "Abort if |xₙ₊₁| exceeds divergence limit 10¹²."
            ),
            columns = listOf(
                TableColumn("n", "Iter", ColumnFormat.INT),
                TableColumn("x", "xₙ", ColumnFormat.NUMBER),
                TableColumn("g(x)", "g(xₙ)", ColumnFormat.NUMBER),
                TableColumn("error", "Error", ColumnFormat.SCIENTIFIC)
            ),
            defaultParams = mapOf("expr" to "(x + 2)^(1/3)", "x0" to "1.5", "tol" to "1e-6", "maxIter" to "100"),
            presets = listOf(
                MethodPreset("(x + 2)^(1/3)", mapOf("expr" to "(x + 2)^(1/3)", "x0" to "1.5", "tol" to "1e-6", "maxIter" to "100")),
                MethodPreset("cos(x)", mapOf("expr" to "cos(x)", "x0" to "0.5", "tol" to "1e-6", "maxIter" to "100")),
                MethodPreset("exp(−x)", mapOf("expr" to "exp(-x)", "x0" to "0.5", "tol" to "1e-6", "maxIter" to "100"))
            )
        ),

        // ===================== INTEGRATION =====================
        MethodDefinition(
            id = MethodId.TRAPEZOIDAL,
            name = "Trapezoidal Rule",
            shortName = "Trapezoidal",
            category = MethodCategory.INTEGRATION,
            description = "Composite quadrature approximating [a, b] with n equal trapezoid strips using Neumaier summation.",
            formula = "I ≈ (h/2)·[f(x₀) + 2∑f(xᵢ) + f(xₙ)],   h = (b−a)/n",
            convergence = "Global error O(h²). Works for any positive integer n ≥ 1.",
            steps = listOf(
                "Compute h = (b − a) / n and nodes xᵢ = a + i·h.",
                "Weights: 1 at endpoints, 2 at interior nodes.",
                "Sum with Neumaier compensation and multiply by h/2."
            ),
            columns = listOf(
                TableColumn("i", "i", ColumnFormat.INT),
                TableColumn("x", "xᵢ", ColumnFormat.NUMBER),
                TableColumn("f(x)", "f(xᵢ)", ColumnFormat.NUMBER),
                TableColumn("coeff", "Coeff", ColumnFormat.INT),
                TableColumn("term", "Coeff·f(xᵢ)", ColumnFormat.NUMBER)
            ),
            defaultParams = mapOf("expr" to "sin(x)", "a" to "0", "b" to "pi", "n" to "8"),
            presets = listOf(
                MethodPreset("sin(x) [0, π]", mapOf("expr" to "sin(x)", "a" to "0", "b" to "pi", "n" to "8")),
                MethodPreset("exp(−x²) [0, 2]", mapOf("expr" to "exp(-x^2)", "a" to "0", "b" to "2", "n" to "10")),
                MethodPreset("1/(1+x²) [0, 1]", mapOf("expr" to "1 / (1 + x^2)", "a" to "0", "b" to "1", "n" to "6"))
            )
        ),
        MethodDefinition(
            id = MethodId.SIMPSON_13,
            name = "Simpson's 1/3 Rule",
            shortName = "Simpson 1/3",
            category = MethodCategory.INTEGRATION,
            description = "Composite parabolic quadrature fitting quadratics through every pair of intervals (requires even n).",
            formula = "I ≈ (h/3)·[f₀ + 4∑odd fᵢ + 2∑even fᵢ + fₙ]",
            convergence = "Fourth-order error O(h⁴). Exact for polynomials up to degree 3.",
            steps = listOf(
                "Validate a < b and n is even.",
                "Weights: 1, 4, 2, 4, …, 4, 1.",
                "Multiply compensated sum by h/3."
            ),
            columns = listOf(
                TableColumn("i", "i", ColumnFormat.INT),
                TableColumn("x", "xᵢ", ColumnFormat.NUMBER),
                TableColumn("f(x)", "f(xᵢ)", ColumnFormat.NUMBER),
                TableColumn("coeff", "Coeff", ColumnFormat.INT),
                TableColumn("term", "Coeff·f(xᵢ)", ColumnFormat.NUMBER)
            ),
            defaultParams = mapOf("expr" to "1 / (1 + x^2)", "a" to "0", "b" to "1", "n" to "6"),
            presets = listOf(
                MethodPreset("1/(1+x²) [0, 1]", mapOf("expr" to "1 / (1 + x^2)", "a" to "0", "b" to "1", "n" to "6")),
                MethodPreset("sin(x) [0, π]", mapOf("expr" to "sin(x)", "a" to "0", "b" to "pi", "n" to "8")),
                MethodPreset("x³ + 2x [0, 4]", mapOf("expr" to "x^3 + 2*x", "a" to "0", "b" to "4", "n" to "4"))
            )
        ),
        MethodDefinition(
            id = MethodId.SIMPSON_38,
            name = "Simpson's 3/8 Rule",
            shortName = "Simpson 3/8",
            category = MethodCategory.INTEGRATION,
            description = "Composite cubic quadrature fitting cubics across every 3 sub-intervals (requires n divisible by 3).",
            formula = "I ≈ (3h/8)·[f₀ + 3f₁ + 3f₂ + 2f₃ + … + fₙ]",
            convergence = "Fourth-order error O(h⁴). Exact for polynomials up to degree 3.",
            steps = listOf(
                "Validate a < b and n mod 3 = 0.",
                "Weights: 1, 3, 3, 2, 3, 3, 2, …, 1.",
                "Multiply compensated sum by 3h/8."
            ),
            columns = listOf(
                TableColumn("i", "i", ColumnFormat.INT),
                TableColumn("x", "xᵢ", ColumnFormat.NUMBER),
                TableColumn("f(x)", "f(xᵢ)", ColumnFormat.NUMBER),
                TableColumn("coeff", "Coeff", ColumnFormat.INT),
                TableColumn("term", "Coeff·f(xᵢ)", ColumnFormat.NUMBER)
            ),
            defaultParams = mapOf("expr" to "1 / (1 + x^2)", "a" to "0", "b" to "1", "n" to "6"),
            presets = listOf(
                MethodPreset("1/(1+x²) [0, 1]", mapOf("expr" to "1 / (1 + x^2)", "a" to "0", "b" to "1", "n" to "6")),
                MethodPreset("exp(x) [0, 3]", mapOf("expr" to "exp(x)", "a" to "0", "b" to "3", "n" to "9"))
            )
        ),
        MethodDefinition(
            id = MethodId.SIMPSON,
            name = "Simpson's Rule (Auto)",
            shortName = "Simpson Auto",
            category = MethodCategory.INTEGRATION,
            description = "Auto-selects 1/3 (even n), 3/8 (multiple of 3), or combined 1/3 + 3/8 split for any n ≥ 2.",
            formula = "2|n → 1/3,   3|n → 3/8,   else (n−3)·1/3 + 3·3/8",
            convergence = "Fourth-order error O(h⁴) across every integer n ≥ 2.",
            steps = listOf(
                "Validate n ≥ 2 and check divisibility by 2 and 3.",
                "Apply 1/3, 3/8, or split at m = a + (n − 3)h."
            ),
            columns = listOf(
                TableColumn("rule", "Rule", ColumnFormat.TEXT),
                TableColumn("i", "i", ColumnFormat.INT),
                TableColumn("x", "xᵢ", ColumnFormat.NUMBER),
                TableColumn("f(x)", "f(xᵢ)", ColumnFormat.NUMBER),
                TableColumn("coeff", "Coeff", ColumnFormat.INT),
                TableColumn("term", "Coeff·f(xᵢ)", ColumnFormat.NUMBER)
            ),
            defaultParams = mapOf("expr" to "sin(x)", "a" to "0", "b" to "pi", "n" to "5"),
            presets = listOf(
                MethodPreset("Mixed n=5", mapOf("expr" to "sin(x)", "a" to "0", "b" to "pi", "n" to "5")),
                MethodPreset("3/8 n=9", mapOf("expr" to "exp(-x^2)", "a" to "0", "b" to "2", "n" to "9")),
                MethodPreset("1/3 n=8", mapOf("expr" to "x^2", "a" to "0", "b" to "4", "n" to "8"))
            )
        ),
        MethodDefinition(
            id = MethodId.SIMPSON_REPORT,
            name = "Simpson Diagnostic Report",
            shortName = "Simpson Report",
            category = MethodCategory.INTEGRATION,
            description = "Compares Simpson 1/3 and 3/8 eligibility for n with clear verdicts and every valid integral.",
            formula = "Compare I₁/₃ vs I₃/₈ + applicability verdicts",
            convergence = "Fourth-order error O(h⁴) for every applicable rule.",
            steps = listOf(
                "Evaluate eligibility of Simpson 1/3 and Simpson 3/8.",
                "Compute every applicable rule or execute the mixed split."
            ),
            columns = listOf(
                TableColumn("rule", "Rule", ColumnFormat.TEXT),
                TableColumn("i", "i", ColumnFormat.INT),
                TableColumn("x", "xᵢ", ColumnFormat.NUMBER),
                TableColumn("f(x)", "f(xᵢ)", ColumnFormat.NUMBER),
                TableColumn("coeff", "Coeff", ColumnFormat.INT),
                TableColumn("term", "Coeff·f(xᵢ)", ColumnFormat.NUMBER)
            ),
            defaultParams = mapOf("expr" to "1 / (1 + x^2)", "a" to "0", "b" to "1", "n" to "6"),
            presets = listOf(
                MethodPreset("Both n=6", mapOf("expr" to "1 / (1 + x^2)", "a" to "0", "b" to "1", "n" to "6")),
                MethodPreset("Split n=5", mapOf("expr" to "sin(x)", "a" to "0", "b" to "pi", "n" to "5")),
                MethodPreset("3/8 n=9", mapOf("expr" to "exp(x)", "a" to "0", "b" to "1", "n" to "9"))
            )
        ),

        // ===================== INTERPOLATION =====================
        MethodDefinition(
            id = MethodId.LAGRANGE,
            name = "Lagrange Interpolation",
            shortName = "Lagrange",
            category = MethodCategory.INTERPOLATION,
            description = "Builds the unique degree (n−1) polynomial through n distinct points using Lagrange basis polynomials.",
            formula = "P(x) = ∑ yᵢ·Lᵢ(x),   Lᵢ(x) = ∏(x − xⱼ)/(xᵢ − xⱼ)",
            convergence = "Exact at all distinct data nodes (xᵢ, yᵢ).",
            steps = listOf(
                "Validate ≥ 2 points and distinct x values.",
                "Construct basis polynomials Lᵢ(x).",
                "Expand P(x) and evaluate at optional x_eval."
            ),
            columns = listOf(
                TableColumn("i", "i", ColumnFormat.INT),
                TableColumn("xi", "xᵢ", ColumnFormat.NUMBER),
                TableColumn("yi", "yᵢ", ColumnFormat.NUMBER),
                TableColumn("L_i(x)", "Lᵢ(x)", ColumnFormat.TEXT),
                TableColumn("L_i(x_eval)", "Lᵢ(xₑ)", ColumnFormat.NUMBER),
                TableColumn("yi*L_i", "yᵢ·Lᵢ", ColumnFormat.NUMBER)
            ),
            defaultParams = mapOf("xEval" to "2.5"),
            defaultPoints = listOf(
                XYPointInput("0", "1"),
                XYPointInput("1", "3"),
                XYPointInput("2", "2"),
                XYPointInput("4", "5")
            ),
            presets = listOf(
                MethodPreset("4-point curve", mapOf("xEval" to "2.5"), listOf(XYPointInput("0", "1"), XYPointInput("1", "3"), XYPointInput("2", "2"), XYPointInput("4", "5"))),
                MethodPreset("y = x² + 1", mapOf("xEval" to "1.5"), listOf(XYPointInput("-1", "2"), XYPointInput("0", "1"), XYPointInput("2", "5")))
            )
        ),
        MethodDefinition(
            id = MethodId.NEWTON_DIVIDED,
            name = "Newton Divided Differences",
            shortName = "Newton Divided",
            category = MethodCategory.INTERPOLATION,
            description = "Builds the unique interpolating polynomial incrementally via triangular divided-difference table.",
            formula = "P(x) = a₀ + a₁(x−x₀) + a₂(x−x₀)(x−x₁) + …",
            convergence = "Identical unique polynomial as Lagrange, evaluated via nested Horner form.",
            steps = listOf(
                "Populate column 0 with y values.",
                "Compute order k divided differences.",
                "Read top diagonal coefficients and evaluate via Horner nesting."
            ),
            columns = listOf(
                TableColumn("i", "i", ColumnFormat.INT),
                TableColumn("x", "xᵢ", ColumnFormat.NUMBER),
                TableColumn("f[x]", "f[xᵢ]", ColumnFormat.NUMBER)
            ),
            defaultParams = mapOf("xEval" to "2.5"),
            defaultPoints = listOf(
                XYPointInput("0", "1"),
                XYPointInput("1", "3"),
                XYPointInput("2", "2"),
                XYPointInput("4", "5")
            ),
            presets = listOf(
                MethodPreset("4-point table", mapOf("xEval" to "2.5"), listOf(XYPointInput("0", "1"), XYPointInput("1", "3"), XYPointInput("2", "2"), XYPointInput("4", "5"))),
                MethodPreset("ln(x) table", mapOf("xEval" to "2"), listOf(XYPointInput("1", "0"), XYPointInput("4", "1.386294"), XYPointInput("6", "1.791759")))
            )
        ),

        // ===================== ODE SOLVERS =====================
        MethodDefinition(
            id = MethodId.EULER,
            name = "Euler's Method",
            shortName = "Euler",
            category = MethodCategory.ODE,
            description = "First-order explicit IVP solver stepping along the local tangent slope f(x, y).",
            formula = "yₙ₊₁ = yₙ + h·f(xₙ, yₙ)",
            convergence = "Global error O(h). Halving h approximately halves final error.",
            steps = listOf(
                "Validate h > 0, x_end > x₀, and whole step count n.",
                "Compute slope s = f(xᵢ, yᵢ).",
                "Advance yᵢ₊₁ = yᵢ + h·s."
            ),
            columns = listOf(
                TableColumn("i", "Step", ColumnFormat.INT),
                TableColumn("x", "xᵢ", ColumnFormat.NUMBER),
                TableColumn("y", "yᵢ", ColumnFormat.NUMBER),
                TableColumn("f(x,y)", "f(x,y)", ColumnFormat.NUMBER),
                TableColumn("y_next", "yᵢ₊₁", ColumnFormat.NUMBER),
                TableColumn("exact", "Exact", ColumnFormat.NUMBER),
                TableColumn("error", "Error", ColumnFormat.SCIENTIFIC)
            ),
            defaultParams = mapOf("expr" to "x + y", "x0" to "0", "y0" to "1", "h" to "0.2", "xEnd" to "1", "exactExpr" to "2*exp(x) - x - 1"),
            presets = listOf(
                MethodPreset("y' = x + y", mapOf("expr" to "x + y", "x0" to "0", "y0" to "1", "h" to "0.2", "xEnd" to "1", "exactExpr" to "2*exp(x) - x - 1")),
                MethodPreset("y' = y", mapOf("expr" to "y", "x0" to "0", "y0" to "1", "h" to "0.1", "xEnd" to "1", "exactExpr" to "exp(x)")),
                MethodPreset("Logistic", mapOf("expr" to "y * (1 - y)", "x0" to "0", "y0" to "0.2", "h" to "0.2", "xEnd" to "2", "exactExpr" to ""))
            )
        ),
        MethodDefinition(
            id = MethodId.MODIFIED_EULER,
            name = "Modified Euler (Heun)",
            shortName = "Modified Euler",
            category = MethodCategory.ODE,
            description = "Second-order predictor-corrector averaging initial and predicted endpoint slopes.",
            formula = "k₁ = f(xₙ,yₙ),  ỹ = yₙ+hk₁,  k₂ = f(xₙ₊₁,ỹ),  yₙ₊₁ = yₙ + (h/2)(k₁+k₂)",
            convergence = "Global error O(h²). Halving h cuts error roughly 4×.",
            steps = listOf(
                "Compute initial slope k₁ = f(xᵢ, yᵢ).",
                "Predict ỹ = yᵢ + h·k₁ and slope k₂ = f(xᵢ₊₁, ỹ).",
                "Update yᵢ₊₁ = yᵢ + (h/2)(k₁ + k₂)."
            ),
            columns = listOf(
                TableColumn("i", "Step", ColumnFormat.INT),
                TableColumn("x", "xᵢ", ColumnFormat.NUMBER),
                TableColumn("y", "yᵢ", ColumnFormat.NUMBER),
                TableColumn("k1", "k₁", ColumnFormat.NUMBER),
                TableColumn("y_predict", "ỹ", ColumnFormat.NUMBER),
                TableColumn("k2", "k₂", ColumnFormat.NUMBER),
                TableColumn("y_next", "yᵢ₊₁", ColumnFormat.NUMBER),
                TableColumn("exact", "Exact", ColumnFormat.NUMBER),
                TableColumn("error", "Error", ColumnFormat.SCIENTIFIC)
            ),
            defaultParams = mapOf("expr" to "x + y", "x0" to "0", "y0" to "1", "h" to "0.2", "xEnd" to "1", "exactExpr" to "2*exp(x) - x - 1"),
            presets = listOf(
                MethodPreset("y' = x + y", mapOf("expr" to "x + y", "x0" to "0", "y0" to "1", "h" to "0.2", "xEnd" to "1", "exactExpr" to "2*exp(x) - x - 1")),
                MethodPreset("cos(x) − y", mapOf("expr" to "cos(x) - y", "x0" to "0", "y0" to "0", "h" to "0.25", "xEnd" to "2", "exactExpr" to ""))
            )
        ),
        MethodDefinition(
            id = MethodId.RUNGE_KUTTA4,
            name = "Runge-Kutta 4th Order (RK4)",
            shortName = "RK4",
            category = MethodCategory.ODE,
            description = "Classic 4th-order weighted-slope solver balancing speed and high precision.",
            formula = "yₙ₊₁ = yₙ + (h/6)·(k₁ + 2k₂ + 2k₃ + k₄)",
            convergence = "Global error O(h⁴). Halving h cuts error roughly 16×.",
            steps = listOf(
                "Evaluate k₁ at start, k₂ and k₃ at midpoint x + h/2, k₄ at x + h.",
                "Update yᵢ₊₁ = yᵢ + (h/6)(k₁ + 2k₂ + 2k₃ + k₄)."
            ),
            columns = listOf(
                TableColumn("i", "Step", ColumnFormat.INT),
                TableColumn("x", "xᵢ", ColumnFormat.NUMBER),
                TableColumn("y", "yᵢ", ColumnFormat.NUMBER),
                TableColumn("k1", "k₁", ColumnFormat.NUMBER),
                TableColumn("k2", "k₂", ColumnFormat.NUMBER),
                TableColumn("k3", "k₃", ColumnFormat.NUMBER),
                TableColumn("k4", "k₄", ColumnFormat.NUMBER),
                TableColumn("y_next", "yᵢ₊₁", ColumnFormat.NUMBER),
                TableColumn("exact", "Exact", ColumnFormat.NUMBER),
                TableColumn("error", "Error", ColumnFormat.SCIENTIFIC)
            ),
            defaultParams = mapOf("expr" to "x + y", "x0" to "0", "y0" to "1", "h" to "0.2", "xEnd" to "1", "exactExpr" to "2*exp(x) - x - 1"),
            presets = listOf(
                MethodPreset("y' = x + y", mapOf("expr" to "x + y", "x0" to "0", "y0" to "1", "h" to "0.2", "xEnd" to "1", "exactExpr" to "2*exp(x) - x - 1")),
                MethodPreset("y' = y", mapOf("expr" to "y", "x0" to "0", "y0" to "1", "h" to "0.25", "xEnd" to "1", "exactExpr" to "exp(x)")),
                MethodPreset("y² − x", mapOf("expr" to "y^2 - x", "x0" to "0", "y0" to "0.5", "h" to "0.1", "xEnd" to "1", "exactExpr" to ""))
            )
        )
    )

    private val byId = all.associateBy { it.id }

    fun get(id: MethodId): MethodDefinition = byId.getValue(id)

    fun byCategory(category: MethodCategory): List<MethodDefinition> =
        all.filter { it.category == category }
}
