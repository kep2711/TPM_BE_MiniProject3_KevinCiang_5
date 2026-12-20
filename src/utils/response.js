const success = (
  res,
  data = null,
  message = "Berhasil",
  status = 200,
  metadata,
) =>
  res.status(status).json({
    success: true,
    message,
    data,
    ...(metadata && { metadata }),
  });

module.exports = { success };
