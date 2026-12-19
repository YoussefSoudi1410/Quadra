package com.quadra.numerical.engine.core

open class QuadraEngineError(message: String) : RuntimeException(message)

class InvalidInputError(message: String) : QuadraEngineError(message)

class DivisionByZeroError(message: String) : QuadraEngineError(message)

class NoConvergenceError(message: String) : QuadraEngineError(message)
