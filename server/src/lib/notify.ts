/**
 * Stub notification senders. They log to the console so the OTP flow is
 * runnable/testable without real provider credentials. Replace the bodies
 * with a real email provider (e.g. nodemailer/SES/SendGrid) and SMS
 * provider (e.g. Twilio/Africa's Talking) - the call sites don't change.
 */

export async function sendEmailOtp(email: string, code: string): Promise<void> {
  console.log(`[email] OTP ${code} sent to ${email}`)
}

export async function sendSmsOtp(phone: string, code: string): Promise<void> {
  console.log(`[sms] OTP ${code} sent to ${phone}`)
}
