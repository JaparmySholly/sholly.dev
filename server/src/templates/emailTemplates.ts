import { escapeHtml } from '../utils/sanitize';

export interface RenderedEmail {
  html: string;
  text: string;
}

/**
 * Resolves relative asset paths (e.g. /uploads/blog/img.png) to absolute public HTTPS URLs
 * so email clients can fetch cover images and branding assets cleanly.
 */
export function resolvePublicAssetUrl(
  assetUrl: string | null | undefined,
  appUrl: string
): string | null {
  if (!assetUrl) return null;
  const trimmed = assetUrl.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const base = appUrl.replace(/\/$/, '');
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const routedPath = normalizedPath.startsWith('/uploads/')
    ? `/api${normalizedPath}`
    : normalizedPath;
  return `${base}${routedPath}`;
}

interface EmailWrapperProps {
  title: string;
  preheader: string;
  contentHtml: string;
  footerHtml?: string;
  appUrl?: string;
}

/**
 * Email-client-compatible white-background HTML wrapper using nested tables and inline CSS.
 * Tested for Gmail, Outlook (Windows/Web), and Apple Mail across desktop and mobile.
 * Always uses a clean white theme regardless of the visitor's website Light/Dark selection.
 */
export function generateEmailWrapper({
  title,
  preheader,
  contentHtml,
  footerHtml,
  appUrl = 'https://japarmysholly.dev',
}: EmailWrapperProps): string {
  const safeBase = appUrl.replace(/\/$/, '');
  const logoUrl = escapeHtml(`${safeBase}/logo-full-dark.png`);

  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="color-scheme" content="light only" />
  <meta name="supported-color-schemes" content="light only" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#FFFFFF;color:#171717;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
  <!-- Hidden Preheader -->
  <div style="display:none;font-size:1px;color:#FFFFFF;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">
    ${escapeHtml(preheader)}
  </div>

  <!-- Outer White Table -->
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFFFFF;width:100%;margin:0;padding:0;">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <!-- 600px Main Container -->
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#FFFFFF;border:1px solid #EAEAEA;border-radius:16px;overflow:hidden;">
          <!-- Top Purple-to-Peach Brand Accent Bar -->
          <tr>
            <td height="4" style="height:4px;line-height:4px;font-size:4px;background-color:#873EFF;background-image:linear-gradient(90deg,#873EFF 0%,#A855F7 52%,#FFA477 100%);">&nbsp;</td>
          </tr>

          <!-- Header with Official Dark-Ink Logo -->
          <tr>
            <td align="center" style="padding:28px 32px 20px 32px;background-color:#FFFFFF;border-bottom:1px solid #F0F0F4;">
              <a href="${escapeHtml(safeBase)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;color:#171717;">
                <img src="${logoUrl}" alt="Pamilerin Ajagbe" width="148" style="display:block;margin:0 auto;max-width:148px;height:auto;border:0;font-size:18px;font-weight:700;color:#171717;letter-spacing:0.5px;" />
              </a>
              <p style="margin:10px 0 0 0;font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:#873EFF;">
                Insights by Pamilerin Ajagbe
              </p>
            </td>
          </tr>

          <!-- Main White Content Area -->
          <tr>
            <td style="padding:32px 32px 28px 32px;background-color:#FFFFFF;color:#171717;">
              ${contentHtml}
            </td>
          </tr>

          <!-- Branded Light-Grey Footer -->
          <tr>
            <td align="center" style="padding:22px 32px;background-color:#F8F8FA;border-top:1px solid #EAEAEA;font-size:12px;line-height:1.65;color:#666666;">
              ${
                footerHtml ||
                `<p style="margin:0 0 6px 0;color:#666666;">Sent from <a href="${escapeHtml(safeBase)}" target="_blank" rel="noopener noreferrer" style="color:#873EFF;text-decoration:underline;">japarmysholly.dev</a></p>`
              }
              <p style="margin:6px 0 0 0;font-size:11px;color:#888888;">
                &copy; ${new Date().getFullYear()} Pamilerin Ajagbe &bull; Cybersecurity Engineer &amp; Software Developer
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function renderPrimaryCtaButton(label: string, url: string): string {
  const safeUrl = escapeHtml(url);
  const safeLabel = escapeHtml(label);
  return `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:26px auto;">
    <tr>
      <td align="center" style="border-radius:999px;background-color:#873EFF;background-image:linear-gradient(90deg,#873EFF 0%,#A855F7 52%,#FFA477 100%);">
        <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 32px;font-size:14px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:999px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
          ${safeLabel}
        </a>
      </td>
    </tr>
  </table>`;
}

function renderSecondaryCtaButton(label: string, url: string): string {
  const safeUrl = escapeHtml(url);
  const safeLabel = escapeHtml(label);
  return `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:8px auto 16px auto;">
    <tr>
      <td align="center" style="border-radius:999px;border:1px solid #D8C7FF;background-color:#F8F5FF;">
        <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:10px 26px;font-size:13px;font-weight:600;color:#873EFF;text-decoration:none;border-radius:999px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
          ${safeLabel}
        </a>
      </td>
    </tr>
  </table>`;
}

// 1. Double Opt-In Subscription Confirmation
export function generateSubscriptionConfirmationEmail(params: {
  appUrl: string;
  confirmUrl: string;
  expiresHours: number;
}): RenderedEmail {
  const safeAppUrl = escapeHtml(params.appUrl);
  const safeConfirmUrl = escapeHtml(params.confirmUrl);

  const contentHtml = `
    <h1 style="margin:0 0 16px 0;font-size:22px;font-weight:700;line-height:1.3;color:#171717;text-align:center;">
      Confirm Your Subscription
    </h1>
    <p style="margin:0 0 16px 0;font-size:15px;line-height:1.65;color:#404040;">Hi,</p>
    <p style="margin:0 0 16px 0;font-size:15px;line-height:1.65;color:#404040;">
      Thank you for signing up for <strong style="color:#171717;">Insights by Pamilerin Ajagbe</strong>. To confirm that this email address belongs to you, please click the button below.
    </p>
    ${renderPrimaryCtaButton('Confirm Subscription', params.confirmUrl)}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F8F8FA;border:1px solid #EAEAEA;border-radius:12px;margin:20px 0 0 0;">
      <tr>
        <td style="padding:16px 18px;font-size:13px;line-height:1.6;color:#666666;">
          This confirmation link expires in <strong style="color:#171717;">${params.expiresHours} hours</strong>. If you did not request this subscription, you can safely ignore this email — you will not be subscribed.
          <br /><br />
          <span style="font-size:12px;color:#666666;word-break:break-all;">
            Direct link: <a href="${safeConfirmUrl}" style="color:#873EFF;text-decoration:underline;">${safeConfirmUrl}</a>
          </span>
        </td>
      </tr>
    </table>
  `;

  const html = generateEmailWrapper({
    title: 'Confirm Your Subscription — Insights by Pamilerin Ajagbe',
    preheader: 'Please confirm your email address to receive new technical articles.',
    contentHtml,
    footerHtml: `<p style="margin:0;color:#666666;">You requested a newsletter subscription at <a href="${safeAppUrl}" style="color:#873EFF;text-decoration:underline;">japarmysholly.dev</a>.</p>`,
    appUrl: params.appUrl,
  });

  const text = [
    'Confirm Your Subscription — Insights by Pamilerin Ajagbe',
    '',
    'Hi,',
    '',
    'Thank you for signing up for Insights by Pamilerin Ajagbe.',
    'Please confirm your email address by opening the link below:',
    '',
    params.confirmUrl,
    '',
    `This link expires in ${params.expiresHours} hours.`,
    'If you did not request this subscription, you can safely ignore this email.',
    '',
    `— Pamilerin Ajagbe (${params.appUrl})`,
  ].join('\n');

  return { html, text };
}

// 2. Welcome Email After Confirmation
export function generateWelcomeEmail(appUrl: string, unsubscribeUrl?: string): RenderedEmail {
  const safeAppUrl = escapeHtml(appUrl);
  const contentHtml = `
    <h1 style="margin:0 0 16px 0;font-size:22px;font-weight:700;line-height:1.3;color:#171717;text-align:center;">
      Welcome to Insights by Pamilerin Ajagbe
    </h1>
    <p style="margin:0 0 14px 0;font-size:15px;line-height:1.65;color:#404040;">Hi,</p>
    <p style="margin:0 0 16px 0;font-size:15px;line-height:1.65;color:#404040;">
      Your subscription is confirmed. I'm glad to have you here. You'll receive concise technical articles and research notes covering:
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F8F8FA;border:1px solid #EAEAEA;border-radius:12px;margin:0 0 18px 0;">
      <tr>
        <td style="padding:16px 20px;font-size:14px;line-height:1.75;color:#171717;">
          &bull;&nbsp; Cybersecurity Engineering &amp; Threat Hunting<br />
          &bull;&nbsp; Digital Forensics &amp; Incident Response (DFIR)<br />
          &bull;&nbsp; AI &amp; Machine Learning Security<br />
          &bull;&nbsp; Malware Analysis &amp; Cloud Security<br />
          &bull;&nbsp; Secure Software Development
        </td>
      </tr>
    </table>
    <p style="margin:0 0 16px 0;font-size:15px;line-height:1.65;color:#404040;">
      No spam or promotional noise — you'll only hear from me when I publish something genuinely worth reading.
    </p>
    ${renderPrimaryCtaButton('Read My Insights', `${appUrl}/blog`)}
    ${renderSecondaryCtaButton('Visit Portfolio', appUrl)}
    <p style="margin:24px 0 0 0;font-size:14px;line-height:1.6;color:#666666;">
      &mdash; <strong style="color:#171717;">Pamilerin Ajagbe</strong><br />
      Cybersecurity Engineer &bull; Software Developer
    </p>
  `;

  const footerHtml = `
    <p style="margin:0 0 6px 0;color:#666666;">You're receiving this email because you confirmed your subscription at <a href="${safeAppUrl}" style="color:#873EFF;text-decoration:underline;">japarmysholly.dev</a>.</p>
    ${
      unsubscribeUrl
        ? `<p style="margin:0;color:#666666;"><a href="${escapeHtml(unsubscribeUrl)}" style="color:#873EFF;text-decoration:underline;">Unsubscribe</a> at any time.</p>`
        : `<p style="margin:0;color:#666666;">You can unsubscribe at any time using the link at the bottom of any newsletter email.</p>`
    }
  `;

  const html = generateEmailWrapper({
    title: 'Welcome to Insights by Pamilerin Ajagbe',
    preheader: "Your subscription is confirmed. You'll be notified whenever I publish new technical insights.",
    contentHtml,
    footerHtml,
    appUrl,
  });

  const text = [
    'Welcome to Insights by Pamilerin Ajagbe',
    '',
    'Hi,',
    '',
    "Your subscription is confirmed. I'm glad to have you here.",
    '',
    "You'll receive technical articles and research notes covering:",
    '- Cybersecurity Engineering & Threat Hunting',
    '- Digital Forensics & Incident Response (DFIR)',
    '- AI & Machine Learning Security',
    '- Malware Analysis & Cloud Security',
    '- Secure Software Development',
    '',
    `Read My Insights: ${appUrl}/blog`,
    `Visit Portfolio: ${appUrl}`,
    '',
    '— Pamilerin Ajagbe',
    'Cybersecurity Engineer • Software Developer',
    '',
    unsubscribeUrl ? `Unsubscribe at any time: ${unsubscribeUrl}` : '',
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  return { html, text };
}

export function generateWelcomeEmailHtml(appUrl: string, unsubscribeUrl?: string): string {
  return generateWelcomeEmail(appUrl, unsubscribeUrl).html;
}

// 3. New Blog Publication Notification
export function generateNewsletterArticleEmail(params: {
  title: string;
  excerpt: string;
  coverImage?: string | null;
  articleUrl: string;
  unsubscribeUrl: string;
  appUrl: string;
}): RenderedEmail {
  const safeTitle = escapeHtml(params.title);
  const safeExcerpt = escapeHtml(params.excerpt);
  const safeArticleUrl = escapeHtml(params.articleUrl);
  const safeUnsubscribeUrl = escapeHtml(params.unsubscribeUrl);
  const safeAppUrl = escapeHtml(params.appUrl);
  const absoluteCover = resolvePublicAssetUrl(params.coverImage, params.appUrl);

  const coverRow = absoluteCover
    ? `<tr>
        <td style="padding:0;">
          <a href="${safeArticleUrl}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">
            <img src="${escapeHtml(absoluteCover)}" alt="${safeTitle}" width="536" style="display:block;width:100%;max-width:536px;height:auto;max-height:280px;object-fit:cover;border:0;border-bottom:1px solid #EAEAEA;color:#171717;font-size:13px;" />
          </a>
        </td>
      </tr>`
    : '';

  const contentHtml = `
    <p style="margin:0 0 12px 0;font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#873EFF;">
      New Article Published
    </p>
    <!-- Featured Article Card -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F8F8FA;border:1px solid #EAEAEA;border-radius:14px;overflow:hidden;">
      ${coverRow}
      <tr>
        <td style="padding:24px;">
          <h1 style="margin:0 0 12px 0;font-size:21px;font-weight:700;line-height:1.35;color:#171717;">
            <a href="${safeArticleUrl}" target="_blank" rel="noopener noreferrer" style="color:#171717;text-decoration:none;">${safeTitle}</a>
          </h1>
          <p style="margin:0;font-size:15px;line-height:1.65;color:#404040;">
            ${safeExcerpt}
          </p>
        </td>
      </tr>
    </table>
    ${renderPrimaryCtaButton('Read Full Article', params.articleUrl)}
    <p style="margin:18px 0 0 0;font-size:14px;line-height:1.6;color:#666666;">
      &mdash; <strong style="color:#171717;">Pamilerin Ajagbe</strong><br />
      Cybersecurity Engineer &bull; Software Developer
    </p>
  `;

  const footerHtml = `
    <p style="margin:0 0 6px 0;color:#666666;">You're receiving this because you subscribed at <a href="${safeAppUrl}" style="color:#873EFF;text-decoration:underline;">japarmysholly.dev</a>.</p>
    <p style="margin:0;color:#666666;"><a href="${safeUnsubscribeUrl}" style="color:#873EFF;text-decoration:underline;">Unsubscribe</a> from future notifications at any time.</p>
  `;

  const html = generateEmailWrapper({
    title: params.title,
    preheader: params.excerpt,
    contentHtml,
    footerHtml,
    appUrl: params.appUrl,
  });

  const text = [
    `New Article: ${params.title}`,
    '',
    params.excerpt,
    '',
    `Read Full Article: ${params.articleUrl}`,
    '',
    '— Pamilerin Ajagbe',
    `Portfolio: ${params.appUrl}`,
    '',
    `Unsubscribe: ${params.unsubscribeUrl}`,
  ].join('\n');

  return { html, text };
}

export function generateNewsletterArticleHtml(params: {
  title: string;
  excerpt: string;
  coverImage?: string | null;
  articleUrl: string;
  unsubscribeUrl: string;
  appUrl: string;
}): string {
  return generateNewsletterArticleEmail(params).html;
}

// 4. Manual Newsletter Campaign
export function generateManualCampaignEmail(params: {
  title: string;
  previewText?: string | null;
  bodyText: string;
  ctaLabel?: string;
  ctaUrl?: string;
  unsubscribeUrl: string;
  appUrl: string;
}): RenderedEmail {
  const safeTitle = escapeHtml(params.title);
  const safeUnsubscribeUrl = escapeHtml(params.unsubscribeUrl);
  const safeAppUrl = escapeHtml(params.appUrl);

  const paragraphsHtml = params.bodyText
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map(
      (block) =>
        `<p style="margin:0 0 16px 0;font-size:15px;line-height:1.68;color:#404040;">${escapeHtml(block).replace(/\n/g, '<br/>')}</p>`
    )
    .join('\n');

  const ctaHtml =
    params.ctaLabel && params.ctaUrl ? renderPrimaryCtaButton(params.ctaLabel, params.ctaUrl) : '';

  const contentHtml = `
    <h1 style="margin:0 0 18px 0;font-size:22px;font-weight:700;line-height:1.3;color:#171717;">
      ${safeTitle}
    </h1>
    ${paragraphsHtml}
    ${ctaHtml}
    <p style="margin:24px 0 0 0;font-size:14px;line-height:1.6;color:#666666;">
      &mdash; <strong style="color:#171717;">Pamilerin Ajagbe</strong><br />
      Cybersecurity Engineer &bull; Software Developer
    </p>
  `;

  const footerHtml = `
    <p style="margin:0 0 6px 0;color:#666666;">You're receiving this because you subscribed at <a href="${safeAppUrl}" style="color:#873EFF;text-decoration:underline;">japarmysholly.dev</a>.</p>
    <p style="margin:0;color:#666666;"><a href="${safeUnsubscribeUrl}" style="color:#873EFF;text-decoration:underline;">Unsubscribe</a> from future notifications at any time.</p>
  `;

  const html = generateEmailWrapper({
    title: params.title,
    preheader: params.previewText || params.title,
    contentHtml,
    footerHtml,
    appUrl: params.appUrl,
  });

  const text = [
    params.title,
    '',
    params.bodyText.trim(),
    '',
    params.ctaLabel && params.ctaUrl ? `${params.ctaLabel}: ${params.ctaUrl}` : '',
    '',
    '— Pamilerin Ajagbe',
    `Portfolio: ${params.appUrl}`,
    '',
    `Unsubscribe: ${params.unsubscribeUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  return { html, text };
}

// 5. Unsubscribe Confirmation Email
export function generateUnsubscribeConfirmationEmail(params: {
  appUrl: string;
}): RenderedEmail {
  const safeAppUrl = escapeHtml(params.appUrl);
  const contentHtml = `
    <h1 style="margin:0 0 16px 0;font-size:22px;font-weight:700;line-height:1.3;color:#171717;text-align:center;">
      You've Been Unsubscribed
    </h1>
    <p style="margin:0 0 14px 0;font-size:15px;line-height:1.65;color:#404040;">Hi,</p>
    <p style="margin:0 0 16px 0;font-size:15px;line-height:1.65;color:#404040;">
      This confirms that your email address has been removed from <strong style="color:#171717;">Insights by Pamilerin Ajagbe</strong>. You will no longer receive newsletter notifications.
    </p>
    <p style="margin:0 0 20px 0;font-size:15px;line-height:1.65;color:#404040;">
      If you ever want to rejoin in the future, you can subscribe again at any time from my website.
    </p>
    ${renderSecondaryCtaButton('Visit Blog', `${params.appUrl}/blog`)}
  `;

  const html = generateEmailWrapper({
    title: 'Unsubscribed — Insights by Pamilerin Ajagbe',
    preheader: 'You have been unsubscribed from Insights by Pamilerin Ajagbe.',
    contentHtml,
    footerHtml: `<p style="margin:0;color:#666666;">Sent from <a href="${safeAppUrl}" style="color:#873EFF;text-decoration:underline;">japarmysholly.dev</a></p>`,
    appUrl: params.appUrl,
  });

  const text = [
    "You've Been Unsubscribed — Insights by Pamilerin Ajagbe",
    '',
    'Hi,',
    '',
    'This confirms that your email address has been removed from Insights by Pamilerin Ajagbe.',
    'You will no longer receive newsletter notifications.',
    '',
    `If you ever change your mind, you can resubscribe anytime at ${params.appUrl}`,
    '',
    '— Pamilerin Ajagbe',
  ].join('\n');

  return { html, text };
}

// 6. Contact Form Notification
export function generateContactNotificationEmail(params: {
  name: string;
  email: string;
  message: string;
  appUrl?: string;
}): RenderedEmail {
  const safeName = escapeHtml(params.name);
  const safeEmail = escapeHtml(params.email);
  const safeMessage = escapeHtml(params.message).replace(/\n/g, '<br/>');

  const contentHtml = `
    <p style="margin:0 0 8px 0;font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#873EFF;">
      Portfolio Contact Form
    </p>
    <h1 style="margin:0 0 20px 0;font-size:21px;font-weight:700;line-height:1.3;color:#171717;">
      New Portfolio Inquiry
    </h1>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F8F8FA;border:1px solid #EAEAEA;border-radius:12px;margin:0 0 18px 0;">
      <tr>
        <td style="padding:16px 20px;font-size:14px;line-height:1.7;color:#404040;">
          <strong style="color:#171717;">Name:</strong> ${safeName}<br />
          <strong style="color:#171717;">Email:</strong> <a href="mailto:${safeEmail}" style="color:#873EFF;text-decoration:underline;">${safeEmail}</a>
        </td>
      </tr>
    </table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFFFFF;border:1px solid #EAEAEA;border-radius:12px;">
      <tr>
        <td style="padding:18px 20px;font-size:15px;line-height:1.65;color:#171717;">
          ${safeMessage}
        </td>
      </tr>
    </table>
  `;

  const html = generateEmailWrapper({
    title: `New Portfolio Inquiry from ${params.name}`,
    preheader: `Message from ${params.name} (${params.email})`,
    contentHtml,
    appUrl: params.appUrl,
  });

  const text = [
    `New Portfolio Inquiry from ${params.name}`,
    `Email: ${params.email}`,
    '',
    params.message,
  ].join('\n');

  return { html, text };
}

export function generateContactNotificationHtml(params: {
  name: string;
  email: string;
  message: string;
}): string {
  return generateContactNotificationEmail(params).html;
}

// 7. SMTP Verification / Diagnostic Email
export function generateSmtpVerificationEmail(params: {
  appUrl: string;
  smtpHost: string;
  smtpPort: number;
}): RenderedEmail {
  const safeHost = escapeHtml(params.smtpHost);
  const contentHtml = `
    <p style="margin:0 0 8px 0;font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#873EFF;">
      System Diagnostic
    </p>
    <h1 style="margin:0 0 16px 0;font-size:21px;font-weight:700;line-height:1.3;color:#171717;">
      SMTP Delivery Verified
    </h1>
    <p style="margin:0 0 16px 0;font-size:15px;line-height:1.65;color:#404040;">
      This verification email confirms that your portfolio backend is authenticated and delivering white-theme HTML and plain-text emails through Namecheap SMTP.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F8F8FA;border:1px solid #EAEAEA;border-radius:12px;">
      <tr>
        <td style="padding:16px 20px;font-size:14px;line-height:1.75;color:#404040;">
          <strong style="color:#171717;">SMTP Server:</strong> ${safeHost}:${params.smtpPort} (SSL/TLS)<br />
          <strong style="color:#171717;">Template Theme:</strong> White Background (Email-Safe Table HTML)<br />
          <strong style="color:#171717;">Subscribers Contacted:</strong> 0 (Admin Diagnostic Only)
        </td>
      </tr>
    </table>
    ${renderPrimaryCtaButton('Open Portfolio', params.appUrl)}
  `;

  const html = generateEmailWrapper({
    title: 'SMTP Delivery Verified — Pamilerin Ajagbe',
    preheader: `Verified SMTP delivery via ${params.smtpHost}:${params.smtpPort}.`,
    contentHtml,
    appUrl: params.appUrl,
  });

  const text = [
    'SMTP Delivery Verified — Pamilerin Ajagbe',
    '',
    `SMTP Server: ${params.smtpHost}:${params.smtpPort} (SSL/TLS)`,
    'Template Theme: White Background (Email-Safe Table HTML)',
    'Subscribers Contacted: 0 (Admin Diagnostic Only)',
    '',
    `Portfolio: ${params.appUrl}`,
  ].join('\n');

  return { html, text };
}
