import math
import customtkinter as ctk
from matplotlib.figure import Figure
from matplotlib.backends.backend_tkagg import FigureCanvasTkAgg

BG = "#15181C"


def _safe(f, x):
    """f(x), or nan when it is undefined (ln of negative, tan asymptote...)."""
    try:
        return float(f(x))
    except Exception:
        return math.nan


class PlotWidget(ctk.CTkFrame):
    def __init__(self, master):
        super().__init__(master)
        self.theme = "dark"
        self.fig = Figure(figsize=(6, 4), dpi=100, facecolor=BG)
        self.ax = self.fig.add_subplot(111)
        self.canvas = FigureCanvasTkAgg(self.fig, master=self)
        self.canvas.get_tk_widget().pack(fill="both", expand=True)
        self.clear()

    def set_theme(self, theme):
        self.theme = theme
        global BG
        BG = "#15181C" if theme == "dark" else "#FFFFFF"
        self.fig.set_facecolor(BG)
        self.clear()

    def _style(self):
        ax = self.ax
        text = "#F1F5F9" if self.theme == "dark" else "#17202A"
        grid = "#303640" if self.theme == "dark" else "#E5E7EB"
        ax.set_facecolor(BG)
        ax.tick_params(colors=text)
        for s in ax.spines.values():
            s.set_color(grid)
        ax.grid(True, alpha=0.35, color=grid)
        ax.axhline(0, color=text, lw=0.8, alpha=0.55)

    def _reset(self):
        # fresh axes every time: ax.clear() keeps the old data limits in some
        # matplotlib versions, which left the new plot zoomed out.
        self.fig.clear()
        self.ax = self.fig.add_subplot(111)
        self._style()

    def _finish(self, xlabel, ylabel):
        text = "#F1F5F9" if self.theme == "dark" else "#17202A"
        edge = "#303640" if self.theme == "dark" else "#E5E7EB"
        self.ax.set_xlabel(xlabel, color=text)
        self.ax.set_ylabel(ylabel, color=text)
        legend = self.ax.legend(facecolor=BG, edgecolor=edge)
        if legend:
            for t in legend.get_texts():
                t.set_color(text)
        self.fig.tight_layout()
        self.canvas.draw()

    def clear(self):
        self._reset()
        self.canvas.draw()

    def plot(self, f, markers, root=None, extra_x=()):
        """f: function | markers: x of each iteration | root: final answer."""
        self._reset()

        all_x = list(markers) + list(extra_x) + ([root] if root is not None else [])
        lo, hi = min(all_x), max(all_x)
        pad = max((hi - lo) * 0.5, 0.5)
        lo, hi = lo - pad, hi + pad

        n = 600
        xs = [lo + (hi - lo) * i / (n - 1) for i in range(n)]
        ys = [_safe(f, x) for x in xs]

        # y-limits from the bulk of the curve, so asymptotes don't flatten it
        finite = sorted(y for y in ys if math.isfinite(y))
        if finite:
            y_lo = min(finite[int(0.05 * (len(finite) - 1))], 0)
            y_hi = max(finite[int(0.95 * (len(finite) - 1))], 0)
            span = (y_hi - y_lo) or 1
            y_lo, y_hi = y_lo - 0.3 * span, y_hi + 0.3 * span
            ys = [y if y_lo <= y <= y_hi else math.nan for y in ys]
            self.ax.set_ylim(y_lo, y_hi)

        self.ax.plot(xs, ys, color="#4aa3ff", lw=2, label="f(x)")

        if markers:
            my = [_safe(f, x) for x in markers]
            self.ax.scatter(markers, my, color="orange", zorder=3, label="iterations")
            for i, (x, y) in enumerate(zip(markers[:10], my[:10]), start=1):
                if math.isfinite(y):
                    self.ax.annotate(str(i), (x, y), color="white", fontsize=8,
                                     xytext=(4, 6), textcoords="offset points")

        if root is not None:
            self.ax.scatter([root], [0], color="red", marker="*", s=220,
                            zorder=4, label=f"root ≈ {root:.6f}")

        self._finish("x", "f(x)")

    def plot_interpolation(self, f, xs, ys, x_eval=None, y_eval=None):
        """Polynomial curve + the given points + the evaluated point."""
        self._reset()

        lo, hi = min(xs), max(xs)
        if x_eval is not None:
            lo, hi = min(lo, x_eval), max(hi, x_eval)
        pad = (hi - lo) * 0.15 or 1
        lo, hi = lo - pad, hi + pad

        n = 400
        gx = [lo + (hi - lo) * i / (n - 1) for i in range(n)]
        gy = [_safe(f, x) for x in gx]
        self.ax.plot(gx, gy, color="#4aa3ff", lw=2, label="P(x)")
        self.ax.scatter(xs, ys, color="orange", zorder=3, label="data points")

        y_lo, y_hi = min(ys), max(ys)
        if x_eval is not None and y_eval is not None:
            self.ax.scatter([x_eval], [y_eval], color="red", marker="*", s=220,
                            zorder=4, label=f"P({x_eval:g}) = {y_eval:.6g}")
            y_lo, y_hi = min(y_lo, y_eval), max(y_hi, y_eval)

        # keep the view around the data so a wild polynomial doesn't squash it
        span = (y_hi - y_lo) or 1
        self.ax.set_ylim(y_lo - 0.6 * span, y_hi + 0.6 * span)

        self._finish("x", "y")

    def plot_integral(self, f, a, b, nodes, parts=None):
        """f(x) with the area between a and b shaded, and the nodes the rule used.

        parts: optional list of {"rule", "from", "to"}; each part gets its own colour
        (used when Simpson mixes the 1/3 and 3/8 rules).
        """
        self._reset()

        pad = (b - a) * 0.1
        lo, hi = a - pad, b + pad
        n = 500
        gx = [lo + (hi - lo) * i / (n - 1) for i in range(n)]
        gy = [_safe(f, x) for x in gx]
        self.ax.plot(gx, gy, color="#4aa3ff", lw=2, label="f(x)")

        def shade(p_from, p_to, color, label):
            # include the exact end points so neighbouring areas touch without a gap
            xs = [p_from] + [x for x in gx if p_from < x < p_to] + [p_to]
            self.ax.fill_between(xs, [_safe(f, x) for x in xs], 0,
                                 color=color, alpha=0.30, label=label)

        if parts and len(parts) > 1:
            colors = {"1/3": "#4aa3ff", "3/8": "#ff7f50"}
            for part in parts:
                shade(part["from"], part["to"], colors.get(part["rule"], "#4aa3ff"),
                      f"Simpson {part['rule']}, x from {part['from']:.4g} to {part['to']:.4g}")
        else:
            shade(a, b, "#4aa3ff", f"area, x from {a:g} to {b:g}")

        ny = [_safe(f, x) for x in nodes]
        self.ax.scatter(nodes, ny, color="orange", zorder=3, label="nodes")

        self._finish("x", "f(x)")

    def plot_ode(self, xs, ys, exact=None, method="RK4"):
        """ODE solution points and optional exact solution curve."""
        self._reset()

        if exact is not None:
            lo, hi = min(xs), max(xs)
            n = 300
            gx = [lo + (hi - lo) * i / (n - 1) for i in range(n)]
            gy = [_safe(exact, x) for x in gx]
            self.ax.plot(gx, gy, color="#2563EB", lw=2, label="exact y(x)")

        self.ax.plot(xs, ys, color="#F59E0B", marker="o", lw=1.5, ms=5, label=method)
        self._finish("x", "y")
