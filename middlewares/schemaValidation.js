exports.validate = async (body, schema) => {
  validationSchema = schema;

  if (typeof validationSchema != "undefined") {
    const validateData = validationSchema.validate(body, { abortEarly: false });
    if (validateData.error && validateData.error !== null) return validateData.error?.message;
  }
};
