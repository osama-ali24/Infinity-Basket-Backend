/**
 * Created by Majid on 1/16/2018.
 */

const responseModule = require('../../../../config/response'),
    _ = require('lodash'),
    mongoose = require('mongoose'),
    winston = require('winston'),
    userAccount = mongoose.model('accounts'),
    orders = mongoose.model('orders'),
    Json2csvParser = require('json2csv').Parser,
    multer = require('../../../../config/multer'),
    jsonKeys = require('../../socketIo/socket_keys'),
    lib = require('../../globals/global.library'),
    jsonNotification = require('./notificationMessage'),
    logger = require('../../logger/controller/logging.controller');

const resultObject = {
    success: 1,
    message: '',
    data: ''
};

let getAllSp = (req, res, next) => {
    const offset = parseInt(_.trim(req.params.offset)) || 0,
        limit = parseInt(_.trim(req.params.limit)) || 20,
        search = _.trim(req.body.searchText) || '',
        status = _.trim(req.body.status);

    let filters = {
        $or: [{
                'spData.firstName': {
                    $regex: search,
                    $options: 'i'
                }
            },
            {
                'spData.lastName': {
                    $regex: search,
                    $options: 'i'
                }
            }
        ],
        isSP: true

    };

    if (status == 'new') {
        let afilters = { 'spData.isAdminVerified': false, 'spData.isAdminRejected': false };
        Object.assign(filters, afilters);

    } else if (status == 'rejected') {
        let afilters = { 'spData.isAdminVerified': false, 'spData.isAdminRejected': true };
        Object.assign(filters, afilters);
    } else if (status == 'backup') {
        let afilters = { 'spData.isAdminVerified': true, 'spData.isAdminRejected': false, 'spData.type': 0 };
        Object.assign(filters, afilters);
    } else {
        let afilters = { 'spData.isAdminVerified': true, 'spData.isAdminRejected': false, 'spData.type': 1 };
        Object.assign(filters, afilters);
    }

    let fields = {};
    let totalRecords = 0;
    userAccount.count(filters).then(count => {
        totalRecords = count;
        userAccount.find(filters, fields).skip(offset).limit(limit).sort({ createdAt: -1 })
            .then((sp) => {
                logger.createLog('info', 'normal', req.user.email + ' has fetched sp successfully', 'admin', req.user._id, {}, req.clientIp);
                responseModule.successResponse(res, {
                    success: 1,
                    message: 'Driver fetched successfully.',
                    data: {
                        sp: sp,
                        totalRecords: totalRecords
                    }
                });
            }).catch(err => {
                logger.createLog('error', 'high', req.user.email + ' tried to get all sp but failed', 'admin', req.user._id, { err }, req.clientIp);
                return next({ msgCode: 4414 });
            });
    });

};

let getSpDetails = (req, res, next) => {
    let filters = {
        _id: req.params.spId
    };
    return userAccount.findOne(filters).populate('spData.vehicleType spData.bankId').lean().then(sp => {

        if (sp && sp.spData && sp.spData.documents) {
            if (sp.spData.documents.drivingLicenseFront) {
                sp.spData.documents.drivingLicenseFront = sp.spData.documents.drivingLicenseFront.replace('300X300', '1000X1000');
            }

            if (sp.spData.documents.identityDocumentFront) {
                sp.spData.documents.identityDocumentFront= sp.spData.documents.identityDocumentFront.replace('300X300', '1000X1000');
            }

            if (sp.spData.documents.identityDocumentBack) {
                sp.spData.documents.identityDocumentBack= sp.spData.documents.identityDocumentBack.replace('300X300', '1000X1000');
            }

            if (sp.spData.documents.drivingLicenseBack) {
                sp.spData.documents.drivingLicenseBack= sp.spData.documents.drivingLicenseBack.replace('300X300', '1000X1000');
            }

        }

        logger.createLog('info', 'normal', req.user.email + ' has fetched sp successfully', 'admin', req.user._id, {}, req.clientIp);
        responseModule.successResponse(res, {
            success: 1,
            message: 'Driver details fetched successfully.',
            data: {
                sp: sp
            }
        });
    }).catch(err => {
        logger.createLog('error', 'high', req.user.email + ' tried to get detail of sp but failed', 'admin', req.user._id, { err }, req.clientIp);

        return next({ msgCode: 4415 });
    });
};

let updateSpStatus = (req, res, next) => {
    const status = _.trim(req.body.status);
    let filters = {
        _id: req.body.spId
    };
    let fields = {};
    if (status == 'reject') {
        let afields = { 'spData.isAdminVerified': false, 'spData.isAdminRejected': true };
        Object.assign(fields, afields);
    } else if (status == 'block') {
        let afields = { 'spData.isBlocked': true };
        Object.assign(fields, afields);
    } else if (status == 'unblock') {
        let afields = { 'spData.isBlocked': false };
        Object.assign(fields, afields);
    } else if (status == 'accept') {
        let afields = {
            'spData.isAdminVerified': true,
            'spData.isAdminRejected': false,
        };
        Object.assign(fields, afields);
    } else if (status == 'regular') {
        let afields = { 'spData.type': 1 };
        Object.assign(fields, afields);
    } else if (status == 'backup') {
        let afields = { 'spData.type': 0 };
        Object.assign(fields, afields);
    } else {
        let afields = {
            'spData.isAdminVerified': true,
            'spData.isAdminRejected': false,
        };
        Object.assign(fields, afields);
    }

    return userAccount.findOneAndUpdate(filters, fields, { new: true }).then(statusUpdated => {
        if (statusUpdated) {
            let socketNotificationData = {
                spId: statusUpdated._id,
                sound: 'default'
            };
            if (status === 'block') {
                socketNotificationData.message = jsonNotification.spBlocked.en;
                socketNotificationData.isBlocked = true;
            }
            if (status === 'unblock') {
                socketNotificationData.message = jsonNotification.spUnBlocked.en;
                socketNotificationData.isBlocked = false;

            }
            if (status === 'reject') {
                socketNotificationData.message = jsonNotification.spRejected.en;
                socketNotificationData.isAdminVerified = false;
            }
            if (status === 'accept') {
                socketNotificationData.message = jsonNotification.spApproved.en;
                socketNotificationData.isAdminVerified = true;
            }
            if (status == 'regular') {
                socketNotificationData.message = jsonNotification.spRegular.en;
            }
            if (status == 'backup') {
                socketNotificationData.message = jsonNotification.spBackup.en;
            }
            setTimeout(() => {
                lib.sendSocketDataAndNotification(jsonKeys.spAccountApproved, null, statusUpdated._id, 'sp', socketNotificationData.message, socketNotificationData, socketNotificationData);
                if (statusUpdated.spData.isBlocked === true) {
                    delete req.session[statusUpdated.spData.sessionId];
                    req.sessionStore.destroy(statusUpdated.spData.sessionId, err => {
                        if (err) {
                            next(err);
                        } else {
                            let sessionFields = {
                                'spData.sessionId': ""
                            };
                            userAccount.findOneAndUpdate(filters, { $set: sessionFields }, { new: true }).exec();
                        }
                    });
                }
            }, 5);
            responseModule.successResponse(res, {
                success: 1,
                message: 'Driver status updated successfully.',
                data: {}
            });
        }

    }).catch(err => {
        winston.error(err);
        return next({ msgCode: 4410 });
    });
};
let getSpReports = (req, res, next) => {
    userAccount.aggregate([{
            $match: {
                isSP: true,
                'spData.isAdminVerified': true,
            }
        },
        {
            $project: {
                fullName: {
                    $concat: [
                        '$spData.firstName',
                        ' ',
                        '$spData.lastName'
                    ]
                }
            }
        }
    ]).then(riders => {
        if (riders) {
            logger.createLog('info', 'normal', req.user.email + ' has fetched sp name successfully', 'admin', req.user._id, {}, req.clientIp);
            responseModule.successResponse(res, {
                success: 1,
                message: 'SP fetched successfully',
                data: riders
            });
        } else {
            logger.createLog('info', 'normal', req.user.email + ' has fetched sp successfully', 'admin', req.user._id, {}, req.clientIp);
            responseModule.successResponse(res, {
                success: 1,
                message: 'No Sp found.',
                data: riders
            });
        }
    }).catch(err => {
        winston.error(err);
        return next({ msgCode: 4405 });
    });
};

let getSpReportDetails = (req, res, next) => {
    let spId = _.trim(req.body.spId),
        endDate = req.body.endDate,
        startDate = req.body.startDate;
    return orders.aggregate([{
            $match: {
                spId: mongoose.Types.ObjectId(spId),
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
                    $sum: '$amounts.deliveryAmount'
                },
                reports: {
                    $push: {
                        totalEarnings: '$amounts.totalAmount',
                        orderAmount: '$amounts.deliveryAmount',
                        orderDate: '$orderDateTimes.orderDate'
                    }
                }
            }
        },
    ]).then(result => {
        if (result.length > 0) {
            responseModule.successResponse(res, {
                success: 1,
                message: 'Driver details fetched successfully.',
                data: {
                    spEarning: result
                }
            });
            logger.createLog('info', 'normal', req.user.email + ' has fetched sp successfully', 'admin', req.user._id, {}, req.clientIp);
        } else {
            responseModule.successResponse(res, {
                success: 1,
                message: 'No Driver\'s earning found within specified date.',
                data: {
                    spEarning: []
                }
            });
            logger.createLog('info', 'normal', req.user.email + ' has fetched sp successfully', 'admin', req.user._id, {}, req.clientIp);
        }

    }).catch(err => {
        winston.error(err);
        logger.createLog('error', 'high', 'err', req.user.userType, req.user._id, {}, req.clientIp);
        return next({ msgCode: 4405 });
    });
};

let getBackupDrivers = (req, res, next) => {
    const orderId = _.trim(req.body.orderId);

    let filters = {
        isSP: true,
        'spData.type': 0,
        'spData.isOnline': true,
        'spData.isBlocked': false,
        'spData.isAdminVerified': true,
        'spData.vehiclePlateNumber': { $ne: '' },
        'spData.documents.identityDocumentTypeId': { $ne: null },
        'spData.vehicleType': { $ne: null },
        $and: [{ 'spData.sessionId': { $ne: '' } }, { 'spData.sessionId': { $ne: null } }],
        'spData.currentOrders': { $gte: 0, $lt: 5 }
    };

    return orders.findOne({ _id: orderId }).then(orderFound => {
        if (orderFound) {
            return userAccount.find(filters, { 'spData.firstName': 1, 'spData.lastName': 1 }).sort({ createdAt: -1 })
        } else {
            throw { msgCode: 33001 };
        }
    }).then(spsFound => {
        logger.createLog('info', 'normal', req.user.email + ' has fetched sp successfully', 'admin', req.user._id, {}, req.clientIp);
        return responseModule.successResponse(res, {
            success: 1,
            message: 'Driver fetched successfully.',
            data: {
                sp: spsFound
            }
        });
    }).catch(err => {
        console.log(err)
        logger.createLog('error', 'high', req.user.email + ' tried to get all sp but failed', 'admin', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 4414 });
    });
};

let getSPCSV = (req, res, next) => {
    const status = _.trim(req.body.status);
    let filters = {
        isSP: true
    };

    if (status == 'new') {
        let afilters = { 'spData.isAdminVerified': false, 'spData.isAdminRejected': false };
        Object.assign(filters, afilters);

    } else if (status == 'rejected') {
        let afilters = { 'spData.isAdminVerified': false, 'spData.isAdminRejected': true };
        Object.assign(filters, afilters);
    } else if (status == 'backup') {
        let afilters = { 'spData.isAdminVerified': true, 'spData.isAdminRejected': false, 'spData.type': 0 };
        Object.assign(filters, afilters);
    } else {
        let afilters = { 'spData.isAdminVerified': true, 'spData.isAdminRejected': false, 'spData.type': 1 };
        Object.assign(filters, afilters);
    }

    return userAccount.find(filters).populate('spData.bankId').then(orderFound => {
        if (orderFound) {
            if (orderFound.length > 0) {
                const fields = [{ label: 'First Name', value: 'spData.firstName', default: '' },
                    { label: 'Last Name', value: 'spData.lastName', default: '' },
                    { label: 'Email', value: 'email', default: '' },
                    { label: 'Phone Number', value: 'spData.phoneNumber', default: '' },
                    // { label: 'Bank', value: 'spData.bankId.name', default: '' },
                    // { label: 'Account Title', value: 'spData.bankInfo.accountTitle', default: '' },
                    // { label: 'Account Number', value: 'spData.bankInfo.accountNumber', default: '' }
                ];
                const opts = { fields };
                const parser = new Json2csvParser(opts);
                const csv = parser.parse(orderFound);

                multer.uploadCSVFile(config.aws.s3.CSVFiles, 'driverList.csv', csv).then(file => {
                    return responseModule.successResponse(res, {
                        success: 1,
                        message: 'Drivers fetched successfully.',
                        data: {
                            orderFileUrl: file.Location
                        }
                    });
                });

            } else {
                responseModule.successResponse(res, {
                    success: 1,
                    message: "No orders found.",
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
    getAllSp,
    getSpDetails,
    updateSpStatus,
    getSpReports,
    getSpReportDetails,
    getBackupDrivers,
    getSPCSV,
};
