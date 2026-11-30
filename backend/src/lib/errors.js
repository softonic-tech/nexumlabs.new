export class AppError extends Error {
  constructor(message, { status = 400, code = 'bad_request' } = {}) {
    super(message)
    this.status = status
    this.code = code
  }
}

export function badRequest(message, code = 'bad_request') {
  return new AppError(message, { status: 400, code })
}

export function wrap(handler) {
  return async (req, res, next) => {
    try {
      await handler(req, res, next)
    } catch (err) {
      next(err)
    }
  }
}
