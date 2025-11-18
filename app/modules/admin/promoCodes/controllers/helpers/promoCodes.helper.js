const moment = require('moment'),
    winston = require('winston'),
    mongoose = require('mongoose'),
    promoCodes = mongoose.model('promoCodes');

let isValidPromoCodeDetails = (req, res, next) => {
    let startDate = req.body.startDate,
        expiryDate = req.body.expiryDate,
        // maxDiscount = req.body.maxDiscount,
        promoType = req.body.promoType,
        userType = req.body.userType,
        applicantType = req.body.applicantType,
        lastOrderAmount = req.body.lastOrderAmount,
        numberOfApplications = req.body.numberOfApplications,
        percentage = req.body.percentage,
        status = req.body.status || 0;

    let promodDate = moment.unix(startDate).format('DD-MMM-YYYY');
    let startOfDate = moment(promodDate, 'DD-MMM-YYYY').utc().set({ 'hour': 0, 'minute': 0, 'second': 0 });
    // let endOfDate = moment().utc().set({ 'hour': 23, 'minute': 59, 'second': 59 });

    if (startDate < startOfDate.unix() || expiryDate < startOfDate.unix()) {
        return next({ msgCode: 8018 });
    }

    if (expiryDate < moment(startDate * 1000).add(6, 'hours').unix()) {
        return next({ msgCode: 8022 });
    }

    // if (!maxDiscount || maxDiscount < 0) {
    //     return next({ msgCode: 8008 });
    // }   

    if (promoType < 0 || promoType > 1) {
        return next({ msgCode: 8010 });
    }

    if (applicantType < 0 || applicantType > 4) {
        return next({ msgCode: 8012 });
    }

    if (numberOfApplications < 0) {
        return next({ msgCode: 8014 });
    }

    if (promoType === 1 && (percentage < 0 || percentage > 100)) {
        return next({ msgCode: 8017 });
    }

    if ((applicantType === 2 || applicantType === 3) && lastOrderAmount < 1) {
        return next({ msgCode: 8021 });
    }

    if (status < 0 || status > 1) {
        return next({ msgCode: 8028 });
    }

    if (userType < 1 || userType > 2) {
        return next({ msgCode: 8032 });
    }

    return next();
};

let isPromoCodeAlreadyActive = (req, res, next) => {
    return promoCodes.findOne({ $or: [{ status: 0 }, { status: 1 }], code: req.body.code }, { _id: 1 }).then((isPomoCodeExists) => {
        req.isPromoCodeExists = isPomoCodeExists;
        return next();
    }).catch(err => {
        winston.error(err);
        return next({ msgCode: 8029 });
    });
};

let isPromoCodeExist = (req, res, next) => {
    return promoCodes.findOne({
        _id: req.body.promoCodeId,
        status: { $ne: 3 }
    }, { _id: 1, status: 1 }).then(isPromoCodeExists => {
        if (!isPromoCodeExists) {
            return next({ msgCode: 8025 });
        }

        if (isPromoCodeExists.status === 2) {
            return next({ msgCode: 8026 });
        }
        req.promoCode = isPromoCodeExists;
        return next();
    }).catch(err => {
        winston.error(err);
        return next({ msgCode: 8029 });
    });
};

let isValidPromoCodeStatus = (req, res, next) => {
    if (req.body.status === 3 || req.body.status === 4) {
        return next({ msgCode: 8028 });
    }
    return next();
};

module.exports = {
    isValidPromoCodeDetails,
    isPromoCodeAlreadyActive,
    isPromoCodeExist,
    isValidPromoCodeStatus
};