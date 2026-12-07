// Validates req.body (or req.query) against a zod schema and replaces it with the parsed value.
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source] || {});
    if (!result.success) {
      const issue = result.error.issues[0];
      const field = issue.path.join('.') || 'input';
      return res.status(400).json({ message: `${field}: ${issue.message}`, field });
    }
    if (source === 'body') req.body = result.data;
    else req.valid = result.data;
    next();
  };
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = { validate, HttpError };
