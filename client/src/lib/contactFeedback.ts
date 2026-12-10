export type ContactFeedbackState = {
  type: 'idle' | 'success' | 'warning' | 'error';
  text: string;
};

export interface ContactApiResponse {
  success: boolean;
  saved?: boolean;
  emailNotified?: boolean;
  message: string;
}

/**
 * Maps the backend /api/contact response into a distinct UI state:
 * - Full delivery (success=true & emailNotified!==false) -> green success banner
 * - Saved in MySQL but SMTP notification failed (saved=true & emailNotified=false) -> amber warning banner
 *   so visitors never see a false success and are clearly told not to double-submit.
 */
export function resolveContactFeedback(res: ContactApiResponse): ContactFeedbackState {
  if (res.saved === true && (res.emailNotified === false || !res.success)) {
    return {
      type: 'warning',
      text:
        res.message ||
        'Your enquiry has been saved, so you do not need to submit it again. However, the email notification could not be delivered right now.',
    };
  }

  if (!res.success) {
    return {
      type: 'error',
      text: res.message || 'Failed to send message. Please try again.',
    };
  }

  return {
    type: 'success',
    text: res.message || 'Your message has been transmitted successfully. I will respond shortly.',
  };
}
