/**
 * Created by Majid on 5/17/2018.
 */

const // NodeGeocoder = require('node-geocoder'),
// options = {
//     provider: 'google',
//     // Optional depending on the providers
//     httpAdapter: 'https', // Default
//     apiKey: config.googleMapsAPI, // for Mapquest, OpenCage, Google Premier
//     formatter: null // 'gpx', 'string', ...
// },
// geocoder = NodeGeocoder(options),
// passport = require('passport'),
    moment = require('moment'),
    mongoose = require('mongoose'),
    winston = require('winston'),
    _ = require('lodash'),
    asyncLib = require('async'),
    multer = require('../../../../config/multer'),
    // pushNotification = require('../../../../config/notifications'),
    responseModule = require('../../../../config/response'),
    globalLib = require('../../globals/global.library'),
    // userHelper = require('./helpers/user_accounts.helper'),
    logController = require('../../logger/controller/logging.controller'),
    accounts = mongoose.model('accounts'),
    banks = mongoose.model('banks'),
    vehicleTypes = mongoose.model('vehicleTypes'),
    settings = mongoose.model('settings'),
    orders = mongoose.model('orders');

let getVehicleTypes = (req, res, next) => {
    let filters = {},
        fields = { name: 1 };

    return vehicleTypes.find(filters, fields).then(vehicleTypesFound => {
        responseModule.successResponse(res, {
            success: 1,
            message: 'Vehicle types listing fetched successfully.',
            data: {
                vehicleTypes: vehicleTypesFound
            }
        });
    }).catch(err => {
        logController.createLog('error', 'high', 'Fetch vehicle types.', 'sp', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 40000 });
    });
};

let updateVehicleInfo = (req, res, next) => {
    const vehicleTypeId = _.trim(req.body.vehicleTypeId),
        vehiclePlateNumber = _.trim(req.body.vehiclePlateNumber);

    return vehicleTypes.findOne({ _id: vehicleTypeId }).then(vehicleTypeFound => {
        if (!vehicleTypeFound) {
            throw { msgCode: 40003 };
        }
        return accounts.findOne({ 'spData.vehiclePlateNumber': vehiclePlateNumber });

    }).then(vehiclePlateNumberFound => {
        if (vehiclePlateNumberFound && vehiclePlateNumberFound.email !== req.user.email) {
            throw { msgCode: 40014 };
        }
        if (vehiclePlateNumberFound && vehiclePlateNumberFound.email === req.user.email) {
            throw { msgCode: 40015 };
        }

        return accounts.findOneAndUpdate({ _id: req.user._id }, {
            'spData.vehicleType': vehicleTypeId,
            'spData.vehiclePlateNumber': vehiclePlateNumber
        }, { new: true });
    }).then(vehicleInfoUpdate => {
        if (vehicleInfoUpdate) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Documents updated successfully.',
                data: {}
            });
        } else {
            throw { msgCode: 40004 };
        }
    }).catch(err => {
        logController.createLog('error', 'high', 'Update vehicle info.', 'sp', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 40004 });
    });
};

let getIdentityDocumentTypes = (req, res, next) => {

    return settings.findOne({}, { identityDocumentTypes: 1 }).then((settingsFound) => {
        responseModule.successResponse(res, {
            success: 1,
            message: 'Identity document types list fetched successfully.',
            data: {
                identityDocumentTypes: settingsFound.identityDocumentTypes
            }
        });
    }).catch(err => {
        logController.createLog('error', 'high', 'Fetch identity document types.', 'sp', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 40005 });
    });
};

let uploadVerificationDocumentImage = (req, res, next) => {
    try {
        multer.resizeAndUpload(
            req.files[0].location,
            req.files[0].key.split('1000X1000/')[1],
            config.aws.s3.verificationDocumentsMediumResizeDirectory,
            config.aws.s3.verificationDocumentsSmallResizeDirectory,
            config.aws.s3.verificationDocumentsLargeResizeDirectory
        );

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Image uploaded successfully.',
            data: { url: req.files[0].location }
        });
    } catch (err) {
        winston.error(err);
        return next({ msgCode: 3001 });
    }
};

let updateVerificationDocuments = (req, res, next) => {
    const identityDocumentTypeId = _.trim(req.body.identityDocumentTypeId),
        identityDocumentFront = _.trim(req.body.identityDocumentFront),
        identityDocumentBack = _.trim(req.body.identityDocumentBack) || null,
        drivingLicenseFront = _.trim(req.body.drivingLicenseFront),
        drivingLicenseBack = _.trim(req.body.drivingLicenseBack) || null;

    let updateObject = {
        identityDocumentTypeId: identityDocumentTypeId,
        identityDocumentFront: identityDocumentFront,
        drivingLicenseFront: drivingLicenseFront
    };

    if (identityDocumentBack) {
        updateObject.identityDocumentBack = identityDocumentBack;
    }

    if (drivingLicenseBack) {
        updateObject.drivingLicenseBack = drivingLicenseBack;
    }

    return settings.findOne({ 'identityDocumentTypes._id': identityDocumentTypeId }).then(vehicleTypeFound => {
        if (vehicleTypeFound) {
            return accounts.findOneAndUpdate({ _id: req.user._id }, { $set: { 'spData.documents': updateObject } }, { new: true });
        } else {
            throw { msgCode: 40009 };
        }
    }).then(vehicleInfoUpdate => {
        if (vehicleInfoUpdate) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Documents updated successfully.',
                data: {}
            });
        } else {
            throw { msgCode: 40010 };
        }
    }).catch(err => {
        logController.createLog('error', 'high', 'Update verification document.', 'sp', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 40010 });
    });
};

let toggleDriverIsOnline = (req, res, next) => {
    let filter = { _id: req.user._id };

    accounts.findOneAndUpdate(filter, { $set: { 'spData.isOnline': req.body.isOnline } }, { new: true }, (err, acct) => {
        if (err) {
            logController.createLog('error', 'high', 'Toggle Online/Offline.', 'sp', req.user._id, { err }, req.clientIp);
            return next({ msgCode: 40013 });
        } else {
            if (acct) {
                let message = 'Offline successfuly';
                if (acct.spData.isOnline) {
                    message = 'Online successfuly';
                }

                return responseModule.successResponse(res, {
                    success: 1,
                    message: message,
                    data: { isOnline: acct.isOnline }
                });
            }
        }
    });
};

let getVerificationDocument = (req, res, next) => {
    let filter = { _id: req.user._id },
        settingObj = null;

    return settings.findOne({}).then(settingsFound => {
        if (settingsFound) {
            settingObj = settingsFound.identityDocumentTypes;
            return accounts.findOne(filter);
        } else {
            throw { msgCode: 31023 };
        }
    }).then(accountFound => {
        return responseModule.successResponse(res, {
            success: 1,
            message: 'Verification document fetched successfully.',
            data: {
                identityDocumentTypes: settingObj,
                documents: accountFound.spData.documents
            }
        });
    }).catch(err => {
        logController.createLog('error', 'high', 'Fetching verification document.', 'sp', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 40016 });
    });
};

let getWeeklyReports = (req, res, next) => {
    const offset = parseInt(_.trim(req.query.offset)) || 0,
        limit = parseInt(_.trim(req.query.limit)) || 1000,
        weekNumber = parseInt(req.query.weekNumber) || moment().week(),
        weekYear = parseInt(req.query.weekYear) || moment().year();

    let weekStart = moment([weekYear]).utc().week(weekNumber).startOf('isoWeek');
    let weekEnd = moment([weekYear]).utc().week(weekNumber).endOf('isoWeek');
    let weekPeriod = '';

    if (weekStart.month() === weekEnd.month()) {
        weekPeriod = weekStart.date() + '-' + weekEnd.date() + ' ' + weekEnd.format('MMMM');
    } else {
        weekPeriod = weekStart.date() + ' ' + weekStart.format('MMMM') + '-' + weekEnd.date() + ' ' + weekEnd.format('MMMM');
    }

    weekStart = moment([weekYear]).utc().week(weekNumber).startOf('isoWeek').unix();
    weekEnd = moment([weekYear]).utc().week(weekNumber).endOf('isoWeek').unix();

    let earningSum = 0,
        totalPlateFormAmount = 0,
        totalOrderAmount = 0;
    let count = 0,
        totalOrders = 10;

    let filter = {
        status: config.orderStatusesNumbers[7],
        'orderDateTimes.endTime': { $gte: weekStart, $lte: weekEnd },
        spId: req.user._id
    };
    let fields = { _id: 1, amounts: 1, userId: 1, orderDateTimes: 1, type: 1 };

    return orders.count(filter).then(count => {
        totalOrders = count;
        return orders.find(filter, fields).skip(offset).limit(limit).sort({ createdAt: -1 }).populate('userId', 'userData').lean();
    }).then(ordersFound => {
        if (ordersFound.length) {
            asyncLib.whilst(
                () => {
                    return count < ordersFound.length;

                },
                (loopCb) => {
                    let driverAmount = 0,
                        orderAmount = 0,
                        totalAmount = 0;

                    if (ordersFound[count].amounts.deliveryAmount && ordersFound[count].amounts.deliveryAppChargesAmount && parseInt(ordersFound[count].type) === 1) {
                        // driverAmount = parseFloat((ordersFound[count].amounts.deliveryAmount - ordersFound[count].amounts.deliveryAppChargesAmount).toFixed(2));
                        let findAllMerchants = ordersFound[count].amounts.merchantPricing.filter(data => {
                                return parseInt(data.status) === 1;
                            }),
                            actualAmount = 0;
                        findAllMerchants.forEach(element => {
                            actualAmount = actualAmount + parseFloat((element.driverAmount).toFixed(2));
                            earningSum += element.driverAmount;
                        });

                        if (ordersFound[count] && ordersFound[count].amounts && ordersFound[count].amounts.driverTipAmount) {
                            earningSum += ordersFound[count].amounts.driverTipAmount;
                            actualAmount += ordersFound[count].amounts.driverTipAmount;
                        }


                        orderAmount += ordersFound[count].amounts.orderAmount;
                        totalAmount += ordersFound[count].amounts.totalAmount;
                        driverAmount = actualAmount;
                    }

                    if (ordersFound[count].amounts.deliveryAmount && ordersFound[count].amounts.deliveryAppChargesAmount && parseInt(ordersFound[count].type) === 2) {
                        driverAmount = parseFloat((ordersFound[count].amounts.deliveryAmount).toFixed(2));
                        earningSum += driverAmount;

                        if (ordersFound[count] && ordersFound[count].amounts && ordersFound[count].amounts.driverTipAmount) {
                            earningSum += ordersFound[count].amounts.driverTipAmount;
                            driverAmount += ordersFound[count].amounts.driverTipAmount
                        }
                    }

                    totalPlateFormAmount += ordersFound[count].amounts.deliveryAppChargesAmount;
                    totalOrderAmount += ordersFound[count].amounts.totalAmount;

                    ordersFound[count].userName = (ordersFound[count] && ordersFound[count].userId && ordersFound[count].userId.userData && ordersFound[count].userId.userData.firstName) || '' + ' ' + (ordersFound[count] && ordersFound[count].userId && ordersFound[count].userId.userData && ordersFound[count].userId.userData.lastName) || '';
                    ordersFound[count].orderDateTime = ordersFound[count].orderDateTimes.orderDate;
                    ordersFound[count].deliveryAmount = driverAmount;
                    ordersFound[count].orderAmount = orderAmount;
                    ordersFound[count].totalAmount = totalAmount;
                    ordersFound[count].payToInfinity = totalAmount - driverAmount;
                    delete ordersFound[count].amounts;
                    delete ordersFound[count].orderDateTimes;
                    delete ordersFound[count].userId;
                    count++;
                    loopCb();
                },
                (err) => {
                    if (err) {
                        logController.createLog('error', 'high', 'Weekly reports', 'sp', req.user._id, { err }, req.clientIp);
                        return next({ msgCode: 40017 });
                    }

                    return responseModule.successResponse(res, {
                        success: 1,
                        response: 200,
                        message: 'Reports for week: ' + weekPeriod,
                        data: {
                            orders: ordersFound,
                            weekTitle: weekPeriod,
                            // totalPlateFormAmount,
                            totalOrderAmount,
                            riderEarnings: parseFloat(earningSum.toFixed(2)),
                            totalPlateFormAmount: parseFloat(totalOrderAmount.toFixed(2)) - parseFloat(earningSum.toFixed(2)),
                            totalOrders: totalOrders
                        }
                    });
                });
        } else {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'No orders found for week: ' + weekPeriod,
                data: {
                    orders: [],
                    weekTitle: weekPeriod,
                    riderEarnings: 0,
                    totalOrderAmount: 0,
                    totalOrders: 0,
                    totalPlateFormAmount: 0
                }
            });
        }
    }).catch((err) => {
        logController.createLog('error', 'high', 'Weekly reports', 'sp', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 40017 });
    });
};

let getTransactionDetails = (req, res, next) => {
    const orderId = _.trim(req.params.orderId);

    return orders.findOne({ _id: orderId }).populate('userId').then(orderFound => {
        if (orderFound) {
            let duration = moment.duration(orderFound.orderDateTimes.deliveredIn, 'minutes');
            if (orderFound && parseInt(orderFound.type) === 1) {
                let findAllMerchants = orderFound.amounts.merchantPricing.filter(data => {
                        return parseInt(data.status) === 1;
                    }),
                    actualAmount = 0,
                    totalAmount = 0,
                    orderAmount = 0,
                    totalPlateFormAmount = 0;
                findAllMerchants.forEach(element => {
                    actualAmount = actualAmount + parseFloat((element.driverAmount).toFixed(2));
                });

                totalAmount += orderFound.amounts.totalAmount;
                orderAmount += orderFound.amounts.orderAmount;
                totalPlateFormAmount += orderFound.amounts.deliveryAppChargesAmount;


                if (orderFound && orderFound.amounts && orderFound.amounts.driverTipAmount) {
                    actualAmount += orderFound.amounts.driverTipAmount;
                }

                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Order Transactions details fetched successfully.',
                    data: {
                        order: {
                            userName: (orderFound && orderFound.userId && orderFound.userId.userData && orderFound.userId.userData.firstName) || '' + ' ' + (ordersFound && ordersFound.userId && ordersFound.userId.userData && ordersFound.userId.userData.lastName) || '',
                            orderDateTime: orderFound.orderDateTimes.orderDate,
                            deliveredIn: (orderFound.orderDateTimes.deliveredIn) ? globalLib.timeConvert(duration.as('minutes')) : '',
                            // moment({
                            //     hours: 0,
                            //     minutes: duration.as('minutes')
                            // }).format('mm [mins]') : '',
                            // deliveryAmount: parseFloat((orderFound.amounts.deliveryAmount - orderFound.amounts.deliveryAppChargesAmount).toFixed(2)),
                            deliveryAmount: parseFloat(actualAmount.toFixed(2)),
                            totalAmount: parseFloat(totalAmount.toFixed(2)),
                            orderAmount: parseFloat(orderAmount.toFixed(2)),
                            // totalPlateFormAmount: parseFloat(totalPlateFormAmount.toFixed(2)),
                            totalPlateFormAmount: parseFloat(totalAmount.toFixed(2)) - parseFloat((actualAmount).toFixed(2)),
                            deliveryAddress: orderFound.deliveryAddress.address
                        }
                    }
                });
            } else if (orderFound && parseInt(orderFound.type) === 2) {
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Order Transactions details fetched successfully.',
                    data: {
                        order: {
                            userName: (orderFound && orderFound.userId && orderFound.userId.userData && orderFound.userId.userData.firstName) || '' + ' ' + (orderFound && orderFound.userId && orderFound.userId.userData && orderFound.userId.userData.lastName) || '',
                            orderDateTime: orderFound.orderDateTimes.orderDate,
                            deliveredIn: (orderFound.orderDateTimes.deliveredIn) ? globalLib.timeConvert(duration.as('minutes')) : '',
                            // moment({
                            //     hours: 0,
                            //     minutes: duration.as('minutes')
                            // }).format('mm [mins]') : '',
                            deliveryAmount: parseFloat((orderFound.amounts.deliveryAmount).toFixed(2)),
                            totalAmount: parseFloat(orderFound.amounts.totalAmount.toFixed(2)),
                            orderAmount: parseFloat(orderFound.amounts.orderAmount.toFixed(2)),
                            // totalPlateFormAmount: parseFloat(orderFound.amounts.deliveryAppChargesAmount.toFixed(2)),
                            totalPlateFormAmount: parseFloat(orderFound.amounts.totalAmount.toFixed(2)) - parseFloat((orderFound.amounts.deliveryAmount).toFixed(2)),
                            deliveryAddress: orderFound.deliveryAddress.address
                        }
                    }
                });
            }

        } else {
            throw { msgCode: 40019 };
        }
    }).catch(err => {
        console.log(err);
        logController.createLog('error', 'high', 'Transaction details reports', 'sp', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 40018 });
    });
};

let getMonthlyReports = (req, res, next) => {
    const offset = parseInt(_.trim(req.query.offset)) || 0,
        limit = parseInt(_.trim(req.query.limit)) || 10000,
        monthNumber = (parseInt(req.query.monthNumber) >= 0) ? parseInt(req.query.monthNumber - 1) : moment().month(),
        monthYear = parseInt(req.query.monthYear) || moment().year();

    let monthStartDate = moment([monthYear, monthNumber]).utc().unix(),
        monthEndDate = moment([monthYear, monthNumber]).endOf('month').unix(),
        monthName = moment([monthYear, monthNumber]).format('MMMM');

    let earningSum = 0,
        totalPlateFormAmount = 0,
        totalOrderAmount = 0;
    let count = 0,
        totalOrders = 10;

    let filter = {
        status: config.orderStatusesNumbers[7],
        'orderDateTimes.endTime': { $gte: monthStartDate, $lte: monthEndDate },
        spId: req.user._id
    };
    let fields = { _id: 1, amounts: 1, userId: 1, orderDateTimes: 1 };

    return orders.count(filter).then(count => {
        totalOrders = count;
        return orders.find(filter, fields).skip(offset).limit(limit).sort({ createdAt: -1 }).populate('userId', 'userData').lean();
    }).then(ordersFound => {
        if (ordersFound.length) {
            asyncLib.whilst(
                () => {
                    return count < ordersFound.length;

                },
                (loopCb) => {
                    earningSum += ordersFound[count].amounts.merchantPricing[0].driverAmount;
                    totalPlateFormAmount += ordersFound[count].amounts.deliveryAppChargesAmount;
                    totalOrderAmount += ordersFound[count].amounts.totalAmount;
                    ordersFound[count].userName = (ordersFound[count] && ordersFound[count].userId && ordersFound[count].userId.userData && ordersFound[count].userId.userData.firstName) || '' + ' ' + (ordersFound[count] && ordersFound[count].userId && ordersFound[count].userId.userData && ordersFound[count].userId.userData.lastName) || '';
                    ordersFound[count].orderDateTime = ordersFound[count].orderDateTimes.orderDate;
                    ordersFound[count].deliveryAmount = ordersFound[count].amounts.merchantPricing[0].driverAmount;
                    ordersFound[count].orderAmount = ordersFound[count].amounts.orderAmount;
                    ordersFound[count].totalAmount = ordersFound[count].amounts.totalAmount;
                    ordersFound[count].payToInfinity = ordersFound[count].amounts.totalAmount - ordersFound[count].amounts.deliveryAmount;
                    delete ordersFound[count].amounts;
                    delete ordersFound[count].orderDateTimes;
                    delete ordersFound[count].userId;
                    count++;
                    loopCb();
                },
                (err) => {
                    if (err) {
                        console.log(err)

                        logController.createLog('error', 'high', 'Monthly reports', 'sp', req.user._id, { err }, req.clientIp);
                        return next({ msgCode: 40017 });
                    }
                    return responseModule.successResponse(res, {
                        success: 1,
                        response: 200,
                        message: 'Reports for month: ' + monthName,
                        data: {
                            orders: ordersFound,
                            monthTitle: monthName,
                            // totalPlateFormAmount: parseFloat(totalPlateFormAmount.toFixed(2)),
                            totalOrderAmount: parseFloat(totalOrderAmount.toFixed(2)),
                            riderEarnings: parseFloat(earningSum.toFixed(2)),
                            totalPlateFormAmount: parseFloat(totalOrderAmount.toFixed(2)) - parseFloat(earningSum.toFixed(2)),
                            totalOrders: totalOrders
                        }
                    });
                });
        } else {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'No orders found for month: ' + monthName,
                data: {
                    orders: [],
                    monthTitle: monthName,
                    totalPlateFormAmount: 0,
                    totalOrderAmount: 0,
                    riderEarnings: 0,
                    totalOrders: 0
                }
            });
        }
    }).catch((err) => {
        console.log(err)
        logController.createLog('error', 'high', 'Monthly reports', 'sp', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 40017 });
    });
};

let getYearlyReports = (req, res, next) => {
    const offset = parseInt(_.trim(req.query.offset)) || 0,
        limit = parseInt(_.trim(req.query.limit)) || 10000,
        year = parseInt(req.query.year) || moment().year();

    let yearStartDate = moment([year]).startOf('year').utc().unix(),
        yearEndDate = moment([year]).endOf('year').utc().unix();

    let earningSum = 0,
        totalPlateFormAmount = 0,
        totalOrderAmount = 0;
    let count = 0,
        totalOrders = 10;

    let filter = {
        status: config.orderStatusesNumbers[7],
        'orderDateTimes.endTime': { $gte: yearStartDate, $lte: yearEndDate },
        spId: req.user._id
    };
    let fields = { _id: 1, amounts: 1, userId: 1, orderDateTimes: 1 };

    return orders.count(filter).then(count => {
        totalOrders = count;
        return orders.find(filter, fields).skip(offset).limit(limit).sort({ createdAt: -1 }).populate('userId', 'userData').lean();
    }).then(ordersFound => {
        if (ordersFound.length) {
            asyncLib.whilst(
                () => {
                    return count < ordersFound.length;

                },
                (loopCb) => {
                    earningSum += ordersFound[count].amounts.merchantPricing[0].driverAmount;
                    totalPlateFormAmount += ordersFound[count].amounts.deliveryAppChargesAmount;
                    totalOrderAmount += ordersFound[count].amounts.totalAmount;
                    ordersFound[count].userName = (ordersFound[count] && ordersFound[count].userId && ordersFound[count].userId.userData && ordersFound[count].userId.userData.firstName) || '' + ' ' + (ordersFound[count] && ordersFound[count].userId && ordersFound[count].userId.userData && ordersFound[count].userId.userData.lastName) || '';
                    ordersFound[count].orderDateTime = ordersFound[count].orderDateTimes.orderDate;
                    ordersFound[count].deliveryAmount = ordersFound[count].amounts.merchantPricing[0].driverAmount;
                    ordersFound[count].orderAmount = ordersFound[count].amounts.orderAmount;
                    ordersFound[count].totalAmount = ordersFound[count].amounts.totalAmount;
                    ordersFound[count].payToInfinity = ordersFound[count].amounts.totalAmount - ordersFound[count].amounts.deliveryAmount;
                    delete ordersFound[count].amounts;
                    delete ordersFound[count].orderDateTimes;
                    delete ordersFound[count].userId;
                    count++;
                    loopCb();
                },
                (err) => {
                    if (err) {
                        logController.createLog('error', 'high', 'Yearly reports', 'sp', req.user._id, { err }, req.clientIp);
                        return next({ msgCode: 40017 });
                    }
                    return responseModule.successResponse(res, {
                        success: 1,
                        response: 200,
                        message: 'Reports for year: ' + year,
                        data: {
                            orders: ordersFound,
                            year: year,
                            // totalPlateFormAmount: parseFloat(totalPlateFormAmount.toFixed(2)),
                            totalOrderAmount: parseFloat(totalOrderAmount.toFixed(2)),
                            riderEarnings: parseFloat(earningSum.toFixed(2)),
                            totalPlateFormAmount: parseFloat(totalOrderAmount.toFixed(2)) - parseFloat(earningSum.toFixed(2)),
                            totalOrders: totalOrders
                        }
                    });
                });
        } else {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'No orders found for year: ' + year,
                data: {
                    orders: [],
                    year: year,
                    totalPlateFormAmount: 0,
                    totalOrderAmount: 0,
                    riderEarnings: 0,
                    totalOrders: 0
                }
            });
        }
    }).catch((err) => {
        logController.createLog('error', 'high', 'Yearly reports', 'sp', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 40017 });
    });
};

let updateLatLong = (req, res, next) => {
    const lat = req.body.lat,
        long = req.body.long;

    let updateFields = {
        'spData.currentLocation.coordinates': [long, lat]
    };

    return globalLib.findCity(lat, long, (err, cityFound) => {
        if (err) {
            return next({ msgCode: 30035 });
        } else {
            if (cityFound) {
                Object.assign(updateFields, { 'spData.cityId': cityFound._id });
            }
            return accounts.findOneAndUpdate({ _id: req.user._id }, updateFields, { new: true }).then(locationUpdated => {
                if (locationUpdated) {

                    return responseModule.successResponse(res, {
                        success: 1,
                        message: 'Location updated successfully.',
                        data: {
                            isOnline: locationUpdated.spData.isOnline,
                            profileStatusMessage: (locationUpdated.spData.isAdminVerified === false) ? 'You will be assigned jobs after admin approval.' : ''
                        }
                    });
                } else {
                    throw { msgCode: 40024 };
                }
            }).catch(err => {
                logController.createLog('error', 'high', 'Updating location sp', 'sp', req.user._id, { err }, req.clientIp);
                return next({ msgCode: 40024 });
            });
        }
    });
};


let getSpBankInfo = (req, res, next) => {
    let filters = {
        _id: req.params.spId
    };
    let connectedAccount = {
        last4: '',
        routingNum: '',
        isConnectedAccountExists: false
    };
    if (req.userConnectedAccount && req.userConnectedAccount.externalAccounts && req.userConnectedAccount.externalAccounts.length > 0) {
        connectedAccount.last4 = req.userConnectedAccount.externalAccounts[0].last4;
        connectedAccount.routingNum = req.userConnectedAccount.externalAccounts[0].routing_number;
        connectedAccount.isConnectedAccountExists = true;
    }
    return accounts.findOne(filters).then(sp => {
        logController.createLog('info', 'normal', req.user.email + ' has fetched sp successfully', 'admin', req.user._id, {}, req.clientIp);
        responseModule.successResponse(res, {
            success: 1,
            message: 'Driver details fetched successfully.',
            data: {
                sp: {
                    bankInfo: {
                        accountNumber: (sp.spData.bankInfo) ? sp.spData.bankInfo.accountNumber : '',
                        accountTitle: (sp.spData.bankInfo) ? sp.spData.bankInfo.accountTitle : ''
                    },
                    bankId: (sp.spData.bankId) ? sp.spData.bankId : '',
                    connectedAccount
                }
            }
        });
    }).catch(err => {
        logController.createLog('error', 'high', req.user.email + ' tried to get detail of sp but failed', 'admin', req.user._id, { err }, req.clientIp);

        return next({ msgCode: 40025 });
    });
};

let getSpBanks = (req, res, next) => {
    let filters = {
        isArchive: false
    };
    return banks.find(filters).then(banksFound => {
        responseModule.successResponse(res, {
            success: 1,
            message: 'Banks fetched successfully.',
            data: { banks: banksFound }
        });
    }).catch(err => {
        return next({ msgCode: 40026 });
    });
};

let updateBankInfo = (req, res, next) => {
    const spId = _.trim(req.body.spId),
        bankId = _.trim(req.body.bankId),
        accountNumber = _.trim(req.body.accountNumber),
        accountTitle = _.trim(req.body.accountTitle);

    let bankFilter = {
        _id: bankId
    };

    let updateFields = {
        'spData.bankId': bankId,
        'spData.bankInfo': {
            accountNumber: accountNumber,
            accountTitle: accountTitle,
        },
    };

    return banks.findOne(bankFilter).then(bankFound => {
        if (bankFound) {
            return accounts.findOneAndUpdate({ _id: spId }, { $set: updateFields }, { new: true });
        } else {
            throw { msgCode: 40028 };
        }
    }).then(bankUpdated => {
        if (bankUpdated) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Bank info updated successfully.',
                data: {
                    sp: {
                        bankInfo: {
                            accountNumber: bankUpdated.spData.bankInfo.accountNumber,
                            accountTitle: bankUpdated.spData.bankInfo.accountTitle
                        },
                        bandId: bankUpdated.spData.bankId
                    }
                }
            });
        } else {
            throw { msgCode: 40028 };
        }
    }).catch(err => {
        logController.createLog('error', 'high', 'Update Profile.', 'sp', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 40028 });
    });

};

module.exports = {
    getVehicleTypes,
    updateVehicleInfo,
    getIdentityDocumentTypes,
    uploadVerificationDocumentImage,
    updateVerificationDocuments,
    toggleDriverIsOnline,
    getVerificationDocument,
    getWeeklyReports,
    getTransactionDetails,
    getMonthlyReports,
    getYearlyReports,
    updateLatLong,
    getSpBankInfo,
    getSpBanks,
    updateBankInfo
};
