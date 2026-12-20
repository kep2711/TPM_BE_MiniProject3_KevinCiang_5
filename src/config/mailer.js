const nodemailer = require("nodemailer");
const { mail } = require("./app.config");

const isConfigured = Boolean(mail.host && mail.user && mail.pass);

// Transporter dibuat sekali. Timeout dipasang supaya koneksi SMTP yang
// macet tidak menggantung selamanya.
const transporter = isConfigured
  ? nodemailer.createTransport({
      host: mail.host,
      port: mail.port,
      auth: { user: mail.user, pass: mail.pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    })
  : null;

// Mencegah HTML injection lewat nama user di isi email.
const escapeHtml = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

/**
 * Kirim email selamat datang. TIDAK PERNAH melempar error: kalau gagal,
 * hanya dicatat di log dan mengembalikan false, sehingga registrasi tetap
 * berhasil walau Mailtrap sedang bermasalah.
 */
async function sendWelcomeEmail(user) {
  if (!transporter) {
    console.warn("[mailer] Konfigurasi MAIL_* belum lengkap, email dilewati");
    return false;
  }
  try {
    const name = escapeHtml(user.name || user.email);
    await transporter.sendMail({
      from: mail.from,
      to: user.email,
      subject: "Selamat datang di CafeVin!",
      text: `Halo ${user.name || user.email}, akun Anda berhasil dibuat. Selamat menikmati layanan kami!`,
      html: `<h2>Halo, ${name}!</h2><p>Akun Anda di <b>CafeVin</b> berhasil dibuat.</p><p>Selamat menikmati layanan kami.</p>`,
    });
    return true;
  } catch (err) {
    console.error("[mailer] Gagal mengirim welcome email:", err.message);
    return false;
  }
}

module.exports = { sendWelcomeEmail };
