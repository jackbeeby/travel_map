import nodemailer from 'nodemailer'

// Sends email through your own mail server (SMTP).
const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, EMAIL_FROM } = process.env
const port = Number(SMTP_PORT) || 587

export const hasEmail = Boolean(SMTP_HOST)

const server = hasEmail && nodemailer.createTransport({
  host: SMTP_HOST,
  port,
  secure: port === 465, // encrypted from the start; the others switch to it
  requireTLS: port === 587, // never send the password in the open
  auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASSWORD } : undefined,
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 20000,
})

export async function sendEmail({ to, subject, text }) {
  await server.sendMail({ from: EMAIL_FROM || SMTP_USER, to, subject, text })
}
