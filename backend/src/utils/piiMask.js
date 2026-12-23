export const maskPII = (message) => {
    if (typeof message !== "string") {
        return "";
    }

    let maskedMessage = message;

    // Mask Indian mobile numbers
    maskedMessage = maskedMessage.replace(
        /(?<!\d)(?:\+91[\s-]?)?[6-9]\d{9}(?!\d)/g,
        "[PHONE_NUMBER]"
    );
    // Mask email addresses
    maskedMessage = maskedMessage.replace(
        /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
        "[EMAIL_ADDRESS]"
    );
    // Mask 6-digit Indian pincodes
    maskedMessage = maskedMessage.replace(
        /\b\d{6}\b/g,
        "[PINCODE]"
    );

    return maskedMessage;
};