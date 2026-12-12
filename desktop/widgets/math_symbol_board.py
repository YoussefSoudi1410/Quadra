import customtkinter as ctk


SYMBOL_GROUPS = {
    "Basic": [
        ("+", "+"), ("−", "-"), ("×", "*"), ("÷", "/"),
        ("^", "**"), ("(", "("), (")", ")"), (".", "."),
        ("=", "="), (",", ","),
    ],
    "Functions": [
        ("sin", "sin("), ("cos", "cos("), ("tan", "tan("),
        ("sin⁻¹", "asin("), ("cos⁻¹", "acos("), ("tan⁻¹", "atan("),
        ("ln", "log("), ("log", "log10("), ("exp", "exp("),
        ("abs", "Abs("), ("√", "sqrt("),
    ],
    "Constants": [
        ("π", "pi"), ("e", "E"), ("∞", "oo"),
        ("x", "x"), ("y", "y"), ("0", "0"),
        ("1", "1"), ("2", "2"), ("3", "3"),
    ],
}


class MathSymbolBoard(ctk.CTkFrame):

    def __init__(self, master, entry, theme="dark"):
        super().__init__(master, corner_radius=10, border_width=1)
        self.entry = entry
        self.theme = theme
        self.category = "Basic"
        self.category_buttons = {}
        self.symbol_buttons = []
        self._build()
        self.set_theme(theme)

    def _build(self):
        self.category_bar = ctk.CTkFrame(self, fg_color="transparent")
        self.category_bar.pack(fill="x", padx=8, pady=(8, 5))

        for name in SYMBOL_GROUPS:
            button = ctk.CTkButton(
                self.category_bar, text=name, height=28, corner_radius=7,
                font=("Segoe UI", 10, "bold"), width=82,
                command=lambda selected=name: self.show_category(selected),
            )
            button.pack(side="left", padx=(0, 5))
            self.category_buttons[name] = button

        self.symbol_area = ctk.CTkFrame(self, fg_color="transparent")
        self.symbol_area.pack(fill="x", padx=8, pady=(0, 8))
        self.show_category("Basic")

    def show_category(self, name):
        self.category = name
        for child in self.symbol_area.winfo_children():
            child.destroy()
        self.symbol_buttons.clear()

        items = SYMBOL_GROUPS[name]
        columns = 6
        for index, (label, token) in enumerate(items):
            button = ctk.CTkButton(
                self.symbol_area, text=label, height=34, corner_radius=7,
                font=("Segoe UI", 12, "bold"), width=54,
                command=lambda value=token: self.insert(value),
            )
            button.grid(row=index // columns, column=index % columns,
                        padx=3, pady=3, sticky="ew")
            self.symbol_buttons.append(button)
        for column in range(columns):
            self.symbol_area.grid_columnconfigure(column, weight=1)


    def insert(self, token):
        try:
            position = self.entry.index("insert")
            self.entry.insert(position, token)
            self.entry.icursor(position + len(token))
            self.entry.focus_set()
            self.entry.event_generate("<KeyRelease>")
        except Exception:
            self.entry.insert("end", token)
            self.entry.focus_set()

    def set_theme(self, theme):
        self.theme = theme
        if theme == "dark":
            panel, border = "#20242B", "#303640"
            button, hover, text = "#303640", "#3B4654", "#F1F5F9"
            selected, selected_hover = "#0F909E", "#0B7B87"
        else:
            panel, border = "#FFFFFF", "#E5E7EB"
            button, hover, text = "#F1F5F9", "#E2E8F0", "#17202A"
            selected, selected_hover = "#2563EB", "#1D4ED8"

        self.configure(fg_color=panel, border_color=border)
        self.category_bar.configure(fg_color="transparent")
        self.symbol_area.configure(fg_color="transparent")
        for name, item in self.category_buttons.items():
            active = name == self.category
            item.configure(
                fg_color=selected if active else button,
                hover_color=selected_hover if active else hover,
                text_color="#FFFFFF" if active else text,
            )
        for item in self.symbol_buttons:
            item.configure(fg_color=button, hover_color=hover, text_color=text)
