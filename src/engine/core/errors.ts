/**
 * Custom errors mirroring engine/core/errors.py:
 * NoConvergenceError, DivisionByZeroError, InvalidInputError.
 */

export class QuadraEngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuadraEngineError';
  }
}

export class InvalidInputError extends QuadraEngineError {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidInputError';
  }
}

export class DivisionByZeroError extends QuadraEngineError {
  constructor(message: string) {
    super(message);
    this.name = 'DivisionByZeroError';
  }
}

export class NoConvergenceError extends QuadraEngineError {
  constructor(message: string) {
    super(message);
    this.name = 'NoConvergenceError';
  }
}
