export const validateReattempt = (date, slot) => {
    if (!date || !slot) {
        return {
            valid: false,
            message: "Date and slot are required"
        };
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return {
            valid: false,
            message: "Date must be in YYYY-MM-DD format"
        };
    }

    const requestedDate = new Date(`${date}T00:00:00Z`);

    if (
        Number.isNaN(requestedDate.getTime()) ||
        requestedDate.toISOString().slice(0, 10) !== date
    ) {
        return {
            valid: false,
            message: "Invalid delivery date"
        };
    }

    const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());

    const todayUTC = Date.parse(`${today}T00:00:00Z`);
    const requestedUTC = Date.parse(`${date}T00:00:00Z`);

    const dayDifference =
        (requestedUTC - todayUTC) / 86400000;

    if (dayDifference < 0 || dayDifference > 3) {
        return {
            valid: false,
            message: "Delivery date must be within the next 3 days"
        };
    }

    if (requestedDate.getUTCDay() === 0) {
        return {
            valid: false,
            message: "Sunday delivery is not available"
        };
    }

    if (!["morning", "afternoon", "evening"].includes(slot)) {
        return {
            valid: false,
            message: "Slot must be morning, afternoon or evening"
        };
    }

    return {
        valid: true,
        message: "Reattempt details are valid"
    };
};