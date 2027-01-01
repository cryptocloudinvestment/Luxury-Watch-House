export type ReceiptClassification = 'bank_receipt' | 'unrelated' | 'uncertain';

export type ReceiptBankCategory =
  | 'nigerian_bank'
  | 'nigerian_fintech'
  | 'international_bank'
  | 'unknown'
  | 'not_a_bank_receipt';

export type ReceiptConfidence = 'high' | 'medium' | 'low';

export interface ReceiptScreeningResult {
  classification: ReceiptClassification;
  approved: boolean;
  detectedBankName: string;
  bankCategory: ReceiptBankCategory;
  confidence: ReceiptConfidence;
  reason: string;
}

export interface ReceiptVerificationResponse extends ReceiptScreeningResult {
  verificationToken?: string;
}

const REJECTION_MESSAGE =
  'This image does not appear to be a bank-transfer receipt. Please upload a clear screenshot of your transfer confirmation.';
const RETRY_MESSAGE =
  'This image may be a bank receipt, but it is not clear enough to screen. Please upload a clearer image or try again.';
const TEMPORARY_ERROR_MESSAGE =
  'Receipt verification is temporarily unavailable. Please try again in a moment.';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isClassification(value: unknown): value is ReceiptClassification {
  return value === 'bank_receipt' || value === 'unrelated' || value === 'uncertain';
}

function isConfidence(value: unknown): value is ReceiptConfidence {
  return value === 'high' || value === 'medium' || value === 'low';
}

function getCategory(value: unknown): ReceiptBankCategory {
  return value === 'nigerian_bank' ||
    value === 'nigerian_fintech' ||
    value === 'international_bank' ||
    value === 'unknown'
    ? value
    : 'unknown';
}

function getReason(value: unknown, classification: ReceiptClassification): string {
  if (typeof value === 'string' && value.trim()) return value.trim().slice(0, 300);
  if (classification === 'unrelated') return REJECTION_MESSAGE;
  if (classification === 'uncertain') return RETRY_MESSAGE;
  return 'A bank-transfer receipt image is ready for admin review.';
}

export function parseReceiptScreeningOutput(jsonText: string): ReceiptScreeningResult {
  const parsed: unknown = JSON.parse(jsonText);
  if (!isRecord(parsed) || !isClassification(parsed.classification)) {
    throw new Error('Receipt checker returned an invalid classification.');
  }

  const classification = parsed.classification;
  const approved = classification === 'bank_receipt';
  return {
    classification,
    approved,
    detectedBankName:
      approved && typeof parsed.detectedBankName === 'string'
        ? parsed.detectedBankName.trim().slice(0, 80)
        : '',
    bankCategory: approved ? getCategory(parsed.bankCategory) : 'not_a_bank_receipt',
    confidence: isConfidence(parsed.confidence) ? parsed.confidence : 'low',
    reason: getReason(parsed.reason, classification),
  };
}

export function parseReceiptVerificationResponse(
  status: number,
  body: unknown,
): ReceiptVerificationResponse {
  const response = isRecord(body) ? body : {};
  const error = typeof response.error === 'string' ? response.error : '';

  if (
    status === 422 &&
    response.classification === 'unrelated' &&
    response.approved === false
  ) {
    return {
      classification: 'unrelated',
      approved: false,
      detectedBankName: '',
      bankCategory: 'not_a_bank_receipt',
      confidence: isConfidence(response.confidence) ? response.confidence : 'low',
      reason: getReason(response.reason || error, 'unrelated'),
    };
  }

  if (status !== 200) {
    throw new Error(error || TEMPORARY_ERROR_MESSAGE);
  }

  if (response.classification !== 'bank_receipt' || response.approved !== true) {
    throw new Error(error || TEMPORARY_ERROR_MESSAGE);
  }

  return {
    classification: 'bank_receipt',
    approved: true,
    detectedBankName:
      typeof response.detectedBankName === 'string' ? response.detectedBankName : '',
    bankCategory: getCategory(response.bankCategory),
    confidence: isConfidence(response.confidence) ? response.confidence : 'low',
    reason: getReason(response.reason, 'bank_receipt'),
    verificationToken:
      typeof response.verificationToken === 'string' ? response.verificationToken : undefined,
  };
}

export const RECEIPT_SCREENING_MESSAGES = {
  retry: RETRY_MESSAGE,
  temporaryError: TEMPORARY_ERROR_MESSAGE,
};
