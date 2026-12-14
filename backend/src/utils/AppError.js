class AppError extends Error {
  constructor(message, statusCode, code, data) {
    super(message);

    this.statusCode = statusCode;

    // Optional name the website can react to, e.g. EMAIL_NOT_VERIFIED.
    this.code = code;
    this.data = data;

    this.status = `${statusCode}`.startsWith("4")
      ? "fail"
      : "error";

    this.isOperational = true;

    Error.captureStackTrace(
      this,
      this.constructor
    );
  }
}

export default AppError;