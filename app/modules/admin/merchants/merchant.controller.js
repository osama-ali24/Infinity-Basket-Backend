/**
 * Created by Bilal on 05/25/2018.
 */

const responseModule = require('../../../../config/response'),
    _ = require('lodash'),
    mongoose = require('mongoose'),
    asyncLib = require('async'),
    // moment = require('moment'),
    winston = require('winston'),
    Json2csvParser = require('json2csv').Parser,
    multer = require('../../../../config/multer'),
    userAccount = mongoose.model('accounts'),
    orders = mongoose.model('orders'),
    jsonKeys = require('../../socketIo/socket_keys'),
    lib = require('../../globals/global.library'),
    jsonNotification = require('./notificationMessage'),
    logger = require('../../logger/controller/logging.controller');

let getAllMerchants = (req, res, next) => {
    const offset = parseInt(_.trim(req.params.offset)) || 0,
        limit = parseInt(_.trim(req.params.limit)) || 20,
        search = _.trim(req.body.searchText) || '',
        status = _.trim(req.body.status);

    let filters = {
        'merchantData.name': {
            $regex: search,
            $options: 'i'
        },
        isMerchant: true
    };

    if (status == 'new') {
        let afilters = { 'merchantData.isAdminVerified': false, 'merchantData.isAdminRejected': false };
        Object.assign(filters, afilters);

    } else if (status == 'rejected') {
        // let afilters = { $or: [{ 'merchantData.isAdminVerified': false, 'merchantData.isAdminRejected': true }, { 'merchantData.isBlocked': true }] };

        let afilters = { 'merchantData.isAdminVerified': false, 'merchantData.isAdminRejected': true };
        Object.assign(filters, afilters);
    } else {
        let afilters = { 'merchantData.isAdminVerified': true, 'merchantData.isAdminRejected': false };
        Object.assign(filters, afilters);
    }
    let totalRecords = 0;
    userAccount.count(filters).then(count => {
        totalRecords = count;
        userAccount.find(filters).skip(offset).populate('merchantData.merchantTypeId').limit(limit).sort({ createdAt: -1 })
            .then((merchants) => {
                logger.createLog('info', 'normal', req.user.email + ' has fetched merchantData successfully', 'admin', req.user._id, {}, req.clientIp);
                responseModule.successResponse(res, {
                    success: 1,
                    message: 'Merchant fetched successfully.',
                    data: {
                        merchant: merchants,
                        totalRecords: totalRecords
                    }
                });
            }).catch(err => {
                logger.createLog('error', 'high', req.user.email + ' tried to fetch merchantData but failed', 'admin', req.user._id, { err }, req.clientIp);
                return next({ msgCode: 3314 });
            });
    });

};

let getMerchantDetails = (req, res, next) => {
    let filters = {
        _id: req.params.spId
    };
    return userAccount.findOne(filters).populate('merchantData.merchantTypeId merchantData.cityId').lean().then(merchant => {
        logger.createLog('info', 'normal', req.user.email + ' has fetched merchantData successfully', 'admin', req.user._id, {}, req.clientIp);
        responseModule.successResponse(res, {
            success: 1,
            message: 'Merchant details fetched successfully.',
            data: {
                merchant: merchant
            }
        });
    }).catch(err => {
        logger.createLog('error', 'high', req.user.email + ' tried to fetch merchantData but failed', 'admin', req.user._id, { err }, req.clientIp);

        return next({ msgCode: 3315 });
    });
};

let updateMerchantStatus = (req, res, next) => {
    const status = _.trim(req.body.status);
    const percentage = parseInt(req.body.percentage);
    let filters = {
        _id: req.body.spId
    };
    let fields = {};
    if (status == 'reject') {
        let afields = { 'merchantData.isAdminVerified': false, 'merchantData.isAdminRejected': true };
        Object.assign(fields, afields);
    } else if (status == 'block') {
        let afields = { 'merchantData.isBlocked': true };
        Object.assign(fields, afields);
    } else if (status == 'unblock') {
        let afields = { 'merchantData.isBlocked': false };
        Object.assign(fields, afields);
    } else if (status == 'percentage') {
        let afields = { 'merchantData.appChargesPercentage': percentage };
        Object.assign(fields, afields);
    } else if (status == 'accept') {
        let afields = {
            'merchantData.isAdminVerified': true,
            'merchantData.isAdminRejected': false,
            'merchantData.appChargesPercentage': percentage
        };
        Object.assign(fields, afields);
    } else {
        let afields = {
            'merchantData.isAdminVerified': true,
            'merchantData.isAdminRejected': false,
            'merchantData.appChargesPercentage': percentage
        };
        Object.assign(fields, afields);
    }
    asyncLib.parallel([
            updateUser => {
                if (status !== 'percentage') {
                    return userAccount.findOneAndUpdate(filters, fields, { new: true }).then(statusUpdated => {
                        if (statusUpdated) {
                            let socketNotificationData = {
                                spId: statusUpdated._id,
                                sound: 'default'
                            };
                            if (status === 'block') {
                                socketNotificationData.message = jsonNotification.merchantBlocked.en;
                                socketNotificationData.isBlocked = true;

                            }
                            if (status === 'unblock') {
                                socketNotificationData.message = jsonNotification.merchantUnBlocked.en;
                                socketNotificationData.isBlocked = false;

                            }
                            if (status === 'reject') {
                                socketNotificationData.message = jsonNotification.merchantRejected.en;
                                socketNotificationData.isAdminVerified = false;

                            }
                            if (status === 'accept') {
                                socketNotificationData.message = jsonNotification.merchantApproved.en;
                                socketNotificationData.isAdminVerified = true;

                            }
                            setTimeout(() => {
                                lib.sendSocketDataAndNotification(jsonKeys.merchantAccountApproved, null, statusUpdated._id, 'sp', socketNotificationData.message, socketNotificationData, socketNotificationData);
                                if (statusUpdated.merchantData.isBlocked === true) {
                                    statusUpdated.merchantData.sessions.forEach(function(element) {
                                        delete req.session[element.sessionId];
                                        req.sessionStore.destroy(element.sessionId, err => {
                                            if (err) {
                                                next(err);
                                            }
                                        });
                                    });
                                    let sessionFields = {
                                        'merchantData.sessions': []
                                    };
                                    userAccount.findOneAndUpdate(filters, { $set: sessionFields }, { new: true }).exec();
                                }
                            }, 5);
                            updateUser();
                        }
                    }).catch(err => {
                        winston.error(err);
                        return next({ msgCode: 3310 });
                    });
                } else {
                    updateUser();
                }
            },
            updatePercentage => {
                if (status === 'percentage') {
                    return userAccount.findOneAndUpdate(filters, fields).then(statusUpdated => {
                        if (statusUpdated) {
                            updatePercentage();
                        }
                    }).catch(err => {
                        winston.error(err);
                        return next({ msgCode: 3310 });
                    });
                } else {
                    updatePercentage();
                }
            }
        ],
        err => {
            if (err) {
                return next({ msgCode: 3316 });
            } else {
                responseModule.successResponse(res, {
                    success: 1,
                    message: 'Merchant status updated successfully.',
                    data: {}
                });
            }
        });
};
let getMerchantReports = (req, res, next) => {
    let search = _.trim(req.params.searchText) || '',
        filetrs = {
            'merchantData.name': {
                $regex: search,
                $options: 'i'
            },
            isMerchant: true
        };
    userAccount.find(filetrs, { 'merchantData.name': 1 }).then(Helpmates => {
        if (Helpmates) {
            logger.createLog('info', 'normal', req.user.email + ' has fetched merchantData name successfully', 'admin', req.user._id, {}, req.clientIp);
            responseModule.successResponse(res, {
                success: 1,
                message: 'Merchant fetched successfully',
                data: Helpmates
            });
        } else {
            logger.createLog('info', 'normal', req.user.email + ' has fetched merchantData successfully', 'admin', req.user._id, {}, req.clientIp);
            responseModule.successResponse(res, {
                success: 1,
                message: 'No merchantData found.',
                data: Helpmates
            });
        }
    }).catch(err => {
        winston.error(err);
        return next({ msgCode: 3305 });
    });
};
let getMerchantReportDetails = (req, res, next) => {
    let spId = _.trim(req.body.spId),
        endDate = req.body.endDate,
        startDate = req.body.startDate;
    return orders.aggregate([{
            $match: {
                merchantId: mongoose.Types.ObjectId(spId),
                status: 7,
                'orderDateTimes.endTime': { $gte: startDate, $lte: endDate + 86400 }
            }
        },
        {
            $group: {
                _id: 'earning',
                totalAmount: {
                    $sum: '$amounts.totalAmount'
                },
                totalEarning: {
                    $sum: {
                        $subtract: ['$amounts.orderAmount', '$amounts.appChargesAmount']
                    }
                },
                reports: {
                    $push: {
                        totalEarnings: '$amounts.totalAmount',
                        orderAmount: {
                            $subtract: ['$amounts.orderAmount', '$amounts.appChargesAmount']
                        },
                        orderDate: '$orderDateTimes.orderDate',
                    }
                }
            }
        }
    ]).then(result => {
        if (result.length > 0) {
            responseModule.successResponse(res, {
                success: 1,
                message: 'Merchant details fetched successfully.',
                data: {
                    merchantEarning: result
                }
            });
            logger.createLog('info', 'normal', req.user.email + ' has fetched sp successfully', 'admin', req.user._id, {}, req.clientIp);
        } else {
            responseModule.successResponse(res, {
                success: 1,
                message: 'No Merchant\'s earning found within specified date.',
                data: {
                    merchantEarning: []
                }
            });
            logger.createLog('info', 'normal', req.user.email + ' has fetched sp successfully', 'admin', req.user._id, {}, req.clientIp);
        }

    }).catch(err => {
        winston.error(err);
        logger.createLog('error', 'high', 'err', req.user.userType, req.user._id, {}, req.clientIp);
        return next({ msgCode: 3305 });
    });
};


let getMerchantCSV = (req, res, next) => {
    const status = _.trim(req.body.status);
    let filters = {
        isMerchant: true
    };

    if (status == 'new') {
        let afilters = { 'merchantData.isAdminVerified': false, 'merchantData.isAdminRejected': false };
        Object.assign(filters, afilters);

    } else if (status == 'rejected') {
        let afilters = { 'merchantData.isAdminVerified': false, 'merchantData.isAdminRejected': true };
        Object.assign(filters, afilters);
    } else {
        let afilters = { 'merchantData.isAdminVerified': true, 'merchantData.isAdminRejected': false };
        Object.assign(filters, afilters);
    }

    return userAccount.find(filters).populate('merchantData.cityId merchantData.merchantTypeId merchantData.bankId').then(orderFound => {
        if (orderFound) {
            if (orderFound.length > 0) {
                // const fields = ['merchantData.name', 'email', 'merchantData.phoneNumber',
                //     'merchantData.address', 'merchantData.cityId.name', 'merchantData.appChargesPercentage',
                //     'merchantData.merchantTypeId.name', 'merchantData.bankId.name', 'merchantData.bankInfo.accountTitle',
                //     'merchantData.bankInfo.accountNumber'
                // ];

                const fields = [{ label: 'Name', value: 'merchantData.name', default: '' },
                    { label: 'Email', value: 'email', default: '' },
                    { label: 'Phone Number', value: 'merchantData.phoneNumber', default: '' },
                    { label: 'Address', value: 'merchantData.address', default: '' },
                    { label: 'City Name', value: 'merchantData.cityId.name', default: '' },
                    { label: 'Application Charges Percentage', value: 'merchantData.appChargesPercentage', default: '' },
                    // { label: 'Merchant Type', value: 'merchantData.merchantTypeId.name', default: '' },
                    // { label: 'Bank', value: 'merchantData.bankId.name', default: '' },
                    // { label: 'Account Title', value: 'merchantData.bankInfo.accountTitle', default: '' },
                    // { label: 'Account Number', value: 'merchantData.bankInfo.accountNumber', default: '' },
                ];

                const opts = { fields };
                const parser = new Json2csvParser(opts);
                const csv = parser.parse(orderFound);

                multer.uploadCSVFile(config.aws.s3.CSVFiles, 'merchantList.csv', csv).then(file => {
                    return responseModule.successResponse(res, {
                        success: 1,
                        message: 'merchants fetched successfully.',
                        data: {
                            orderFileUrl: file.Location
                        }
                    });
                });

            } else {
                responseModule.successResponse(res, {
                    success: 1,
                    message: 'No orders found.',
                    data: {
                        orders: {}
                    }
                });
            }
        } else {
            return next({ msgCode: 9125 });
        }
    }).catch(err => {
        return next(err);
    });
};

module.exports = {
    getAllMerchants,
    getMerchantDetails,
    updateMerchantStatus,
    getMerchantReports,
    getMerchantReportDetails,
    getMerchantCSV
};