from dataclasses import dataclass, field


@dataclass
class SolverResult:
    value: float | None
    steps: list[dict] = field(default_factory=list)
    converged: bool = False
    message: str = ""
    extra: dict = field(default_factory=dict)   # method-specific extras (e.g. polynomial text)