import nodemailer from "nodemailer";

let transporterInstance: nodemailer.Transporter | null = null;
let etherealAccount: { user: string; pass: string } | null = null;

export async function getTransporter(): Promise<nodemailer.Transporter> {
  if (!transporterInstance) {
    // Create a new Ethereal account on first use
    const testAccount = await nodemailer.createTestAccount();
    etherealAccount = { user: testAccount.user, pass: testAccount.pass };

    transporterInstance = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });

    console.log("✅ Ethereal SMTP ready");
    console.log(`   User: ${testAccount.user}`);
    console.log(`   Preview emails at: https://ethereal.email`);
  }
  return transporterInstance;
}

export async function sendEmail(params: {
  from: string;
  to: string;
  subject: string;
  html: string;
}): Promise<{ messageId: string; previewUrl: string | false }> {
  const transporter = await getTransporter();

  const info = await transporter.sendMail({
    from: params.from,
    to: params.to,
    subject: params.subject,
    html: params.html,
  });

  const previewUrl = nodemailer.getTestMessageUrl(info);
  console.log(`📧 Email sent to ${params.to} | Preview: ${previewUrl}`);

  return {
    messageId: info.messageId,
    previewUrl,
  };
}
