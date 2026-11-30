"""Registry: method name -> solver function."""
from engine.integration.simpson import simpson
from engine.integration.simpson_13 import simpson_13
from engine.integration.simpson_38 import simpson_38
from engine.integration.trapezoidal import trapezoidal

# Integration solvers all share the signature  solver(f, a, b, n) -> SolverResult
INTEGRATION = {
    "trapezoidal": trapezoidal,
    "simpson": simpson,                 # picks 1/3, 3/8 or both from n
    "simpson_13": simpson_13,
    "simpson_38": simpson_38,
}

REGISTRY = {**INTEGRATION}


def get_method(name: str):
    """Look up a solver by name; unknown names raise ValueError."""
    try:
        return REGISTRY[name]
    except KeyError:
        raise ValueError(
            f"Unknown method '{name}'. Available: {', '.join(sorted(REGISTRY))}"
        ) from None
