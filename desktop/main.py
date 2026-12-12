import re
import sys
import json
import csv
import time
from pathlib import Path
from tkinter import ttk, filedialog

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import customtkinter as ctk
import sympy as sp

from engine.core.parser import parse_function, parse_function_and_derivative, parse_function_xy
from engine.root_finding.bisection import bisection
from engine.root_finding.newton_raphson import newton_raphson
from engine.root_finding.secant import secant
from engine.root_finding.fixed_point import fixed_point
from engine.interpolation.newton_divided import newton_divided
from engine.interpolation.lagrange import lagrange
from engine.integration.trapezoidal import trapezoidal
from engine.integration.simpson import simpson_report
from engine.ode.runge_kutta4 import runge_kutta4
from engine.ode.euler import euler
from engine.ode.modified_euler import modified_euler
from desktop.widgets.plot_widget import PlotWidget
from desktop.widgets.math_symbol_board import MathSymbolBoard

# --- Theme system -----------------------------------------------------------
THEMES = {
    "dark": {
        "bg": "#121417", "panel": "#1A1D23", "card": "#20242B",
        "border": "#303640", "text": "#F1F5F9", "muted": "#94A3B8",
        "input": "#171A1F", "table": "#1A1D23", "table_alt": "#20242B",
        "plot": "#15181C", "success": "#34D399", "warning": "#F59E0B",
        "error": "#FB7185", "primary": "#0F909E",
    },
    "light": {
        "bg": "#F6F8FA", "panel": "#FFFFFF", "card": "#FFFFFF",
        "border": "#E5E7EB", "text": "#17202A", "muted": "#64748B",
        "input": "#F8FAFC", "table": "#FFFFFF", "table_alt": "#F8FAFC",
        "plot": "#FFFFFF", "success": "#059669", "warning": "#D97706",
        "error": "#DC2626", "primary": "#2563EB",
    },
}

settings_path = Path.home() / ".quadra_settings.json"


def load_theme():
    try:
        return json.loads(settings_path.read_text()).get("theme", "dark")
    except Exception:
        return "dark"


current_theme = load_theme()
ctk.set_appearance_mode(current_theme)
T = THEMES[current_theme]

# params: (label, default[, width])
METHODS = {
    "Bisection": {
        "func_label": "f(x)", "func": "x**3 - x - 2",
        "params": [("a", "1"), ("b", "2")],
        "cols": ("n", "a", "b", "c", "f(c)", "error"),
    },
    "Newton-Raphson": {
        "func_label": "f(x)", "func": "x**3 - x - 2",
        "params": [("x0", "1.5")],
        "cols": ("n", "x", "f(x)", "f'(x)", "x_new", "error"),
    },
    "Secant": {
        "func_label": "f(x)", "func": "x**3 - x - 2",
        "params": [("x0", "1"), ("x1", "2")],
        "cols": ("n", "x0", "x1", "f(x0)", "f(x1)", "x2", "error"),
    },
    "Fixed Point": {
        "func_label": "g(x)", "func": "(x + 2)**(1/3)",
        "params": [("x0", "1.5")],
        "cols": ("n", "x", "g(x)", "error"),
        "iter_field": True,
    },
    "Newton Divided Difference": {
        "kind": "interp",
        "params": [("x values", "0, 1, 2, 4", 190),
                   ("y values", "1, 1, 2, 5", 190),
                   ("evaluate at x", "3", 110)],
    },
    "Lagrange": {
        "kind": "interp",
        "params": [("x values", "0, 1, 2, 4", 190),
                   ("y values", "1, 1, 2, 5", 190),
                   ("evaluate at x", "3", 110)],
    },
    "Simpson": {
        "kind": "integral", "solver": simpson_report,
        "func_label": "f(x)", "func": "sin(x)",
        "params": [("a", "0"), ("b", "pi"), ("n", "5")],
        "cols": ("rule", "i", "x", "f(x)", "coeff", "term"),
    },
    "Trapezoidal": {
        "kind": "integral", "solver": trapezoidal,
        "func_label": "f(x)", "func": "sin(x)",
        "params": [("a", "0"), ("b", "pi"), ("n", "4")],
        "cols": ("i", "x", "f(x)", "coeff", "term"),
    },
    "Runge-Kutta 4": {
        "kind": "ode",
        "func_label": "f(x, y)   (y' = f)", "func": "x + y",
        "params": [("x0", "0"), ("y0", "1"), ("h", "0.1"), ("x end", "0.5"),
                   ("exact y(x) (optional)", "2*exp(x) - x - 1", 190)],
    },
    "Euler": {
        "kind": "ode",
        "func_label": "f(x, y)   (y' = f)", "func": "x + y",
        "params": [("x0", "0"), ("y0", "1"), ("h", "0.1"), ("x end", "0.5"),
                   ("exact y(x) (optional)", "2*exp(x) - x - 1", 190)],
    },
    "Modified Euler": {
        "kind": "ode",
        "func_label": "f(x, y)   (y' = f)", "func": "x + y",
        "params": [("x0", "0"), ("y0", "1"), ("h", "0.1"), ("x end", "0.5"),
                   ("exact y(x) (optional)", "2*exp(x) - x - 1", 190)],
    },
}


def to_number(text):
    return float(sp.sympify(text.replace("^", "**")))


def parse_list(text):
    parts = [p for p in re.split(r"[,;\s]+", text.strip()) if p]
    if not parts:
        raise ValueError("Enter the values separated by commas")
    return [to_number(p) for p in parts]


def fmt(v):
    if v is None:
        return "-"
    return f"{v:.8f}" if isinstance(v, float) else str(v)


def fmt_g(v):
    if v is None:
        return "-"
    return f"{v:.8g}" if isinstance(v, (int, float)) else str(v)


app = ctk.CTk()
app.title("Quadra")
app.geometry("1280x820")
app.minsize(980, 650)
app.configure(fg_color=T["bg"])

# Windows titlebar/taskbar icon (source run and PyInstaller bundle).
def bundled_asset(relative_path):
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        return str(Path(sys._MEIPASS) / relative_path)
    return str(Path(__file__).resolve().parent.parent / relative_path)

icon_path = bundled_asset("assets/quadra.ico")
try:
    app.iconbitmap(icon_path)
except Exception:
    pass

method_var = ctk.StringVar(value="Bisection")
param_entries = {}


def make_field(parent, label, default, width=110):
    box = ctk.CTkFrame(parent, fg_color="transparent")
    box.pack(side="top", fill="x", padx=4, pady=(0, 10))
    ctk.CTkLabel(box, text=label, text_color=T["muted"], anchor="w").pack(fill="x")
    e = ctk.CTkEntry(box, width=width, height=38,
                     fg_color=T["input"], border_color=T["border"],
                     text_color=T["text"], placeholder_text=f"Enter {label}")
    e.insert(0, default)
    e.pack(fill="x", pady=(4, 0))
    e.bind("<Return>", lambda _event: solve())
    e.bind("<KeyRelease>", lambda _event: update_solve_state())
    return e


def set_table_columns(cols, width=110, wide=None):
    table.delete(*table.get_children())
    table["columns"] = list(cols)
    for c in cols:
        table.heading(c, text=c)
        table.column(c, width=(wide if wide and c == "L_i(x)" else width), anchor="center")


def on_method_change(*_):
    m = METHODS[method_var.get()]
    kind = m.get("kind", "root")
    needs_func = kind != "interp"
    needs_tol = kind == "root"

    # show only the input areas this method needs, always in the same order
    for box in (f_box, params_frame, tol_box, iter_box):
        box.pack_forget()
    if needs_func:
        f_label.configure(text=m["func_label"])
        f_entry.delete(0, "end")
        f_entry.insert(0, m["func"])
        f_box.pack(fill="x", padx=18)
    params_frame.pack(fill="x", padx=18)
    if needs_tol:
        tol_box.pack(fill="x", padx=18)
    if m.get("iter_field"):
        iter_entry.delete(0, "end")
        iter_box.pack(fill="x", padx=18)

    for w in params_frame.winfo_children():
        w.destroy()
    param_entries.clear()
    for p in m["params"]:
        param_entries[p[0]] = make_field(params_frame, p[0], p[1], *p[2:])

    set_table_columns(m["cols"] if "cols" in m else ())
    plot.clear()
    result_label.configure(text="")
    if "update_summary" in globals():
        update_summary()
    update_solve_state()


def read_stop_conditions(method):
    """Returns (tol, max_iter); either can be None where the method allows it."""
    tol_text = tol_entry.get().strip()
    iter_text = iter_entry.get().strip() if METHODS[method].get("iter_field") else ""

    if METHODS[method].get("iter_field"):
        if not tol_text and not iter_text:
            raise ValueError("Enter a tolerance or a number of iterations (at least one)")
    elif not tol_text:
        raise ValueError("Tolerance is required")

    tol = to_number(tol_text) if tol_text else None
    if tol is not None and tol <= 0:
        raise ValueError("Tolerance must be greater than zero")

    max_iter = None
    if iter_text:
        value = to_number(iter_text)
        if value < 1 or value != int(value):
            raise ValueError("Iterations must be a positive whole number")
        max_iter = int(value)

    return tol, max_iter


def solve_interpolation(method):
    try:
        xs = parse_list(param_entries["x values"].get())
        ys = parse_list(param_entries["y values"].get())
        text = param_entries["evaluate at x"].get().strip()
        x_eval = to_number(text) if text else None
        solver = newton_divided if method == "Newton Divided Difference" else lagrange
        res = solver(xs, ys, x_eval)
    except Exception as e:
        result_label.configure(text=f"Error: {e}", text_color=T["error"])
        update_summary(error=str(e))
        return

    cols = list(res.steps[0].keys())
    set_table_columns(cols, width=130, wide=300)
    for s in res.steps:
        table.insert("", "end", values=[fmt_g(s[c]) for c in cols])

    head = f"P({fmt_g(x_eval)}) = {fmt_g(res.value)}   |   " if x_eval is not None else ""
    result_label.configure(text=f"{head}P(x) = {res.extra['polynomial']}",
                           text_color=T["success"])
    update_summary(res, label=fmt_g(res.value))


def solve_ode():
    try:
        f = parse_function_xy(f_entry.get())
        x0 = to_number(param_entries["x0"].get())
        y0 = to_number(param_entries["y0"].get())
        h = to_number(param_entries["h"].get())
        x_end = to_number(param_entries["x end"].get())
        exact_text = param_entries["exact y(x) (optional)"].get().strip()
        exact = parse_function(exact_text) if exact_text else None
        method = method_var.get()
        if method == "Euler":
            res = euler(f, x0, y0, h, x_end, exact)
        elif method == "Modified Euler":
            res = modified_euler(f, x0, y0, h, x_end, exact)
        else:
            res = runge_kutta4(f, x0, y0, h, x_end, exact)
    except Exception as e:
        result_label.configure(text=f"Error: {e}", text_color=T["error"])
        update_summary(error=str(e))
        return

    if res.steps:
        cols = list(res.steps[0].keys())
        set_table_columns(cols, width=110)
        for s in res.steps:
            table.insert("", "end", values=[fmt_g(s[c]) for c in cols])

    if res.converged:
        result_label.configure(text=f"y({fmt_g(x_end)}) ≈ {res.value:.8f}  |  {res.message}",
                               text_color=T["success"])
    else:
        result_label.configure(text=res.message, text_color=T["warning"])
    update_summary(res, label=f"y({fmt_g(x_end)}) ≈ {fmt_g(res.value)}")
    plot.plot_ode(res.extra["xs"], res.extra["ys"], exact, method)


def solve_integral(method):
    try:
        f = parse_function(f_entry.get())
        values = [to_number(e.get()) for e in param_entries.values()]   # a, b, n
        a, b, n = values
        res = METHODS[method]["solver"](f, a, b, n)
    except Exception as e:
        result_label.configure(text=f"Error: {e}", text_color="tomato")
        update_summary(error=str(e))
        return

    cols = METHODS[method]["cols"]
    for s in res.steps:
        table.insert("", "end", values=[fmt_g(s[c]) for c in cols])
    if "verdicts" in res.extra:      # Simpson: the message already has the results and the reasons
        text = res.message
    else:
        text = f"Integral ≈ {res.value:.8f}  |  {res.message}"
    result_label.configure(text=text, text_color=T["success"], justify="left")
    update_summary(res, label=fmt_g(res.value))
    plot.plot_integral(f, a, b, [s["x"] for s in res.steps], res.extra.get("parts"))


def solve():
    table.delete(*table.get_children())
    method = method_var.get()
    kind = METHODS[method].get("kind")
    if kind == "interp":
        solve_interpolation(method)
        return
    if kind == "integral":
        solve_integral(method)
        return
    if kind == "ode":
        solve_ode()
        return

    try:
        tol, max_iter = read_stop_conditions(method)

        if method == "Bisection":
            f = parse_function(f_entry.get())
            a = to_number(param_entries["a"].get())
            b = to_number(param_entries["b"].get())
            res = bisection(f, a, b, tol)
            markers = [s["c"] for s in res.steps]
            extra = [a, b]

        elif method == "Newton-Raphson":
            f, df = parse_function_and_derivative(f_entry.get())
            x0 = to_number(param_entries["x0"].get())
            res = newton_raphson(f, df, x0, tol)
            markers = [s["x"] for s in res.steps] or [x0]
            if res.steps:
                markers.append(res.steps[-1]["x_new"])
            extra = []

        elif method == "Secant":
            f = parse_function(f_entry.get())
            x0 = to_number(param_entries["x0"].get())
            x1 = to_number(param_entries["x1"].get())
            res = secant(f, x0, x1, tol)
            markers = [x0, x1] + [s["x2"] for s in res.steps]
            extra = []

        else:  # Fixed Point
            g, dg = parse_function_and_derivative(f_entry.get())
            x0 = to_number(param_entries["x0"].get())
            res = fixed_point(g, x0, tol, max_iter, dg=dg)
            markers = [x0] + [s["g(x)"] for s in res.steps]
            extra = []
            # the root of x = g(x) is where g(x) - x crosses zero, so plot that
            f = lambda x: g(x) - x

    except Exception as e:
        result_label.configure(text=f"Error: {e}", text_color="tomato")
        update_summary(error=str(e))
        return

    cols = METHODS[method]["cols"]
    for s in res.steps:
        table.insert("", "end", values=[fmt(s[c]) for c in cols])

    color = "lightgreen" if res.converged else "orange"
    prefix = "Root" if tol is not None else "x"
    value = f"{prefix} ≈ {res.value:.8f}  |  " if res.converged else ""
    result_label.configure(text=f"{value}{res.message}", text_color=color)

    update_summary(res, label=(value.strip(" |") if res.converged else fmt_g(res.value)))

    if not res.converged:
        markers = [m for m in markers[:10] if abs(m) <= 50]
    if not markers and not extra:
        markers = [0.0]
    root = res.value if (res.converged and tol is not None) else None
    plot.plot(f, markers, root=root, extra_x=extra)


# ---- Modern layout ----------------------------------------------------------
app.grid_columnconfigure(0, weight=0, minsize=330)
app.grid_columnconfigure(1, weight=1)
app.grid_rowconfigure(1, weight=1)

header = ctk.CTkFrame(app, fg_color=T["panel"], corner_radius=0, height=72)
header.grid(row=0, column=0, columnspan=2, sticky="ew")
header.grid_columnconfigure(1, weight=1)

brand_mark = ctk.CTkFrame(header, width=38, height=38, fg_color=T["primary"], corner_radius=10)
brand_mark.grid(row=0, column=0, padx=(20, 10), pady=17)
ctk.CTkLabel(brand_mark, text="∑", text_color="#FFFFFF", font=("Segoe UI", 20, "bold")).place(relx=.5, rely=.5, anchor="center")

title_label = ctk.CTkLabel(header, text="QUADRA", text_color=T["text"], font=("Segoe UI", 18, "bold"))
title_label.grid(row=0, column=1, sticky="w")

method_var = ctk.StringVar(value="Bisection")
method_menu = ctk.CTkOptionMenu(header, values=list(METHODS), variable=method_var,
                                command=on_method_change, width=190, height=38,
                                fg_color=T["card"], button_color=T["primary"],
                                button_hover_color=T["primary"], dropdown_fg_color=T["panel"],
                                text_color=T["text"], corner_radius=8)
method_menu.grid(row=0, column=2, padx=8)

theme_button = ctk.CTkButton(header, text="☾  Dark", width=92, height=38,
                             fg_color=T["card"], hover_color=T["border"],
                             text_color=T["text"], corner_radius=8)
theme_button.grid(row=0, column=3, padx=8)
reset_button = ctk.CTkButton(header, text="Reset", width=74, height=38,
              fg_color="transparent", border_width=1, border_color=T["border"],
              text_color=T["text"], hover_color=T["card"], corner_radius=8,
              command=lambda: on_method_change())
reset_button.grid(row=0, column=4, padx=(8, 20))

config_card = ctk.CTkFrame(app, fg_color=T["panel"], corner_radius=12,
                           border_width=1, border_color=T["border"])
config_card.grid(row=1, column=0, sticky="nsew", padx=(16, 8), pady=16)
setup_label = ctk.CTkLabel(config_card, text="Problem setup", text_color=T["text"],
             font=("Segoe UI", 15, "bold"))
setup_label.pack(anchor="w", padx=18, pady=(18, 14))

f_box = ctk.CTkFrame(config_card, fg_color="transparent")
f_label = ctk.CTkLabel(f_box, text="f(x)", text_color=T["muted"], anchor="w")
f_label.pack(fill="x")
f_input_row = ctk.CTkFrame(f_box, fg_color="transparent")
f_input_row.pack(fill="x", pady=(4, 0))
f_input_row.grid_columnconfigure(0, weight=1)
f_entry = ctk.CTkEntry(f_input_row, height=38, fg_color=T["input"], border_color=T["border"],
                       text_color=T["text"], placeholder_text="Example: x**3 - x - 2")
f_entry.grid(row=0, column=0, sticky="ew")
fx_button = ctk.CTkButton(
    f_input_row, text="fx", width=42, height=38, corner_radius=8,
    font=("Segoe UI", 13, "bold"), fg_color=T["card"],
    hover_color=T["border"], text_color=T["primary"],
    border_width=1, border_color=T["border"],
)
fx_button.grid(row=0, column=1, padx=(6, 0))
math_board = MathSymbolBoard(f_box, f_entry, current_theme)
math_board.pack(fill="x", pady=(8, 0))
math_board.pack_forget()

def toggle_math_board():
    if math_board.winfo_manager():
        math_board.pack_forget()
        fx_button.configure(fg_color=T["card"], text_color=T["primary"])
    else:
        math_board.pack(fill="x", pady=(8, 0))
        fx_button.configure(fg_color=T["primary"], text_color="#FFFFFF")
        f_entry.focus_set()

fx_button.configure(command=toggle_math_board)
f_entry.bind("<Return>", lambda _event: solve())
f_entry.bind("<KeyRelease>", lambda _event: update_solve_state())

params_frame = ctk.CTkFrame(config_card, fg_color="transparent")

tol_box = ctk.CTkFrame(config_card, fg_color="transparent")
tol_label = ctk.CTkLabel(tol_box, text="Tolerance", text_color=T["muted"], anchor="w")
tol_label.pack(fill="x")
tol_entry = ctk.CTkEntry(tol_box, height=38, fg_color=T["input"], border_color=T["border"],
                         text_color=T["text"])
tol_entry.insert(0, "1e-6")
tol_entry.pack(fill="x", pady=(4, 10))
tol_entry.bind("<Return>", lambda _event: solve())

tol_entry.bind("<KeyRelease>", lambda _event: update_solve_state())
iter_box = ctk.CTkFrame(config_card, fg_color="transparent")
iter_label = ctk.CTkLabel(iter_box, text="Iterations (optional)", text_color=T["muted"], anchor="w")
iter_label.pack(fill="x")
iter_entry = ctk.CTkEntry(iter_box, height=38, fg_color=T["input"], border_color=T["border"],
                         text_color=T["text"], placeholder_text="Optional")
iter_entry.pack(fill="x", pady=(4, 10))
iter_entry.bind("<Return>", lambda _event: solve())

status_label = ctk.CTkLabel(config_card, text="Ready to calculate", text_color=T["muted"],
                            anchor="w", wraplength=290)
solve_button = ctk.CTkButton(config_card, text="Solve  →", height=44,
                             fg_color=T["primary"], hover_color="#0B7B87",
                             text_color="#FFFFFF", font=("Segoe UI", 14, "bold"),
                             corner_radius=8, command=solve)
solve_button.pack(side="bottom", fill="x", padx=18, pady=(8, 18))
status_label.pack(side="bottom", fill="x", padx=18, pady=(8, 2))

workspace = ctk.CTkFrame(app, fg_color="transparent")
workspace.grid(row=1, column=1, sticky="nsew", padx=(8, 16), pady=16)
workspace.grid_rowconfigure(1, weight=1)
workspace.grid_columnconfigure(0, weight=1)

summary = ctk.CTkFrame(workspace, fg_color=T["panel"], corner_radius=12,
                       border_width=1, border_color=T["border"])
summary.grid(row=0, column=0, sticky="ew", pady=(0, 10))
summary.grid_columnconfigure((0, 1, 2, 3), weight=1)

summary_labels = {}
summary_cards = {}
summary_headings = {}
for index, title in enumerate(("FINAL VALUE", "ITERATIONS", "FINAL ERROR", "STATUS")):
    card = ctk.CTkFrame(summary, fg_color=T["card"], corner_radius=8,
                        border_width=1, border_color=T["border"])
    card.grid(row=0, column=index, sticky="ew", padx=6, pady=6)
    heading = ctk.CTkLabel(card, text=title, text_color=T["muted"], font=("Segoe UI", 10, "bold"))
    heading.pack(anchor="w", padx=12, pady=(8, 2))
    value = ctk.CTkLabel(card, text="—", text_color=T["text"], font=("Segoe UI", 16, "bold"))
    value.pack(anchor="w", padx=12, pady=(0, 8))
    summary_labels[title] = value
    summary_cards[title] = card
    summary_headings[title] = heading

result_label = ctk.CTkLabel(workspace, text="", text_color=T["muted"], anchor="w")

result_card = ctk.CTkFrame(workspace, fg_color=T["panel"], corner_radius=12,
                           border_width=1, border_color=T["border"])
result_card.grid(row=1, column=0, sticky="nsew")

tabs = ctk.CTkTabview(result_card, fg_color=T["panel"], segmented_button_fg_color=T["card"],
                      segmented_button_selected_color=T["primary"],
                      segmented_button_selected_hover_color=T["primary"],
                      segmented_button_unselected_hover_color=T["border"],
                      text_color=T["text"], corner_radius=10)
tabs.pack(fill="both", expand=True, padx=8, pady=8)
tabs.add("Steps")
tabs.add("Plot")

style = ttk.Style()
style.theme_use("clam")
style.configure("Modern.Treeview", background=T["table"], foreground=T["text"],
                fieldbackground=T["table"], borderwidth=0, rowheight=34,
                font=("Segoe UI", 11))
style.configure("Modern.Treeview.Heading", background=T["card"], foreground=T["text"],
                relief="flat", font=("Segoe UI", 11, "bold"))
style.map("Modern.Treeview", background=[("selected", T["primary"])],
          foreground=[("selected", "#FFFFFF")])

table = ttk.Treeview(tabs.tab("Steps"), show="headings", height=16, style="Modern.Treeview")
table.pack(fill="both", expand=True, padx=6, pady=6)
plot = PlotWidget(tabs.tab("Plot"))
plot.set_theme(current_theme)
plot.pack(fill="both", expand=True)

result_toolbar = ctk.CTkFrame(workspace, fg_color="transparent", height=42)
result_toolbar.grid(row=2, column=0, sticky="e", pady=(8, 0))

# ---- UX helpers -------------------------------------------------------------
def update_solve_state():
    ready = True
    if f_box.winfo_ismapped():
        ready = bool(f_entry.get().strip())
    if ready:
        for entry in param_entries.values():
            ready = ready and bool(entry.get().strip())
    solve_button.configure(state="normal" if ready else "disabled")


def update_summary(res=None, elapsed=None, label=None, error=None):
    if error:
        summary_labels["FINAL VALUE"].configure(text="—")
        summary_labels["ITERATIONS"].configure(text="—")
        summary_labels["FINAL ERROR"].configure(text="—")
        summary_labels["STATUS"].configure(text="Failed", text_color=T["error"])
        status_label.configure(text=error, text_color=T["error"])
        return
    if res is None:
        for key in ("FINAL VALUE", "ITERATIONS", "FINAL ERROR", "STATUS"):
            summary_labels[key].configure(text="—", text_color=T["text"])
        status_label.configure(text="Ready to calculate", text_color=T["muted"])
        return
    final_error = None
    if res.steps:
        for key in ("error", "Error"):
            if key in res.steps[-1]:
                final_error = res.steps[-1][key]
                break
    summary_labels["FINAL VALUE"].configure(text=label if label is not None else fmt_g(res.value))
    summary_labels["ITERATIONS"].configure(text=str(len(res.steps)))
    summary_labels["FINAL ERROR"].configure(text=(fmt_g(final_error) if final_error is not None else "—"))
    summary_labels["STATUS"].configure(text=("Converged" if res.converged else "Completed"),
                                       text_color=(T["success"] if res.converged else T["warning"]))
    status_label.configure(text=res.message, text_color=(T["success"] if res.converged else T["warning"]))


def copy_results():
    text = summary_labels["FINAL VALUE"].cget("text")
    app.clipboard_clear()
    app.clipboard_append(text)
    status_label.configure(text="Final value copied", text_color=T["success"])


def export_csv():
    cols = list(table["columns"])
    if not cols:
        status_label.configure(text="No results to export", text_color=T["warning"])
        return
    path = filedialog.asksaveasfilename(defaultextension=".csv",
                                        filetypes=[("CSV files", "*.csv")])
    if not path:
        return
    with open(path, "w", newline="", encoding="utf-8") as file:
        writer = csv.writer(file)
        writer.writerow(cols)
        for item in table.get_children():
            writer.writerow(table.item(item, "values"))
    status_label.configure(text=f"Exported to {Path(path).name}", text_color=T["success"])

copy_button = ctk.CTkButton(result_toolbar, text="Copy", width=72, height=34,
              fg_color=T["card"], hover_color=T["border"], text_color=T["text"],
              border_width=1, border_color=T["border"], corner_radius=8,
              command=copy_results)
copy_button.pack(side="left", padx=4)
export_button = ctk.CTkButton(result_toolbar, text="Export CSV", width=96, height=34,
              fg_color=T["card"], hover_color=T["border"], text_color=T["text"],
              border_width=1, border_color=T["border"], corner_radius=8,
              command=export_csv)
export_button.pack(side="left", padx=4)


def apply_theme(theme):
    global current_theme, T
    current_theme = theme
    T = THEMES[theme]
    ctk.set_appearance_mode(theme)
    settings_path.write_text(json.dumps({"theme": theme}))

    app.configure(fg_color=T["bg"])
    header.configure(fg_color=T["panel"])
    title_label.configure(text_color=T["text"])
    brand_mark.configure(fg_color=T["primary"])
    method_menu.configure(fg_color=T["card"], button_color=T["primary"],
                          button_hover_color=T["primary"], dropdown_fg_color=T["panel"],
                          text_color=T["text"])
    theme_button.configure(text="☀  Light" if theme == "dark" else "☾  Dark",
                           fg_color=T["card"], hover_color=T["border"], text_color=T["text"])
    reset_button.configure(fg_color="transparent", border_color=T["border"],
                           text_color=T["text"], hover_color=T["card"])

    config_card.configure(fg_color=T["panel"], border_color=T["border"])
    setup_label.configure(text_color=T["text"])
    f_label.configure(text_color=T["muted"])
    tol_label.configure(text_color=T["muted"])
    iter_label.configure(text_color=T["muted"])
    status_label.configure(text_color=T["muted"])

    for entry in (f_entry, tol_entry, iter_entry):
        entry.configure(fg_color=T["input"], border_color=T["border"], text_color=T["text"])
    fx_button.configure(
        fg_color=T["primary"] if math_board.winfo_manager() else T["card"],
        hover_color=T["border"], text_color="#FFFFFF" if math_board.winfo_manager() else T["primary"],
        border_color=T["border"],
    )
    math_board.set_theme(theme)
    for entry in param_entries.values():
        entry.configure(fg_color=T["input"], border_color=T["border"], text_color=T["text"])

    solve_button.configure(fg_color=T["primary"], hover_color=("#1D4ED8" if theme == "light" else "#0B7B87"))

    summary.configure(fg_color=T["panel"], border_color=T["border"])
    for title in summary_cards:
        summary_cards[title].configure(fg_color=T["card"], border_color=T["border"])
        summary_headings[title].configure(text_color=T["muted"])
        summary_labels[title].configure(text_color=T["text"])

    result_card.configure(fg_color=T["panel"], border_color=T["border"])
    tabs.configure(fg_color=T["panel"], segmented_button_fg_color=T["card"],
                   segmented_button_selected_color=T["primary"],
                   segmented_button_selected_hover_color=T["primary"],
                   segmented_button_unselected_hover_color=T["border"],
                   text_color=T["text"])

    copy_button.configure(fg_color=T["card"], hover_color=T["border"], text_color=T["text"], border_color=T["border"])
    export_button.configure(fg_color=T["card"], hover_color=T["border"], text_color=T["text"], border_color=T["border"])

    style.configure("Modern.Treeview", background=T["table"], foreground=T["text"], fieldbackground=T["table"])
    style.configure("Modern.Treeview.Heading", background=T["card"], foreground=T["text"])
    style.map("Modern.Treeview", background=[("selected", T["primary"])], foreground=[("selected", "#FFFFFF")])

    if hasattr(plot, "set_theme"):
        plot.set_theme(theme)


def toggle_theme():
    apply_theme("light" if current_theme == "dark" else "dark")


theme_button.configure(command=toggle_theme)

if sys.platform.startswith("win"):
    try:
        import ctypes
        ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID(
            "AhramNumericalSolver.NumericalSolver.1.0"
        )
    except Exception:
        pass

on_method_change()
app.mainloop()